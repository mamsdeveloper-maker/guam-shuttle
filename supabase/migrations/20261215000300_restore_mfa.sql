-- 개발 중 비활성화했던(20261210000300) 관리자 2단계 인증(aal2) 조건을 복구한다.
-- 이후 관리자 읽기·쓰기는 aal2 세션만 가능하다. 최초 1회 /admin/mfa 에서 인증 앱을 등록해야 한다.
create or replace function is_admin_writer() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and exists (
    select 1 from admin_user
    where id = auth.uid() and is_active and role_code = 'ADMIN'
  );
$$;

create or replace function is_admin_reader() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and exists (
    select 1 from admin_user where id = auth.uid() and is_active
  );
$$;
