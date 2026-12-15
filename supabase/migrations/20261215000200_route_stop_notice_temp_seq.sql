-- 정차 순서 바꾸기(resequence_route_stops)는 번호를 잠시 +10000 해 두었다가 확정한다.
-- 임시 번호로 들어가는 변경은 건너뛰고, 나올 때 원래 번호를 복원해 기록한다. 위치가 같으면 기록하지 않는다.
create or replace function trg_route_stop_notice() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_dir uuid; v_stop uuid; v_shuttle uuid; v_route text; v_dirname text; v_stopname text;
  v_old_seq int;
begin
  v_old_seq := case when tg_op <> 'INSERT' then case when old.sequence >= 10000 then old.sequence - 10000 else old.sequence end end;
  if tg_op = 'UPDATE' then
    if new.sequence >= 10000 then return null; end if;
    if old.stop_id = new.stop_id and v_old_seq = new.sequence
       and old.boarding_allowed = new.boarding_allowed and old.alighting_allowed = new.alighting_allowed then
      return null;
    end if;
  end if;
  v_dir  := case when tg_op = 'DELETE' then old.direction_id else new.direction_id end;
  v_stop := case when tg_op = 'DELETE' then old.stop_id else new.stop_id end;
  select rt.shuttle_id, rt.name, d.name into v_shuttle, v_route, v_dirname
    from route_direction d join route rt on rt.id = d.route_id where d.id = v_dir;
  if v_shuttle is null or not shuttle_is_live(v_shuttle) then return null; end if;
  select name into v_stopname from stop where id = v_stop;
  perform suggest_notice(v_shuttle, 'ROUTE_CHANGED', jsonb_build_object(
    'entity', 'route_stop', 'action', tg_op, 'id', case when tg_op = 'DELETE' then old.id else new.id end,
    'route', v_route, 'direction', v_dirname, 'stop', v_stopname,
    'seq_from', v_old_seq,
    'seq_to',   case when tg_op <> 'DELETE' then new.sequence end,
    'boarding_from', case when tg_op = 'UPDATE' then old.boarding_allowed end, 'boarding_to', case when tg_op <> 'DELETE' then new.boarding_allowed end,
    'alighting_from', case when tg_op = 'UPDATE' then old.alighting_allowed end, 'alighting_to', case when tg_op <> 'DELETE' then new.alighting_allowed end));
  return null;
end;
$$;
