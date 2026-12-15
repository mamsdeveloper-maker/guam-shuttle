-- 노선·이용기간·혜택이 바뀌면 "공지 제안"을 자동으로 만든다.
-- 관리자가 검토한 뒤 공지로 게시하거나 "공지 불필요"로 닫는다. 사용자 화면에는 노출되지 않는다.

create table notice_suggestion (
  id               uuid primary key default gen_random_uuid(),
  shuttle_id       uuid not null references shuttle (id) on delete cascade,
  kind             text not null check (kind in ('ROUTE_CHANGED', 'PERIOD_CHANGED', 'SCHEDULE_CHANGED', 'TIMETABLE_CHANGED', 'EXCEPTION', 'BENEFIT_CHANGED')),
  -- 변경 내용(최근 30건). 항목: {entity, action, ..., at}
  changes          jsonb not null default '[]'::jsonb,
  status           text not null default 'PENDING' check (status in ('PENDING', 'PUBLISHED', 'DISMISSED')),
  notice_id        uuid references notice (id) on delete set null,
  dismissed_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  resolved_at      timestamptz,
  resolved_by      uuid references admin_user (id)
);
-- 같은 셔틀·같은 종류의 검토 대기는 하나로 모은다
create unique index notice_suggestion_pending_uq on notice_suggestion (shuttle_id, kind) where status = 'PENDING';
create index notice_suggestion_status_idx on notice_suggestion (status, updated_at desc);

alter table notice_suggestion enable row level security;
create policy admin_read on notice_suggestion for select to authenticated using (is_admin_reader());
create policy admin_write on notice_suggestion for all to authenticated using (is_admin_writer()) with check (is_admin_writer());

create or replace function suggest_notice(p_shuttle uuid, p_kind text, p_change jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- 실데이터 셔틀만 (테스트 데이터 편집은 제안을 만들지 않는다)
  if not exists (select 1 from shuttle where id = p_shuttle and dataset = 'PROD') then return; end if;
  insert into notice_suggestion (shuttle_id, kind, changes)
  values (p_shuttle, p_kind, jsonb_build_array(p_change || jsonb_build_object('at', now())))
  on conflict (shuttle_id, kind) where status = 'PENDING' do update
    set changes = (
          select coalesce(jsonb_agg(e order by n), '[]'::jsonb)
          from (select e, n from jsonb_array_elements(notice_suggestion.changes || excluded.changes) with ordinality as t(e, n) order by n desc limit 30) s
        ),
        updated_at = now();
end;
$$;
revoke all on function suggest_notice(uuid, text, jsonb) from public, anon, authenticated;

-- 게시된 시간표가 있는 셔틀인가 (초기 등록 중의 편집은 제안하지 않는다)
create or replace function shuttle_is_live(p_shuttle uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from timetable_version where shuttle_id = p_shuttle and status = 'PUBLISHED');
$$;
revoke all on function shuttle_is_live(uuid) from public, anon, authenticated;

-- 1) 노선: 정차 추가·삭제·순서·승하차 변경
create or replace function trg_route_stop_notice() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_dir uuid; v_stop uuid; v_shuttle uuid; v_route text; v_dirname text; v_stopname text;
begin
  if tg_op = 'UPDATE' and old.stop_id = new.stop_id and old.sequence = new.sequence
     and old.boarding_allowed = new.boarding_allowed and old.alighting_allowed = new.alighting_allowed then
    return null;
  end if;
  v_dir  := case when tg_op = 'DELETE' then old.direction_id else new.direction_id end;
  v_stop := case when tg_op = 'DELETE' then old.stop_id else new.stop_id end;
  select rt.shuttle_id, rt.name, d.name into v_shuttle, v_route, v_dirname
    from route_direction d join route rt on rt.id = d.route_id where d.id = v_dir;
  if v_shuttle is null or not shuttle_is_live(v_shuttle) then return null; end if;
  select name into v_stopname from stop where id = v_stop;
  perform suggest_notice(v_shuttle, 'ROUTE_CHANGED', jsonb_build_object(
    'entity', 'route_stop', 'action', tg_op, 'route', v_route, 'direction', v_dirname, 'stop', v_stopname,
    'seq_from', case when tg_op <> 'INSERT' then old.sequence end,
    'seq_to',   case when tg_op <> 'DELETE' then new.sequence end,
    'boarding_from', case when tg_op = 'UPDATE' then old.boarding_allowed end, 'boarding_to', case when tg_op <> 'DELETE' then new.boarding_allowed end,
    'alighting_from', case when tg_op = 'UPDATE' then old.alighting_allowed end, 'alighting_to', case when tg_op <> 'DELETE' then new.alighting_allowed end));
  return null;
end;
$$;
create trigger route_stop_notice after insert or update or delete on route_stop for each row execute function trg_route_stop_notice();

