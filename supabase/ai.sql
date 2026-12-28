-- 자동 번역과 AI 답변에 필요한 것입니다. schema.sql, seed.sql 다음에 SQL Editor에서 한 번 실행합니다.
begin;

-- lang: 원문의 언어, translated: 언어별 번역 {"vi": {"body": "...", "good": "...", "bad": "..."}}
-- 이용자는 이 칸을 읽을 수만 있고, 서버 기능(functions/ai)만 채웁니다.
alter table public.posts add column lang text, add column translated jsonb;
alter table public.comments add column lang text, add column translated jsonb;
grant select, update (lang, translated) on public.posts, public.comments to service_role;

-- 하루 횟수
create table public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  kind text not null,
  used int not null,
  primary key (user_id, day, kind)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- 오늘 횟수가 남아 있으면 한 번 쓰고 true, 다 썼으면 false를 돌려줍니다. 날짜는 한국 시간으로 바뀝니다.
create function public.use_ai(what text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  daily_limit constant int := case what when 'ask' then 20 when 'translate' then 100 end; -- 한 사람의 하루 질문 수, 번역 수
  me constant uuid := auth.uid();
  today constant date := (now() at time zone 'Asia/Seoul')::date;
begin
  if daily_limit is null then
    raise exception 'unknown kind';
  end if;
  delete from public.ai_usage where user_id = me and day < today;
  insert into public.ai_usage as u (user_id, day, kind, used) values (me, today, what, 1)
  on conflict (user_id, day, kind) do update set used = u.used + 1 where u.used < daily_limit;
  return found;
end $$;
revoke execute on function public.use_ai(text) from public, anon;
grant execute on function public.use_ai(text) to authenticated;

-- 예시 글의 번역. 베트남어 글은 원문을 본문으로 옮깁니다.
alter table public.posts disable trigger stamp_edit;
update public.posts set lang = 'vi', body = sample->>'original', sample = sample - 'original', translated = jsonb_build_object('ko', jsonb_build_object('body', body))
  where sample ? 'original';
alter table public.posts enable trigger stamp_edit;
update public.posts set lang = 'ko', translated = '{}' where sample is not null and lang is null;
update public.comments set lang = 'ko' where sample is not null;

update public.posts p set translated = p.translated || v.translated::jsonb
from (values
  ('투안', '{"en":{"body":"I''m looking for a friend to practice speaking Korean with. How about meeting once a week in front of the university library?"}}'),
  ('민준', '{"vi":{"body":"Cuối tuần này mình tặng lại bàn và ghế cũ. Bạn nào có thể tự đến lấy thì tốt quá. Nếu quan tâm, hãy để lại bình luận nhé."},"en":{"body":"I''m giving away a used desk and chair this weekend. It would be great if you can pick them up yourself. Leave a comment if you''re interested."}}'),
  ('흐엉', '{"vi":{"body":"Đây là đánh giá về căn nhà mình đã ở trong 1 năm.","good":"Gần trạm xe buýt và yên tĩnh.","bad":"Mùa đông tiền sưởi khá cao."},"en":{"body":"This is a review of the place where I lived for a year.","good":"It''s close to the bus stop and quiet.","bad":"The heating bills were high in winter."}}'),
  ('린', '{"en":{"body":"[Question about finding a room]\n\nHi everyone, I''m an international student who just started here!\n\nI''m looking for a room near the university. Does anyone know what I should check before signing the contract?\n\nHere is the list I''ve put together so far. If anything is missing, please tell me in the comments.\n\n— Linh"}}'),
  ('마이', '{"en":{"body":"Does anyone know a shop near the university that sells ingredients for pho?"}}'),
  ('하나', '{"vi":{"body":"Mỗi tòa nhà có ngày phân loại rác khác nhau. Bạn nào mới chuyển đến hãy hỏi chủ nhà trước nhé."},"en":{"body":"Recycling days are different for each building. If you''ve just moved in, ask your landlord first."}}')
) as v (name, translated) where p.sample->>'name' = v.name;
update public.posts set sample = jsonb_set(sample, '{paper,en}', '["Checklist before signing","The person signing is really the owner","Deposit and monthly rent","What the maintenance fee covers","Contract period and moving date","Take photos of anything broken","Get a copy of the contract"]')
  where sample ? 'paper';
update public.comments c set translated = v.translated::jsonb
from (values
  ('책상 아직%', '{"vi":{"body":"Bàn còn không bạn? Thứ Bảy mình có thể đến lấy."},"en":{"body":"Is the desk still available? I can come on Saturday."}}'),
  ('난방비 이야기%', '{"vi":{"body":"Thông tin về tiền sưởi rất hữu ích. Cảm ơn bạn!"},"en":{"body":"The part about heating costs was helpful. Thank you!"}}'),
  ('방을 볼 때%', '{"vi":{"body":"Khi xem phòng, bạn hãy tự bật thử nước và hệ thống sưởi nhé."},"en":{"body":"When you see the room, turn on the water and heating yourself to check that they work."}}'),
  ('저는 친구와%', '{"vi":{"body":"Mình đi xem cùng một người bạn. Yên tâm hơn đi một mình."},"en":{"body":"I went with a friend to check. It felt more comfortable than going alone."}}')
) as v (body, translated) where c.sample is not null and c.body like v.body;

-- 글을 고치면 예전 번역을 지웁니다.
create or replace function public.stamp_edit() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.edited_at := now();
  if (new.body, new.good, new.bad) is distinct from (old.body, old.good, old.bad) then
    new.lang := null;
    new.translated := null;
  end if;
  return new;
end $$;

commit;
