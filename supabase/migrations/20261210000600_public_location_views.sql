-- 사용자 화면용 좌표 조회 뷰 (호출자 권한 → stop / stop_point 의 public_read RLS가 그대로 적용)
-- 공개 좌표는 정류장·승하차 지점(공공 정보)뿐이다. 이용자 위치와는 무관하다.
create view stop_public_v with (security_invoker = true) as
  select s.id, s.code, s.name, s.location_description, s.verification_status, s.verified_at,
         extensions.st_y(s.representative_location::extensions.geometry) as lat,
         extensions.st_x(s.representative_location::extensions.geometry) as lng
  from stop s;

create view stop_point_public_v with (security_invoker = true) as
  select p.id, p.stop_id, p.point_type, p.description, p.landmark_description, p.location_accuracy_m,
         p.verification_status, p.verified_at,
         extensions.st_y(p.location::extensions.geometry) as lat,
         extensions.st_x(p.location::extensions.geometry) as lng
  from stop_point p;

grant select on stop_public_v, stop_point_public_v to anon, authenticated;
