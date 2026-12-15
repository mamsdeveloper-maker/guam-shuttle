-- 1) 생성자 자동 기록: created_by 컬럼이 있는 모든 표에 insert 시 로그인 사용자를 채운다
create or replace function set_created_by() returns trigger
language plpgsql set search_path = public as $$
begin
  new.created_by := coalesce(new.created_by, auth.uid());
  new.updated_by := coalesce(new.updated_by, auth.uid());
  return new;
end;
$$;

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'created_by' and tb.table_type = 'BASE TABLE'
  loop
    execute format('create trigger %I_created_by before insert on %I for each row execute function set_created_by()', t, t);
  end loop;
end;
$$;

-- 2) 정차 순서 재배열: unique(direction_id, sequence) 충돌을 피하려고 임시로 큰 값으로 옮긴 뒤 1부터 다시 매긴다.
--    호출자 권한(security invoker)으로 실행되므로 RLS의 관리자 쓰기 권한이 그대로 적용된다.
create or replace function resequence_route_stops(p_direction_id uuid, p_ordered_ids uuid[])
returns void language plpgsql security invoker set search_path = public as $$
declare
  n int;
begin
  select count(*) into n from route_stop where direction_id = p_direction_id;
  if n <> coalesce(array_length(p_ordered_ids, 1), 0)
     or exists (select 1 from unnest(p_ordered_ids) i where not exists (
       select 1 from route_stop r where r.id = i and r.direction_id = p_direction_id)) then
    raise exception 'ordered ids do not match direction %', p_direction_id using errcode = '22023';
  end if;
  update route_stop set sequence = sequence + 10000 where direction_id = p_direction_id;
  update route_stop r set sequence = o.ord
    from unnest(p_ordered_ids) with ordinality as o(id, ord)
    where r.id = o.id;
end;
$$;

revoke execute on function resequence_route_stops(uuid, uuid[]) from public, anon;
grant execute on function resequence_route_stops(uuid, uuid[]) to authenticated;
