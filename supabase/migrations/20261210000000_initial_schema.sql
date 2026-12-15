-- Guam Shuttle Guide — Phase 1 초기 스키마
-- 근거: Guam_Shuttle_Guide_Data_Architecture_v1.0.md (v1.1, 2026-12-10 승인) 1~3장, 5장, 6장, 12.1
-- P2(위치 공유) 스키마는 이 마이그레이션에 포함하지 않는다.
-- 개인 GPS 좌표를 저장하는 컬럼은 없다 (결정 D2).

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------
-- 1. enum (설계 1.3)
-- ---------------------------------------------------------------------
create type dataset_kind as enum ('PROD', 'TEST');
create type verification_status as enum ('UNVERIFIED', 'SOURCE_CHECKED', 'FIELD_VERIFIED', 'OUTDATED', 'REJECTED');
create type point_type as enum ('BOARDING', 'ALIGHTING', 'BOTH');
create type photo_type as enum ('BOARDING', 'ALIGHTING', 'LANDMARK', 'ENTRANCE');
create type timetable_data_level as enum ('A', 'B', 'C', 'D');
create type timetable_status as enum ('DRAFT', 'PUBLISHED', 'ARCHIVED');
create type consent_purpose as enum ('LOCATION_USE', 'SHUTTLE_SHARING');
create type consent_action as enum ('GRANTED', 'REVOKED');
create type translation_status as enum ('MACHINE', 'DRAFT', 'REVIEWED');

-- ---------------------------------------------------------------------
-- 2. 관리자 (설계 3.7, 12.1: ADMIN / VIEWER)
-- ---------------------------------------------------------------------
create table admin_role (
  code        text primary key,
  permissions jsonb not null default '{}'::jsonb
);
insert into admin_role (code, permissions) values
  ('ADMIN',  '{"write": true,  "publish": true,  "invite": true}'),
  ('VIEWER', '{"write": false, "publish": false, "invite": false}');

create table admin_user (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null unique,
  display_name  text,
  role_code     text not null references admin_role (code),
  is_active     boolean not null default true,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create or replace function is_admin_writer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from admin_user
    where id = auth.uid() and is_active and role_code = 'ADMIN'
  );
$$;

create or replace function is_admin_reader() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_user where id = auth.uid() and is_active);
$$;

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

-- 공통 컬럼(설계 1.1)과 검증 컬럼(1.2)은 각 테이블에 명시적으로 둔다.

-- ---------------------------------------------------------------------
-- 3. 운영사·셔틀·노선 (3.1)
-- ---------------------------------------------------------------------
create table operator (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  website_url text,
  timezone    text not null default 'Pacific/Guam',
  dataset     dataset_kind not null default 'TEST',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references admin_user (id),
  updated_by  uuid references admin_user (id)
);

create table shuttle (
  id                  uuid primary key default gen_random_uuid(),
  operator_id         uuid not null references operator (id),
  code                text not null unique,
  name                text not null,
  color_hex           text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  is_active           boolean not null default false,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id)
);

create table route (
  id                  uuid primary key default gen_random_uuid(),
  shuttle_id          uuid not null references shuttle (id),
  code                text not null,
  name                text not null,
  route_pattern       text not null check (route_pattern in ('ROUND_TRIP', 'LOOP', 'ONE_WAY')),
  description         text,
  gtfs_route_id       text,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  unique (shuttle_id, code)
);

create table shuttle_eligibility (
  id                  uuid primary key default gen_random_uuid(),
  shuttle_id          uuid not null references shuttle (id),
  route_id            uuid references route (id),
  condition_type      text not null,
  is_promotion        boolean not null default false,
  description         text not null,
  effective_from      date not null,
  effective_to        date,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  check (effective_to is null or effective_to >= effective_from)
);

create table route_direction (
  id                  uuid primary key default gen_random_uuid(),
  route_id            uuid not null references route (id),
  gtfs_direction_id   smallint check (gtfs_direction_id in (0, 1)),
  name                text not null,
  headsign            text,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id)
);

create table route_shape (
  id                  uuid primary key default gen_random_uuid(),
  direction_id        uuid not null unique references route_direction (id),
  geom                extensions.geography(LineString, 4326) not null,
  length_m            numeric(10, 1),
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id)
);

