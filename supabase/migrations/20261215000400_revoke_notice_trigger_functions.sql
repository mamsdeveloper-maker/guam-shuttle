-- 공지 제안 트리거 함수는 트리거로만 실행된다. API(rpc)로 호출하지 못하게 실행 권한을 회수한다.
-- (is_admin_reader / is_admin_writer 는 RLS 정책에서 쓰므로 authenticated 실행 권한을 유지한다)
revoke execute on function trg_route_stop_notice() from public, anon, authenticated;
revoke execute on function trg_eligibility_notice() from public, anon, authenticated;
revoke execute on function trg_calendar_notice() from public, anon, authenticated;
revoke execute on function trg_timetable_version_notice() from public, anon, authenticated;
revoke execute on function trg_calendar_exception_notice() from public, anon, authenticated;
