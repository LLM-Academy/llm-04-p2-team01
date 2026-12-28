-- 화면 확인용 예시 글입니다. 계정, 글, 금액은 모두 지어낸 것입니다. schema.sql 다음에 한 번 실행합니다.
-- 예시만 지우려면: delete from public.posts where sample is not null;
begin;

insert into public.posts (author_id, sample, cat, kind, body, home_type, rent, deposit, found_by, lived_year, good, bad, like_count, repost_count, created_at)
  values (null, '{"name":"투안","original":"Mình đang tìm bạn cùng luyện nói tiếng Hàn. Mỗi tuần một lần, gặp nhau trước thư viện trường được không?"}'::jsonb, 'free', null, '한국어 말하기 연습을 같이 할 친구를 찾습니다. 매주 한 번, 학교 도서관 앞에서 만나면 어떨까요?', null, null, null, null, null, null, null, 31, 2, now() - interval '190 minutes');

with post as (
  insert into public.posts (author_id, sample, cat, kind, body, home_type, rent, deposit, found_by, lived_year, good, bad, like_count, repost_count, created_at)
  values (null, '{"name":"민준"}'::jsonb, 'free', null, '주말에 중고 책상과 의자를 나눔합니다. 직접 가져가실 수 있는 분이면 좋겠어요. 관심 있으면 댓글 남겨 주세요.', null, null, null, null, null, null, null, 12, 1, now() - interval '80 minutes')
  returning id
)
insert into public.comments (post_id, author_id, sample, body, created_at)
select post.id, null, jsonb_build_object('name', c.name), c.body, now() - c.minutes * interval '1 minute'
from post, (values
  ('투안', '책상 아직 있나요? 토요일에 갈 수 있어요.', 60)
) as c (name, body, minutes);

with post as (
  insert into public.posts (author_id, sample, cat, kind, body, home_type, rent, deposit, found_by, lived_year, good, bad, like_count, repost_count, created_at)
  values (null, '{"name":"흐엉","area":"예시동"}'::jsonb, 'home', 'review', '1년 동안 살았던 집 후기입니다.', 'one', 30, 300, 'friend', 2025, '버스 정류장이 가깝고 조용해요.', '겨울에 난방비가 많이 나왔어요.', 9, 1, now() - interval '65 minutes')
  returning id
)
insert into public.comments (post_id, author_id, sample, body, created_at)
select post.id, null, jsonb_build_object('name', c.name), c.body, now() - c.minutes * interval '1 minute'
from post, (values
  ('린', '난방비 이야기 도움이 됐어요. 고맙습니다!', 50)
) as c (name, body, minutes);

with post as (
  insert into public.posts (author_id, sample, cat, kind, body, home_type, rent, deposit, found_by, lived_year, good, bad, like_count, repost_count, created_at)
  values (null, '{"name":"린","original":"【Hỏi về thuê phòng】\n\nChào mọi người, mình là du học sinh mới nhập học!\n\nMình đang tìm phòng trọ gần trường. Có ai biết cần kiểm tra những gì trước khi ký hợp đồng không?\n\nMình đăng tạm danh sách tự tổng hợp. Nếu còn thiếu gì, mọi người bình luận giúp mình nhé.\n\n— Linh","paper":{"ko":["계약 전 확인 목록","집주인과 계약하는 사람이 같은지","보증금과 월세 금액","관리비에 포함되는 항목","계약 기간과 이사 날짜","고장 난 곳 사진 찍어 두기","계약서 사본 받기"],"vi":["Cần kiểm tra trước khi ký","Người ký có đúng là chủ nhà không","Tiền cọc và tiền thuê tháng","Phí quản lý gồm những gì","Thời hạn hợp đồng và ngày chuyển nhà","Chụp ảnh những chỗ bị hỏng","Nhận bản sao hợp đồng"]}}'::jsonb, 'home', 'ask', '【방 구하기 질문】

안녕하세요, 이번에 입학한 유학생입니다!

학교 근처에서 자취방을 찾고 있어요. 계약서에 서명하기 전에 무엇을 확인해야 하는지 아시는 분 있나요?

일단 제가 정리한 목록을 올려요. 빠진 것이 있으면 댓글로 알려 주세요.

— 린 드림', null, null, null, null, null, null, null, 24, 3, now() - interval '40 minutes')
  returning id
)
insert into public.comments (post_id, author_id, sample, body, created_at)
select post.id, null, jsonb_build_object('name', c.name), c.body, now() - c.minutes * interval '1 minute'
from post, (values
  ('민준', '방을 볼 때 수도와 난방이 잘 되는지도 직접 켜 보세요.', 30),
  ('마이', '저는 친구와 같이 가서 확인했어요. 혼자보다 마음이 편했어요.', 22)
) as c (name, body, minutes);

insert into public.posts (author_id, sample, cat, kind, body, home_type, rent, deposit, found_by, lived_year, good, bad, like_count, repost_count, created_at)
  values (null, '{"name":"마이","original":"Có ai biết cửa hàng nào gần trường bán nguyên liệu nấu phở không?"}'::jsonb, 'life', null, '학교 근처에서 쌀국수 재료를 살 수 있는 가게를 아시는 분?', null, null, null, null, null, null, null, 1, 0, now() - interval '3 minutes');

insert into public.posts (author_id, sample, cat, kind, body, home_type, rent, deposit, found_by, lived_year, good, bad, like_count, repost_count, created_at)
  values (null, '{"name":"하나"}'::jsonb, 'life', null, '분리수거 요일이 건물마다 다르네요. 처음 이사 온 분은 집주인에게 먼저 물어보세요.', null, null, null, null, null, null, null, 2, 0, now() - interval '2 minutes');

commit;
