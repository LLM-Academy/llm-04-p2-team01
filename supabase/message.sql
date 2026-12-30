-- 1:1 메시지와 프로필 배경 사진. profile.sql 다음에 SQL Editor에서 한 번 실행합니다.
-- 새 화면보다 먼저 실행합니다. 예전 화면은 그대로 돌아갑니다.
begin;

/* ---------- 프로필에 더하는 것 ---------- */

alter table public.profiles
  add column cover text,
  add constraint profiles_cover check (cover ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and split_part(cover, '/', 1) = id::text);

-- 메시지를 받을 사람. all: Google로 로그인한 누구나, follows: 내가 팔로우한 사람, none: 받지 않기
alter table public.profile_details add column dm text not null default 'all' check (dm in ('all', 'follows', 'none'));

/* ---------- 표 ---------- */

create table public.direct_messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references public.profiles on delete cascade,
  receiver_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) <= 500 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index direct_messages_pair on public.direct_messages (least(sender_id, receiver_id), greatest(sender_id, receiver_id), id desc);
create index direct_messages_sender_id on public.direct_messages (sender_id);
create index direct_messages_receiver_id on public.direct_messages (receiver_id);
alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from anon, authenticated;
grant select, delete on public.direct_messages to authenticated;
create policy "내 대화 읽기" on public.direct_messages for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id) and (select public.is_member()));
create policy "보낸 메시지 지우기" on public.direct_messages for delete to authenticated
  using (sender_id = (select auth.uid()) and (select public.is_member()));

-- 받은 사람이 '번역하기'를 누른 메시지의 번역. 보낸 사람이 읽었는지 알 수 없게 받은 사람만 봅니다. ai 함수가 저장합니다.
create table public.dm_translations (
  message_id bigint primary key references public.direct_messages on delete cascade,
  lang text not null,
  translated jsonb not null
);
alter table public.dm_translations enable row level security;
revoke all on public.dm_translations from anon, authenticated;
grant select on public.dm_translations to authenticated;
grant select, insert on public.dm_translations to service_role;
create policy "받은 메시지의 번역 읽기" on public.dm_translations for select to authenticated
  using (exists (select from public.direct_messages m where m.id = message_id and m.receiver_id = (select auth.uid())));

-- 대화마다 두 사람이 한 줄씩 가집니다. 이용자는 직접 읽거나 고치지 않습니다.
create table public.dm_sides (
  owner_id uuid not null references public.profiles on delete cascade,
  other_id uuid not null references public.profiles on delete cascade,
  wrote boolean not null default false, -- 내가 보낸 적이 있음. 그러면 상대는 내 설정과 관계없이 답장할 수 있습니다.
  seen bigint not null default 0, -- 여기까지 읽음
  started_at timestamptz, -- 내가 먼저 말을 건 때. 메시지를 지워도 남아 하루 횟수를 셉니다.
  recent timestamptz[] not null default '{}', -- 최근 1분 동안 보낸 때. 메시지를 지워도 남아 1분 횟수를 셉니다.
  primary key (owner_id, other_id)
);
create index dm_sides_other_id on public.dm_sides (other_id);
alter table public.dm_sides enable row level security;
revoke all on public.dm_sides from anon, authenticated;

-- 신고한 때의 내용을 함께 남깁니다. 보낸 사람이 메시지를 지워도 확인할 수 있습니다. Supabase 관리 화면에서만 봅니다.
create table public.dm_reports (
  id bigint generated always as identity primary key,
  message_id bigint references public.direct_messages on delete set null,
  sender_id uuid not null references public.profiles on delete cascade,
  reporter_id uuid not null references public.profiles on delete cascade,
  reason text not null check (reason in ('abuse', 'ad', 'privacy', 'scam', 'etc')),
  body text not null,
  sent_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);
create index dm_reports_sender_id on public.dm_reports (sender_id);
create index dm_reports_reporter_id on public.dm_reports (reporter_id);
alter table public.dm_reports enable row level security;
revoke all on public.dm_reports from anon, authenticated;

/* ---------- 보낼 수 있는지 ---------- */

