-- 관리자 화면 지원
-- 1) 2단계 인증(aal2) 세션만 관리자 권한을 갖도록 DB에서 강제 (설계 11.6, 12.1)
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

-- 로그인 직후(aal1)에도 본인이 관리자로 등록되어 있는지는 확인할 수 있어야 한다
create policy self_read on admin_user for select to authenticated using (id = auth.uid());

-- 2) 검증 상태 변경 근거 기록 (설계 12.1 "검증 근거 필수")
create policy admin_verify_note on change_history for insert to authenticated
  with check (is_admin_writer() and action = 'VERIFY' and changed_by = auth.uid() and summary is not null);

-- 3) 관리 화면용 좌표 조회 뷰 (호출자 권한으로 RLS 적용)
create view stop_admin_v with (security_invoker = true) as
  select s.id, s.code, s.name, s.location_description, s.dataset, s.verification_status, s.verified_at,
         extensions.st_y(s.representative_location::extensions.geometry) as lat,
         extensions.st_x(s.representative_location::extensions.geometry) as lng,
         s.updated_at
  from stop s;

create view stop_point_admin_v with (security_invoker = true) as
  select p.id, p.stop_id, p.point_type, p.description, p.landmark_description, p.location_accuracy_m,
         p.dataset, p.verification_status, p.verified_at,
         extensions.st_y(p.location::extensions.geometry) as lat,
         extensions.st_x(p.location::extensions.geometry) as lng,
         p.updated_at
  from stop_point p;

revoke all on stop_admin_v, stop_point_admin_v from anon;