-- ---------------------------------------------------------------------
-- 4. 정류장·승하차 지점·장소 (3.2)
-- ---------------------------------------------------------------------
create table stop (
  id                      uuid primary key default gen_random_uuid(),
  code                    text not null unique,
  name                    text not null,
  representative_location extensions.geography(Point, 4326) not null,
  location_description    text,
  gtfs_stop_id            text,
  dataset                 dataset_kind not null default 'TEST',
  verification_status     verification_status not null default 'UNVERIFIED',
  verified_at             timestamptz,
  verified_by             uuid references admin_user (id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid references admin_user (id),
  updated_by              uuid references admin_user (id)
);

create table stop_point (
  id                   uuid primary key default gen_random_uuid(),
  stop_id              uuid not null references stop (id),
  point_type           point_type not null,
  location             extensions.geography(Point, 4326) not null,
  location_accuracy_m  numeric(5, 1),
  description          text,
  landmark_description text,
  gtfs_stop_id         text,
  dataset              dataset_kind not null default 'TEST',
  verification_status  verification_status not null default 'UNVERIFIED',
  verified_at          timestamptz,
  verified_by          uuid references admin_user (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references admin_user (id),
  updated_by           uuid references admin_user (id),
  unique (id, stop_id)
);
create index stop_point_location_idx on stop_point using gist (location);

create table route_stop (
  id                  uuid primary key default gen_random_uuid(),
  direction_id        uuid not null references route_direction (id),
  stop_id             uuid not null references stop (id),
  sequence            smallint not null check (sequence >= 1),
  boarding_point_id   uuid,
  alighting_point_id  uuid,
  boarding_allowed    boolean not null default true,
  alighting_allowed   boolean not null default true,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  unique (direction_id, sequence),
  -- 지점은 같은 정류장에 속해야 한다 (설계 3.2 규칙)
  foreign key (boarding_point_id, stop_id) references stop_point (id, stop_id),
  foreign key (alighting_point_id, stop_id) references stop_point (id, stop_id),
  check (not boarding_allowed or boarding_point_id is not null),
  check (not alighting_allowed or alighting_point_id is not null)
);

create table place (
  id                      uuid primary key default gen_random_uuid(),
  name                    text not null,
  category                text not null,
  representative_location extensions.geography(Point, 4326) not null,
  address                 text,
  search_keywords         text[] not null default '{}',
  dataset                 dataset_kind not null default 'TEST',
  verification_status     verification_status not null default 'UNVERIFIED',
  verified_at             timestamptz,
  verified_by             uuid references admin_user (id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid references admin_user (id),
  updated_by              uuid references admin_user (id)
);

create table place_stop (
  place_id           uuid not null references place (id) on delete cascade,
  stop_id            uuid not null references stop (id) on delete cascade,
  walking_distance_m integer,
  walking_minutes    smallint,
  is_primary         boolean not null default false,
  dataset            dataset_kind not null default 'TEST',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references admin_user (id),
  updated_by         uuid references admin_user (id),
  primary key (place_id, stop_id)
);

create table place_entrance (
  id                    uuid primary key default gen_random_uuid(),
  place_id              uuid not null references place (id),
  name                  text not null,
  location              extensions.geography(Point, 4326) not null,
  direction_description text,
  is_primary            boolean not null default false,
  dataset               dataset_kind not null default 'TEST',
  verification_status   verification_status not null default 'UNVERIFIED',
  verified_at           timestamptz,
  verified_by           uuid references admin_user (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references admin_user (id),
  updated_by            uuid references admin_user (id)
);

-- ---------------------------------------------------------------------
-- 5. 사진 (3.3)
-- ---------------------------------------------------------------------
create table photo (
  id                    uuid primary key default gen_random_uuid(),
  stop_point_id         uuid references stop_point (id),
  place_entrance_id     uuid references place_entrance (id),
  photo_type            photo_type not null,
  storage_key           text not null unique,
  width                 integer,
  height                integer,
  taken_at              date,
  taken_location        extensions.geography(Point, 4326),
  description           text,
  direction_description text,
  sequence              smallint not null default 1,
  is_primary            boolean not null default false,
  is_active             boolean not null default true,
  uploaded_by           uuid references admin_user (id),
  dataset               dataset_kind not null default 'TEST',
  verification_status   verification_status not null default 'UNVERIFIED',
  verified_at           timestamptz,
  verified_by           uuid references admin_user (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references admin_user (id),
  updated_by            uuid references admin_user (id),
  check (num_nonnulls(stop_point_id, place_entrance_id) = 1),
  check (
    (stop_point_id is not null and photo_type in ('BOARDING', 'ALIGHTING', 'LANDMARK'))
    or (place_entrance_id is not null and photo_type in ('ENTRANCE', 'LANDMARK'))
  )
);
-- 지점·유형별 대표 사진 1장
create unique index photo_primary_point_uq on photo (stop_point_id, photo_type)
  where is_primary and is_active and stop_point_id is not null;
create unique index photo_primary_entrance_uq on photo (place_entrance_id, photo_type)
  where is_primary and is_active and place_entrance_id is not null;

-- 지점 유형과 사진 유형 정합성: ALIGHTING 전용 지점에 BOARDING 사진 금지 등
create or replace function check_photo_point_type() returns trigger
language plpgsql as $$
declare pt point_type;
begin
  if new.stop_point_id is null or new.photo_type = 'LANDMARK' then
    return new;
  end if;
  select point_type into pt from stop_point where id = new.stop_point_id;
  if (pt = 'ALIGHTING' and new.photo_type = 'BOARDING')
     or (pt = 'BOARDING' and new.photo_type = 'ALIGHTING') then
    raise exception 'photo_type % does not match stop_point type %', new.photo_type, pt;
  end if;
  return new;
end;
$$;
create trigger photo_point_type_check before insert or update on photo
  for each row execute function check_photo_point_type();

-- ---------------------------------------------------------------------
-- 6. 시간표 (3.4, 6장 GTFS 기반)
-- ---------------------------------------------------------------------
create table timetable_version (
  id                  uuid primary key default gen_random_uuid(),
  shuttle_id          uuid not null references shuttle (id),
  name                text not null,
  valid_from          date not null,
  valid_to            date,
  data_level          timetable_data_level not null default 'D',
  status              timetable_status not null default 'DRAFT',
  published_at        timestamptz,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  check (valid_to is null or valid_to >= valid_from),
  check (status <> 'PUBLISHED' or published_at is not null)
);

create table service_calendar (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique,
  monday              boolean not null,
  tuesday             boolean not null,
  wednesday           boolean not null,
  thursday            boolean not null,
  friday              boolean not null,
  saturday            boolean not null,
  sunday              boolean not null,
  start_date          date not null,
  end_date            date not null,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  check (end_date >= start_date)
);

create table calendar_exception (
  id             uuid primary key default gen_random_uuid(),
  calendar_id    uuid not null references service_calendar (id) on delete cascade,
  service_date   date not null,
  exception_type smallint not null check (exception_type in (1, 2)),
  reason         text,
  dataset        dataset_kind not null default 'TEST',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references admin_user (id),
  updated_by     uuid references admin_user (id),
  unique (calendar_id, service_date)
);

create table trip (
  id                   uuid primary key default gen_random_uuid(),
  timetable_version_id uuid not null references timetable_version (id) on delete cascade,
  direction_id         uuid not null references route_direction (id),
  calendar_id          uuid not null references service_calendar (id),
  first_departure_min  smallint not null check (first_departure_min between 0 and 2879),
  gtfs_trip_id         text,
  dataset              dataset_kind not null default 'TEST',
  verification_status  verification_status not null default 'UNVERIFIED',
  verified_at          timestamptz,
  verified_by          uuid references admin_user (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references admin_user (id),
  updated_by           uuid references admin_user (id)
);

create table stop_time (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references trip (id) on delete cascade,
  route_stop_id uuid not null references route_stop (id),
  arrival_min   smallint check (arrival_min between 0 and 2879),
  departure_min smallint check (departure_min between 0 and 2879),
  is_timepoint  boolean not null default false,
  dataset       dataset_kind not null default 'TEST',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references admin_user (id),
  updated_by    uuid references admin_user (id),
  unique (trip_id, route_stop_id),
  check (arrival_min is null or departure_min is null or departure_min >= arrival_min)
);

create table segment_travel_time (
  id                  uuid primary key default gen_random_uuid(),
  from_route_stop_id  uuid not null references route_stop (id),
  to_route_stop_id    uuid not null references route_stop (id),
  time_band           text not null default 'ALL_DAY',
  travel_minutes      numeric(5, 1) not null check (travel_minutes > 0),
  dwell_minutes       numeric(4, 1),
  basis               text not null check (basis in ('OFFICIAL', 'FIELD_MEASURED', 'P2_GPS_AGGREGATE', 'ESTIMATED')),
  sample_count        integer,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  unique (from_route_stop_id, to_route_stop_id, time_band)
);

-- ---------------------------------------------------------------------
-- 7. 운행 조건·공지 (3.5)
-- ---------------------------------------------------------------------
create table shuttle_condition (
  id                  uuid primary key default gen_random_uuid(),
  shuttle_id          uuid not null references shuttle (id),
  route_id            uuid references route (id),
  direction_id        uuid references route_direction (id),
  condition_type      text not null check (condition_type in ('SUSPENDED', 'DETOUR', 'SCHEDULE_CHANGE', 'STOP_CLOSED')),
  affected_stop_id    uuid references stop (id),
  effective_from      timestamptz not null,
  effective_to        timestamptz,
  dataset             dataset_kind not null default 'TEST',
  verification_status verification_status not null default 'UNVERIFIED',
  verified_at         timestamptz,
  verified_by         uuid references admin_user (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admin_user (id),
  updated_by          uuid references admin_user (id),
  check (effective_to is null or effective_to > effective_from)
);

create table notice (
  id                   uuid primary key default gen_random_uuid(),
  shuttle_condition_id uuid references shuttle_condition (id),
  shuttle_id           uuid references shuttle (id),
  title                text not null,
  content              text not null,
  severity             text not null default 'INFO' check (severity in ('INFO', 'WARNING', 'CRITICAL')),
  publish_at           timestamptz not null,
  expire_at            timestamptz,
  dataset              dataset_kind not null default 'TEST',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references admin_user (id),
  updated_by           uuid references admin_user (id),
  check (expire_at is null or expire_at > publish_at)
);

-- ---------------------------------------------------------------------
-- 8. 환승 (3.6)
-- ---------------------------------------------------------------------
create table transfer_connection (
  id                   uuid primary key default gen_random_uuid(),
  from_point_id        uuid not null references stop_point (id),
  to_point_id          uuid not null references stop_point (id),
  walking_path         extensions.geography(LineString, 4326),
  walking_distance_m   integer,
  walking_minutes      smallint,
  min_transfer_minutes smallint,
  available_weekdays   smallint[],
  available_from_min   smallint,
  available_to_min     smallint,
  note                 text,
  dataset              dataset_kind not null default 'TEST',
  verification_status  verification_status not null default 'UNVERIFIED',
  verified_at          timestamptz,
  verified_by          uuid references admin_user (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references admin_user (id),
  updated_by           uuid references admin_user (id),
  check (from_point_id <> to_point_id)
);

create table transfer_verification (
  id                       uuid primary key default gen_random_uuid(),
  connection_id            uuid not null references transfer_connection (id) on delete cascade,
  result                   text not null check (result in ('PASSED', 'FAILED', 'NEEDS_RECHECK')),
  measured_walking_minutes smallint,
  verified_at              timestamptz not null default now(),
  verified_by              uuid references admin_user (id),
  memo                     text
);

-- ---------------------------------------------------------------------
-- 9. 출처·다국어·이력 (3.7)
-- ---------------------------------------------------------------------
create table source (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  source_type       text not null check (source_type in ('OFFICIAL_WEB', 'OFFICIAL_PDF', 'OPERATOR_EMAIL', 'FIELD_SURVEY')),
  url               text,
  archived_file_key text,
  usage_permission  text,
  checked_at        timestamptz not null,
  dataset           dataset_kind not null default 'TEST',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid references admin_user (id),
  updated_by        uuid references admin_user (id)
);

create table source_reference (
  id          uuid primary key default gen_random_uuid(),
  source_id   uuid not null references source (id) on delete cascade,
  entity_type text not null,
  entity_id   uuid not null,
  note        text,
  unique (source_id, entity_type, entity_id)
);

create table locale (
  code          text primary key,
  name_native   text not null,
  fallback_code text references locale (code),
  is_default    boolean not null default false,
  is_enabled    boolean not null default false,
  sort_order    smallint not null default 0,
  check (fallback_code is null or fallback_code <> code)
);
create unique index locale_single_default on locale (is_default) where is_default;

-- E1: 기본 언어 한국어, 대체 순서 ja → en → ko, en → ko
insert into locale (code, name_native, fallback_code, is_default, is_enabled, sort_order) values
  ('ko', '한국어', null, true,  true, 1);
insert into locale (code, name_native, fallback_code, is_default, is_enabled, sort_order) values
  ('en', 'English', 'ko', false, true, 2);
insert into locale (code, name_native, fallback_code, is_default, is_enabled, sort_order) values
  ('ja', '日本語',  'en', false, true, 3);

create table translation (
  id          uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id   uuid not null,
  field_name  text not null,
  locale_code text not null references locale (code),
  value       text not null,
  status      translation_status not null default 'DRAFT',
  source_hash text,
  reviewed_by uuid references admin_user (id),
  reviewed_at timestamptz,
  dataset     dataset_kind not null default 'TEST',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references admin_user (id),
  updated_by  uuid references admin_user (id),
  unique (entity_type, entity_id, field_name, locale_code)
);

create table ui_message (
  key        text primary key,
  "values"   jsonb not null,
  updated_at timestamptz not null default now()
);

create table change_history (
  id          bigint generated always as identity primary key,
  entity_type text not null,
  entity_id   uuid not null,
  action      text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'PUBLISH', 'VERIFY')),
  before_data jsonb,
  after_data  jsonb,
  changed_by  uuid references admin_user (id),
  changed_at  timestamptz not null default now(),
  summary     text
);
create index change_history_entity_idx on change_history (entity_type, entity_id, changed_at desc);

-- ---------------------------------------------------------------------
-- 10. 동의 (3.8) — 좌표 컬럼 없음
-- ---------------------------------------------------------------------
create table anon_device (
  id            uuid primary key,
  first_seen_at date not null default current_date,
  last_seen_at  date not null default current_date
);

create table consent_record (
  id             uuid primary key default gen_random_uuid(),
  device_id      uuid not null references anon_device (id) on delete cascade,
  purpose        consent_purpose not null,
  action         consent_action not null,
  policy_version text not null,
  locale_code    text not null references locale (code),
  occurred_at    timestamptz not null default now()
);
create index consent_record_device_idx on consent_record (device_id, purpose, occurred_at desc);

-- E2: 마지막 사용 후 13개월 경과 기기 삭제 (예약 작업에서 호출)
create or replace function purge_inactive_devices() returns integer
language sql security definer set search_path = public as $$
  with d as (
    delete from anon_device where last_seen_at < current_date - interval '13 months' returning 1
  ) select count(*)::integer from d;
$$;
revoke all on function purge_inactive_devices() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 11. 트리거: updated_at / 변경 이력
-- ---------------------------------------------------------------------
create or replace function record_change_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into change_history (entity_type, entity_id, action, before_data, after_data, changed_by)
  values (
    tg_table_name,
    coalesce(new.id, old.id),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    (select id from admin_user where id = auth.uid())
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'operator', 'shuttle', 'route', 'shuttle_eligibility', 'route_direction', 'route_shape',
    'stop', 'stop_point', 'route_stop', 'place', 'place_entrance', 'photo',
    'timetable_version', 'service_calendar', 'calendar_exception', 'trip', 'stop_time',
    'segment_travel_time', 'shuttle_condition', 'notice', 'transfer_connection',
    'source', 'translation'
  ] loop
    execute format('create trigger %I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
    execute format('create trigger %I_history after insert or update or delete on %I for each row execute function record_change_history()', t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 12. RLS
--   - 관리자: ADMIN 쓰기, ADMIN/VIEWER 읽기
--   - 공개(anon): PROD 데이터만, REJECTED 제외.
--     시간표·환승은 검증된 것만 (설계 1.2 E6 항목별 혼합 정책)
--   - 동의 기록은 서버(service role)만 기록. anon 직접 접근 불가
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'admin_role', 'admin_user', 'operator', 'shuttle', 'route', 'shuttle_eligibility', 'route_direction',
    'route_shape', 'stop', 'stop_point', 'route_stop', 'place', 'place_stop', 'place_entrance', 'photo',
    'timetable_version', 'service_calendar', 'calendar_exception', 'trip', 'stop_time',
    'segment_travel_time', 'shuttle_condition', 'notice', 'transfer_connection', 'transfer_verification',
    'source', 'source_reference', 'locale', 'translation', 'ui_message', 'change_history',
    'anon_device', 'consent_record'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_read on %I for select to authenticated using (is_admin_reader())', t);
  end loop;

  foreach t in array array[
    'operator', 'shuttle', 'route', 'shuttle_eligibility', 'route_direction',
    'route_shape', 'stop', 'stop_point', 'route_stop', 'place', 'place_stop', 'place_entrance', 'photo',
    'timetable_version', 'service_calendar', 'calendar_exception', 'trip', 'stop_time',
    'segment_travel_time', 'shuttle_condition', 'notice', 'transfer_connection', 'transfer_verification',
    'source', 'source_reference', 'translation', 'ui_message'
  ] loop
    execute format('create policy admin_write on %I for all to authenticated using (is_admin_writer()) with check (is_admin_writer())', t);
  end loop;
end;
$$;

-- 공개 읽기: 검증 컬럼이 있는 표시 데이터 (미검증은 배지와 함께 표시하므로 REJECTED만 제외)
do $$
declare t text;
begin
  foreach t in array array[
    'operator', 'route', 'route_direction', 'route_shape', 'stop', 'stop_point', 'route_stop',
    'place', 'place_entrance', 'shuttle_eligibility'
  ] loop
    if t = 'operator' then
      execute format('create policy public_read on %I for select to anon using (dataset = ''PROD'')', t);
    else
      execute format('create policy public_read on %I for select to anon using (dataset = ''PROD'' and verification_status <> ''REJECTED'')', t);
    end if;
  end loop;
end;
$$;

create policy public_read on shuttle for select to anon
  using (dataset = 'PROD' and is_active and verification_status <> 'REJECTED');
create policy public_read on place_stop for select to anon using (dataset = 'PROD');
create policy public_read on photo for select to anon
  using (dataset = 'PROD' and is_active and verification_status <> 'REJECTED');
create policy public_read on locale for select to anon using (is_enabled);
create policy public_read on ui_message for select to anon using (true);
create policy public_read on translation for select to anon using (dataset = 'PROD');
create policy public_read on source for select to anon using (dataset = 'PROD');
create policy public_read on source_reference for select to anon using (true);

-- 시간표: 게시된 버전 + 검증된 회차만 (미검증은 숨김)
create policy public_read on timetable_version for select to anon
  using (dataset = 'PROD' and status = 'PUBLISHED'
         and verification_status in ('SOURCE_CHECKED', 'FIELD_VERIFIED'));
create policy public_read on service_calendar for select to anon
  using (dataset = 'PROD' and verification_status in ('SOURCE_CHECKED', 'FIELD_VERIFIED'));
create policy public_read on calendar_exception for select to anon using (dataset = 'PROD');
create policy public_read on trip for select to anon
  using (dataset = 'PROD' and verification_status in ('SOURCE_CHECKED', 'FIELD_VERIFIED')
         and exists (select 1 from timetable_version v where v.id = timetable_version_id
                     and v.status = 'PUBLISHED' and v.dataset = 'PROD'));
create policy public_read on stop_time for select to anon
  using (dataset = 'PROD' and exists (select 1 from trip where trip.id = trip_id));
create policy public_read on segment_travel_time for select to anon
  using (dataset = 'PROD' and verification_status in ('SOURCE_CHECKED', 'FIELD_VERIFIED'));

-- 환승: 현장 검증된 연결만 추천에 사용
create policy public_read on transfer_connection for select to anon
  using (dataset = 'PROD' and verification_status = 'FIELD_VERIFIED');

-- 운행 조건·공지: 검증된 조건, 게시 기간 내 공지
create policy public_read on shuttle_condition for select to anon
  using (dataset = 'PROD' and verification_status in ('SOURCE_CHECKED', 'FIELD_VERIFIED'));
create policy public_read on notice for select to anon
  using (dataset = 'PROD' and publish_at <= now() and (expire_at is null or expire_at > now()));
