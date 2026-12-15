-- [개발 중 MFA 비활성화] 관리자 권한 판정에서 aal2 조건을 일시 제외한다.
-- 출시 전 반드시 되돌릴 것: 주석 처리한 aal2 조건을 복구하는 마이그레이션을 추가 (20261210000200 참고)
create or replace function is_admin_writer() returns boolean
language sql stable security definer set search_path = public as $$
  select /* coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and */ exists (
    select 1 from admin_user
    where id = auth.uid() and is_active and role_code = 'ADMIN'
  );
$$;

create or replace function is_admin_reader() returns boolean
language sql stable security definer set search_path = public as $$
  select /* coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and */ exists (
    select 1 from admin_user where id = auth.uid() and is_active
  );
$$;
