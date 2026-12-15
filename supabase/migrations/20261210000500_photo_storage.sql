-- 승하차 사진 저장소 (설계 3.3, FR-016~018)
-- 비공개 버킷. 객체 경로 = photo.storage_key = {dataset}/{stop_point_id}/{uuid}.jpg
-- 업로드 전 브라우저에서 다시 인코딩해 EXIF(촬영 위치 포함)를 제거한다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- 관리자: 조회는 reader, 쓰기·삭제는 writer
create policy photos_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_admin_reader());
create policy photos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_admin_writer());
create policy photos_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and public.is_admin_writer());
create policy photos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.is_admin_writer());

-- 이용자: photo 행이 공개 조건(PROD·활성·미거부)을 통과하는 객체만 (photo의 RLS가 그대로 적용됨)
create policy photos_public_read on storage.objects for select to anon
  using (bucket_id = 'photos' and exists (select 1 from public.photo p where p.storage_key = name));