-- ok: 보낼 수 있음, login: Google로 로그인하면 보낼 수 있음, off: 내가 '받지 않기'로 해 둠, closed: 보낼 수 없음(이유는 알리지 않음)
create function public.dm_state(who uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  theirs text;
begin
  if who is null or who = me or not exists (select from public.profiles p join auth.users u on u.id = p.id where p.id = who and u.raw_app_meta_data -> 'providers' ? 'google') then
    return 'closed';
  end if;
  select d.dm into theirs from public.profile_details d where d.user_id = who;
  theirs := coalesce(theirs, 'all');
  if not (public.is_member() and coalesce(auth.jwt() -> 'app_metadata' -> 'providers' ? 'google', false)) then
    return 'login'; -- 받는 사람의 설정은 알리지 않습니다.
  end if;
  if exists (select from public.blocks where (blocker_id, blocked_id) in ((me, who), (who, me))) or theirs = 'none' then
    return 'closed';
  end if;
  if theirs = 'follows' and not exists (select from public.follows where follower_id = who and followee_id = me)
    and not exists (select from public.dm_sides where owner_id = who and other_id = me and wrote) then
    return 'closed';
  end if;
  if exists (select from public.profile_details d where d.user_id = me and d.dm = 'none') then
    return 'off';
  end if;
  return 'ok';
end $$;

-- 프로필에 배경 사진(cover)과 메시지를 보낼 수 있는지(dm)를 더합니다.
drop function public.profile_card(uuid);
create function public.profile_card(who uuid)
returns table (id uuid, name text, bio text, photo text, color text, joined timestamptz, uni text, nation text, langs text[], followers int, following int, cover text, dm text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.bio, p.photo, p.color, date_trunc('month', p.created_at, 'Asia/Seoul'),
    case when d.show_uni then d.uni end, case when d.show_nation then d.nation end, case when d.show_langs then d.langs end,
    (select count(*)::int from public.follows f where f.followee_id = p.id),
    (select count(*)::int from public.follows f where f.follower_id = p.id),
    p.cover, public.dm_state(p.id)
  from public.profiles p left join public.profile_details d on d.user_id = p.id where p.id = who
$$;

-- save_profile()에 배경 사진과 메시지 받기 설정을 더해 한꺼번에 저장합니다.
create function public.save_card(name text, bio text, photo text, color text, uni text, nation text, langs text[], show_uni boolean, show_nation boolean, show_langs boolean, cover text, dm text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.save_profile(name, bio, photo, color, uni, nation, langs, show_uni, show_nation, show_langs);
  update public.profiles p set cover = save_card.cover where p.id = auth.uid();
  update public.profile_details d set dm = save_card.dm where d.user_id = auth.uid();
end $$;

/* ---------- 보내기, 읽기, 신고 ---------- */

create function public.send_message(who uuid, body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  daily_new constant int := 10; -- 하루에 새로 말을 걸 수 있는 사람 수. 한국 시간으로 날이 바뀌면 다시 셉니다.
  per_minute constant int := 10; -- 한 사람에게 1분 동안 보낼 수 있는 메시지 수
  times timestamptz[];
  state text;
  sent bigint;
begin
  if me is null then
    raise exception 'login required' using errcode = '42501';
  end if;
  -- 여러 창에서 한꺼번에 보내도 횟수와 순서가 어긋나지 않게 차례로 처리합니다.
  perform pg_advisory_xact_lock(hashtextextended('dm ' || me, 0));
  if who is not null then
    perform public.lock_pair(me, who);
  end if;
  state := public.dm_state(who);
  if state = 'login' then
    raise exception 'login required' using errcode = '42501';
  elsif state <> 'ok' then
    raise exception '%', 'dm_' || state using errcode = 'P0001';
  end if;
  if not exists (select from public.dm_sides where owner_id = me and other_id = who) then
    if (select count(*) from public.dm_sides where owner_id = me and started_at >= date_trunc('day', now(), 'Asia/Seoul')) >= daily_new then
      raise exception 'dm_limit' using errcode = 'P0001';
    end if;
    insert into public.dm_sides (owner_id, other_id, started_at) values (me, who, now()), (who, me, null);
  end if;
  select array(select x from unnest(s.recent) x where x > clock_timestamp() - interval '1 minute' order by x) into times
  from public.dm_sides s where s.owner_id = me and s.other_id = who;
  if cardinality(times) >= per_minute then
    raise exception 'dm_fast' using errcode = 'P0001';
  end if;
  insert into public.direct_messages (sender_id, receiver_id, body) values (me, who, send_message.body) returning id into sent;
  update public.dm_sides set wrote = true, recent = times || clock_timestamp() where owner_id = me and other_id = who;
  return sent;
end $$;

-- 내 대화 목록. 대화마다 마지막 메시지와 안 읽은 수입니다. 내가 차단한 사람은 뺍니다.
create function public.my_inbox()
returns table (id uuid, name text, photo text, color text, last_id bigint, body text, mine boolean, sent_at timestamptz, translated jsonb, unread int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.photo, p.color, m.id, m.body, m.sender_id = s.owner_id, m.created_at, tr.translated,
    (select count(*)::int from public.direct_messages n where least(n.sender_id, n.receiver_id) = least(s.owner_id, s.other_id)
      and greatest(n.sender_id, n.receiver_id) = greatest(s.owner_id, s.other_id) and n.id > s.seen and n.receiver_id = s.owner_id)
  from public.dm_sides s join public.profiles p on p.id = s.other_id
  cross join lateral (select * from public.direct_messages x where least(x.sender_id, x.receiver_id) = least(s.owner_id, s.other_id)
    and greatest(x.sender_id, x.receiver_id) = greatest(s.owner_id, s.other_id) order by x.id desc limit 1) m
  left join public.dm_translations tr on tr.message_id = m.id and m.receiver_id = s.owner_id
  where s.owner_id = auth.uid() and public.is_member() and not exists (select from public.blocks b where b.blocker_id = s.owner_id and b.blocked_id = s.other_id)
  order by m.id desc limit 200
$$;

-- 한 사람과의 대화에서 최근 것부터 most개. 내 권한으로 읽으므로 남의 대화는 나오지 않습니다.
create function public.my_talk(who uuid, most int)
returns table (id bigint, sender_id uuid, body text, created_at timestamptz, lang text, translated jsonb)
language sql stable set search_path = '' as $$
  select m.id, m.sender_id, m.body, m.created_at, tr.lang, tr.translated from public.direct_messages m left join public.dm_translations tr on tr.message_id = m.id
  where least(m.sender_id, m.receiver_id) = least(auth.uid(), who) and greatest(m.sender_id, m.receiver_id) = greatest(auth.uid(), who)
  order by m.id desc limit least(most, 1000)
$$;

-- 대화가 바뀌었는지 가볍게 확인하는 값. 새 메시지, 지운 메시지, 새 번역이 있으면 달라집니다.
create function public.talk_mark(who uuid) returns text
language sql stable set search_path = '' as $$
  select concat_ws('/', coalesce(max(m.id), 0), count(*), count(tr.message_id)) from public.direct_messages m left join public.dm_translations tr on tr.message_id = m.id
  where least(m.sender_id, m.receiver_id) = least(auth.uid(), who) and greatest(m.sender_id, m.receiver_id) = greatest(auth.uid(), who)
$$;

-- 번역할 메시지. 받은 사람만 번역할 수 있습니다.
create function public.my_message(message bigint) returns table (body text, translated boolean)
language sql stable set search_path = '' as $$
  select m.body, exists (select from public.dm_translations tr where tr.message_id = m.id) from public.direct_messages m where m.id = message and m.receiver_id = auth.uid()
$$;

-- upto: 화면에서 본 마지막 메시지 번호. 그 뒤에 온 것은 안 읽은 채로 둡니다.
create function public.read_talk(who uuid, upto bigint) returns void
language sql security definer set search_path = '' as $$
  update public.dm_sides s set seen = greatest(s.seen, least(upto, (select coalesce(max(m.id), 0) from public.direct_messages m
    where m.sender_id = who and m.receiver_id = auth.uid()))) where s.owner_id = auth.uid() and s.other_id = who
$$;

-- 받은 메시지만 신고할 수 있습니다. 두 번 신고해도 한 번만 적습니다.
create function public.report_message(message bigint, reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  insert into public.dm_reports (message_id, sender_id, reporter_id, reason, body, sent_at)
    select m.id, m.sender_id, m.receiver_id, report_message.reason, m.body, m.created_at from public.direct_messages m where m.id = message and m.receiver_id = auth.uid()
  on conflict (message_id, reporter_id) do nothing;
end $$;

/* ---------- 함수를 부를 수 있는 사람 ---------- */

revoke execute on function public.dm_state(uuid), public.profile_card(uuid), public.save_card(text, text, text, text, text, text, text[], boolean, boolean, boolean, text, text),
  public.send_message(uuid, text), public.my_inbox(), public.my_talk(uuid, int), public.talk_mark(uuid), public.my_message(bigint), public.read_talk(uuid, bigint), public.report_message(bigint, text) from public, anon, authenticated;
grant execute on function public.profile_card(uuid) to anon, authenticated;
grant execute on function public.save_card(text, text, text, text, text, text, text[], boolean, boolean, boolean, text, text),
  public.send_message(uuid, text), public.my_inbox(), public.my_talk(uuid, int), public.talk_mark(uuid), public.my_message(bigint), public.read_talk(uuid, bigint), public.report_message(bigint, text) to authenticated;

commit;
notify pgrst, 'reload schema';
