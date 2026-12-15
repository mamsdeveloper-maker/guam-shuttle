-- Supabase 보안 점검(advisor) 대응
-- 1) 트리거 함수 search_path 고정
alter function set_updated_at() set search_path = public;
alter function check_photo_point_type() set search_path = public;

-- 2) 트리거 전용 함수는 API(rpc)로 호출할 수 없게 한다
revoke execute on function record_change_history() from public, anon, authenticated;

-- 3) 권한 확인 함수: RLS 정책에서 쓰므로 authenticated는 유지, anon은 제거
--    (본인이 관리자인지 여부만 반환하므로 로그인 사용자 노출은 허용)
revoke execute on function is_admin_writer() from public, anon;
revoke execute on function is_admin_reader() from public, anon;
grant execute on function is_admin_writer() to authenticated;
grant execute on function is_admin_reader() to authenticated;
