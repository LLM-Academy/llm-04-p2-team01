-- 주거 예시 글 23개에 사진을 붙입니다. 사진은 실제 장소나 집이 아닌 예시 그림입니다.
-- 먼저 photos/ 안의 폴더를 Storage의 photos 버킷에 그대로 올리고, seed-housing.sql 다음에 실행합니다.
begin;

update public.posts p set photo = v.photo
from (values
  (11, '8e04a2ab-efb6-5308-87fa-4366a174c029/97b6c8bb-7150-58a8-b6fa-c40a654f4b9a.jpg'),
  (12, '8e04a2ab-efb6-5308-87fa-4366a174c029/3b512ee5-8c4f-58e7-a3d3-10d5a85e74a8.jpg'),
  (13, '8e04a2ab-efb6-5308-87fa-4366a174c029/2e6808bd-7841-5c55-a5d0-da6d07cb8c9e.jpg'),
  (14, '8e04a2ab-efb6-5308-87fa-4366a174c029/8c300036-d5dc-52ce-b97d-001b2d856a8f.jpg'),
  (15, '8e04a2ab-efb6-5308-87fa-4366a174c029/99905816-e892-524e-a425-1c05faa5565b.jpg'),
  (18, '8e04a2ab-efb6-5308-87fa-4366a174c029/4157b90d-90cc-5a31-8747-c5422774842f.jpg'),
  (20, '8e04a2ab-efb6-5308-87fa-4366a174c029/113a44cc-a844-5771-adb8-d460ff4a5cc2.jpg'),
  (22, '8e04a2ab-efb6-5308-87fa-4366a174c029/231993d9-af8d-5b7c-a23c-07ae95108bed.jpg'),
  (23, '8e04a2ab-efb6-5308-87fa-4366a174c029/cffa3c9f-ac56-5736-a7eb-257fa2f54d68.jpg'),
  (24, '8e04a2ab-efb6-5308-87fa-4366a174c029/98bc05e5-2466-54bc-8948-90d9ececc322.jpg'),
  (25, '8e04a2ab-efb6-5308-87fa-4366a174c029/e35435d2-b19f-5ca1-8726-9296732c4292.jpg'),
  (28, '8e04a2ab-efb6-5308-87fa-4366a174c029/d6bb5970-eb26-525b-96ee-da8e800738ea.jpg'),
  (29, '8e04a2ab-efb6-5308-87fa-4366a174c029/876339f7-c64f-5cba-a756-b1f051c38587.jpg'),
  (35, '8e04a2ab-efb6-5308-87fa-4366a174c029/691dd8b6-e1c7-5dea-8244-ee638945eb1f.jpg'),
  (38, '8e04a2ab-efb6-5308-87fa-4366a174c029/57514272-b6ec-52ea-9b2f-fba18c50e52a.jpg'),
  (39, '8e04a2ab-efb6-5308-87fa-4366a174c029/96ff15d8-6c34-5af2-92a0-8d60bdfcdd15.jpg'),
  (41, '8e04a2ab-efb6-5308-87fa-4366a174c029/8b5c3892-2868-588a-927a-93c787bb247a.jpg'),
  (44, '8e04a2ab-efb6-5308-87fa-4366a174c029/898ac224-3989-5391-94dc-0e08a0222100.jpg'),
  (46, '8e04a2ab-efb6-5308-87fa-4366a174c029/feea1071-49c8-5377-a0ed-9964ccecec98.jpg'),
  (48, '8e04a2ab-efb6-5308-87fa-4366a174c029/4060f26f-2ece-5659-a032-e8383394ae76.jpg'),
  (56, '8e04a2ab-efb6-5308-87fa-4366a174c029/c3f50d68-5c58-512a-8594-aee54924709f.jpg'),
  (59, '8e04a2ab-efb6-5308-87fa-4366a174c029/02ff9618-ce32-5197-8c33-189c36756d86.jpg'),
  (60, '8e04a2ab-efb6-5308-87fa-4366a174c029/16e2bec1-3a03-5af1-a1f2-dc7a0bb5662b.jpg')
) as v (item, photo)
where p.sample->>'batch' = 'gj_housing_v1' and (p.sample->>'item')::int = v.item;

-- 사진을 붙인 것이 '수정됨'으로 보이지 않게 합니다.
update public.posts set edited_at = null
where sample->>'batch' = 'gj_housing_v1' and author_id is null;

commit;
