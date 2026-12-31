-- 매물의 여러 칸을 선택으로 바꿉니다. address.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 됩니다. 이미 올린 매물은 그대로입니다.
-- 비울 수 있는 칸: 건물 종류, 방향, 방향을 잰 곳, 사용승인일, 총 주차대수, 난방, 최소 계약 기간, 사진, 외국인 계약, 전입신고·체류지 신고
-- address.sql을 나중에 다시 실행했으면 이 파일도 다시 실행합니다(건물 종류를 비운 매물의 주소 가리기가 예전 내용으로 돌아갑니다).
begin;

alter table public.listings
  alter column kind drop not null, alter column built drop not null, alter column cars drop not null, alter column face drop not null,
  alter column face_by drop not null, alter column stay drop not null, alter column heat drop not null;

-- 외국인 계약(foreign)과 체류지 신고(report)는 확인한 매물에만 적힙니다. 없으면 사이트에 '확인 필요'로 나옵니다.
alter table public.listings drop constraint if exists listings_has_check;
alter table public.listings add constraint listings_has_check check (
  has <@ array['foreign', 'report', 'two', 'women', 'nego', 'bed', 'desk', 'closet', 'washer', 'fridge', 'aircon', 'induction', 'microwave', 'elev', 'parking', 'cctv', 'lock', 'pet', 'loft', 'kitchen']);

alter table public.listings drop constraint if exists listings_photos_check;
alter table public.listings add constraint listings_photos_check check (cardinality(photos) <= 10 and array_position(photos, null) is null
  and array_to_string(photos, ',') ~ '^([0-9a-f-]{36}/[0-9a-f-]{36}\.jpg(,[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg)*)?$');

-- 건물 종류를 모르면 정확한 주소를 가립니다(address.sql의 hide_addr에 kind is null을 더한 것).
create or replace function public.hide_addr(role text, kind text) returns boolean
language sql immutable set search_path = '' as $$
  select role = 'owner' or kind is null or kind in ('house', 'officetel')
$$;
revoke execute on function public.hide_addr(text, text) from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';