-- 2) 혜택·이용 조건(JCB 카드 무료 등): 기간·설명 변경
create or replace function trg_eligibility_notice() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_shuttle uuid;
begin
  if tg_op = 'UPDATE' and old.effective_from = new.effective_from and old.effective_to is not distinct from new.effective_to
     and old.description = new.description and old.condition_type = new.condition_type then
    return null;
  end if;
  v_shuttle := case when tg_op = 'DELETE' then old.shuttle_id else new.shuttle_id end;
  perform suggest_notice(v_shuttle, 'BENEFIT_CHANGED', jsonb_build_object(
    'entity', 'shuttle_eligibility', 'action', tg_op,
    'type', case when tg_op = 'DELETE' then old.condition_type else new.condition_type end,
    'from_before', case when tg_op <> 'INSERT' then old.effective_from end, 'to_before', case when tg_op <> 'INSERT' then old.effective_to end,
    'from', case when tg_op <> 'DELETE' then new.effective_from end, 'to', case when tg_op <> 'DELETE' then new.effective_to end));
  return null;
end;
$$;
create trigger shuttle_eligibility_notice after insert or update or delete on shuttle_eligibility for each row execute function trg_eligibility_notice();

-- 3) 운행 요일·운행 기간
create or replace function trg_calendar_notice() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_shuttle uuid;
  v_days_changed boolean;
begin
  v_days_changed := (old.monday, old.tuesday, old.wednesday, old.thursday, old.friday, old.saturday, old.sunday)
                    is distinct from (new.monday, new.tuesday, new.wednesday, new.thursday, new.friday, new.saturday, new.sunday);
  if old.start_date = new.start_date and old.end_date = new.end_date and not v_days_changed then return null; end if;
  for v_shuttle in
    select distinct tv.shuttle_id from trip t join timetable_version tv on tv.id = t.timetable_version_id where t.calendar_id = new.id
  loop
    if not shuttle_is_live(v_shuttle) then continue; end if;
    if old.start_date <> new.start_date or old.end_date <> new.end_date then
      perform suggest_notice(v_shuttle, 'PERIOD_CHANGED', jsonb_build_object(
        'entity', 'service_calendar', 'action', 'UPDATE', 'calendar', new.code,
        'from_before', old.start_date, 'to_before', old.end_date, 'from', new.start_date, 'to', new.end_date));
    end if;
    if v_days_changed then
      perform suggest_notice(v_shuttle, 'SCHEDULE_CHANGED', jsonb_build_object(
        'entity', 'service_calendar', 'action', 'UPDATE', 'calendar', new.code,
        'days_before', jsonb_build_array(old.monday, old.tuesday, old.wednesday, old.thursday, old.friday, old.saturday, old.sunday),
        'days', jsonb_build_array(new.monday, new.tuesday, new.wednesday, new.thursday, new.friday, new.saturday, new.sunday)));
    end if;
  end loop;
  return null;
end;
$$;
create trigger service_calendar_notice after update on service_calendar for each row execute function trg_calendar_notice();

-- 4) 시간표 버전: 적용 기간 변경, 새 버전 게시
create or replace function trg_timetable_version_notice() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'PUBLISHED' and old.status <> 'PUBLISHED' then
    perform suggest_notice(new.shuttle_id, 'TIMETABLE_CHANGED', jsonb_build_object(
      'entity', 'timetable_version', 'action', 'PUBLISH', 'name', new.name, 'from', new.valid_from, 'to', new.valid_to));
  elsif new.status = 'PUBLISHED' and (old.valid_from <> new.valid_from or old.valid_to is distinct from new.valid_to) then
    perform suggest_notice(new.shuttle_id, 'PERIOD_CHANGED', jsonb_build_object(
      'entity', 'timetable_version', 'action', 'UPDATE', 'name', new.name,
      'from_before', old.valid_from, 'to_before', old.valid_to, 'from', new.valid_from, 'to', new.valid_to));
  end if;
  return null;
end;
$$;
create trigger timetable_version_notice after update on timetable_version for each row execute function trg_timetable_version_notice();

-- 5) 예외일(운휴·추가 운행)
create or replace function trg_calendar_exception_notice() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_cal uuid; v_shuttle uuid; v_date date; v_type smallint; v_reason text;
begin
  v_cal := case when tg_op = 'DELETE' then old.calendar_id else new.calendar_id end;
  v_date := case when tg_op = 'DELETE' then old.service_date else new.service_date end;
  v_type := case when tg_op = 'DELETE' then old.exception_type else new.exception_type end;
  v_reason := case when tg_op = 'DELETE' then old.reason else new.reason end;
  for v_shuttle in
    select distinct tv.shuttle_id from trip t join timetable_version tv on tv.id = t.timetable_version_id where t.calendar_id = v_cal
  loop
    if not shuttle_is_live(v_shuttle) then continue; end if;
    perform suggest_notice(v_shuttle, 'EXCEPTION', jsonb_build_object(
      'entity', 'calendar_exception', 'action', tg_op, 'date', v_date, 'type', v_type, 'reason', v_reason));
  end loop;
  return null;
end;
$$;
create trigger calendar_exception_notice after insert or delete on calendar_exception for each row execute function trg_calendar_exception_notice();
