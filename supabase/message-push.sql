-- 메시지가 오면 휴대폰으로 알리기. push.sql, message.sql, owner.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 저장된 것은 그대로 남습니다.
-- 새 화면보다 먼저 실행합니다. 예전 화면은 그대로 돌아갑니다. 그다음 Database Webhooks를 한 번 등록합니다(map-homes/README.md의 '메시지 알림').
begin;

-- 메시지 알림을 켠 휴대폰에만 계정을 적습니다. 끄거나 로그아웃하면 비우고, 탈퇴하면 줄이 지워집니다.
alter table public.push_alerts add column if not exists member uuid references auth.users on delete cascade;
create index if not exists push_alerts_member on public.push_alerts (member) where member is not null;

-- 이 메시지를 알릴 휴대폰들. 서버(map-homes/api/message.js)만 부릅니다. 메시지 내용은 돌려주지 않습니다.
-- 이미 읽었거나, 지웠거나, 받는 사람이 차단한 사람이 보낸 것이면 아무 줄도 나오지 않습니다.
-- ask: 매물 문의(owner.sql의 ask_listing이 보낸 것), unread: 그 사람이 보낸 안 읽은 메시지 수, loud: 2분 안에 이어서 보낸 것이 아니라서 다시 소리를 냄
create or replace function public.message_phones(message bigint)
returns table (endpoint text, p256dh text, auth text, lang text, sender uuid, name text, ask boolean, unread int, loud boolean)
language sql stable security definer set search_path = '' as $$
  select a.endpoint, a.p256dh, a.auth, a.lang, m.sender_id, p.name, m.body like '[매물 문의] %',
    (select count(*)::int from public.direct_messages n where n.sender_id = m.sender_id and n.receiver_id = m.receiver_id and n.id > s.seen),
    not exists (select from public.direct_messages n where n.sender_id = m.sender_id and n.receiver_id = m.receiver_id
      and n.id < m.id and n.id > s.seen and n.created_at > m.created_at - interval '2 minutes')
  from public.direct_messages m
  join public.dm_sides s on s.owner_id = m.receiver_id and s.other_id = m.sender_id
  join public.profiles p on p.id = m.sender_id
  join public.push_alerts a on a.member = m.receiver_id
  where m.id = message and m.id > s.seen
    and not exists (select from public.blocks b where b.blocker_id = m.receiver_id and b.blocked_id = m.sender_id)
$$;
revoke execute on function public.message_phones(bigint) from public, anon, authenticated;
grant execute on function public.message_phones(bigint) to service_role;

commit;
notify pgrst, 'reload schema';
