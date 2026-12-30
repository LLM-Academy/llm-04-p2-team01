-- 글의 투표, 팔로우, 게시글 검색의 지난 세션. schema.sql, ai.sql 다음에 SQL Editor에서 한 번 실행합니다.
-- 있던 표에는 칸을 더하기만 하므로 예전 화면도 그대로 돌아갑니다.
begin;

/* ---------- 투표 ---------- */

alter table public.posts
  add column poll text[],
  add column poll_photos text[],
  add column poll_minutes int check (poll_minutes between 5 and 10080), -- 5분부터 7일까지
  add constraint posts_poll check (
    (poll is null and poll_minutes is null and poll_photos is null)
    or (poll is not null and poll_minutes is not null and array_ndims(poll) = 1 and array_lower(poll, 1) = 1 and cardinality(poll) between 2 and 4
        and array_position(poll, null) is null and body ~ '[^[:space:]]'
        and char_length(poll[1]) <= 25 and poll[1] ~ '^\S(.*\S)?$' and poll[1] !~ '[[:cntrl:]]'
        and char_length(poll[2]) <= 25 and poll[2] ~ '^\S(.*\S)?$' and poll[2] !~ '[[:cntrl:]]'
        and coalesce(char_length(poll[3]) <= 25 and poll[3] ~ '^\S(.*\S)?$' and poll[3] !~ '[[:cntrl:]]', true)
        and coalesce(char_length(poll[4]) <= 25 and poll[4] ~ '^\S(.*\S)?$' and poll[4] !~ '[[:cntrl:]]', true))
  ),
  -- 선택지마다 사진을 하나씩 붙일 수 있습니다. 사진이 없는 선택지 자리는 null입니다.
  add constraint posts_poll_photos check (
    poll_photos is null
    or (array_ndims(poll_photos) = 1 and array_lower(poll_photos, 1) = 1 and cardinality(poll_photos) = cardinality(poll)
        and coalesce(poll_photos[1] ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$', true) and coalesce(poll_photos[2] ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$', true)
        and coalesce(poll_photos[3] ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$', true) and coalesce(poll_photos[4] ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$', true))
  );
grant insert (poll, poll_photos, poll_minutes) on public.posts to authenticated;
create policy "투표 사진은 내 폴더 것만" on public.posts as restrictive for insert to authenticated
  with check (coalesce(split_part(poll_photos[1], '/', 1) = (select auth.uid())::text, true) and coalesce(split_part(poll_photos[2], '/', 1) = (select auth.uid())::text, true)
    and coalesce(split_part(poll_photos[3], '/', 1) = (select auth.uid())::text, true) and coalesce(split_part(poll_photos[4], '/', 1) = (select auth.uid())::text, true));

-- 누가 무엇을 골랐는지는 아무도 바로 읽을 수 없습니다. 아래 함수로만 투표하고 개수를 봅니다.
create table public.poll_votes (
  post_id bigint not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  choice int not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index poll_votes_user_id on public.poll_votes (user_id);
alter table public.poll_votes enable row level security;
revoke all on public.poll_votes from anon, authenticated;

-- Google로 로그인한 계정인지(닉네임만 정한 익명 계정은 아님)
create function public.is_member() returns boolean
language sql stable set search_path = '' as $$
  select auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;

-- 투표합니다. done: 투표함, already: 이미 했음, closed: 끝났거나 없는 투표
create function public.vote(post bigint, pick int) returns text
language plpgsql security definer set search_path = '' as $$
declare
  p public.posts;
begin
  if not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  select * into p from public.posts where id = post for share; -- 투표하는 동안 글을 고치지 못하게 합니다.
  if p.poll is null or now() >= p.created_at + make_interval(mins => p.poll_minutes) then
    return 'closed';
  end if;
  if pick is null or pick < 1 or pick > cardinality(p.poll) then
    raise exception 'unknown option' using errcode = '22023';
  end if;
  insert into public.poll_votes (post_id, user_id, choice) values (post, auth.uid(), pick) on conflict do nothing;
  return case when found then 'done' else 'already' end;
end $$;

-- 투표 결과. 투표했거나 끝난 뒤에만 선택지별 개수(counts)를 줍니다.
create function public.poll_results(ids bigint[])
returns table (post_id bigint, total int, mine int, closed boolean, counts int[])
language sql stable security definer set search_path = '' as $$
  select r.id, r.total, r.mine, r.closed, case when r.closed or r.mine is not null then r.counts end
  from (
    select p.id,
      now() >= p.created_at + make_interval(mins => p.poll_minutes) as closed,
      (select count(*)::int from public.poll_votes v where v.post_id = p.id) as total,
      (select v.choice from public.poll_votes v where v.post_id = p.id and v.user_id = auth.uid()) as mine,
      (select array_agg((select count(*)::int from public.poll_votes v where v.post_id = p.id and v.choice = n) order by n)
        from generate_series(1, cardinality(p.poll)) n) as counts
    from public.posts p where p.id = any (ids[1:500]) and p.poll is not null
  ) r
$$;

-- 첫 표가 들어온 뒤에는 글을 고칠 수 없습니다. 질문을 바꾸면 결과의 뜻이 달라지기 때문입니다.
create function public.lock_poll() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from public.poll_votes where post_id = old.id) then
    raise exception 'poll_locked' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger lock_poll before update of body, photo on public.posts for each row
  when (old.poll is not null and (old.body, old.photo) is distinct from (new.body, new.photo))
  execute function public.lock_poll();

/* ---------- 팔로우 ---------- */

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles on delete cascade,
  followee_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_id on public.follows (followee_id);
alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;
grant select, insert (followee_id), delete on public.follows to authenticated;
-- 누가 누구를 팔로우하는지는 본인만 봅니다.
create policy "내 팔로우 읽기" on public.follows for select to authenticated using (follower_id = (select auth.uid()));
create policy "팔로우하기" on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "팔로우 취소하기" on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

-- 팔로우한 사람들의 최근 글. 전체 목록(300개)보다 오래된 글도 나옵니다.
create function public.followed_posts() returns setof public.posts
language sql stable set search_path = '' as $$
  select p.* from public.posts p join public.follows f on f.followee_id = p.author_id
  where f.follower_id = auth.uid() order by p.created_at desc, p.id desc limit 100
$$;

/* ---------- 게시글 검색의 지난 세션 ---------- */

-- turns: [{"q": 질문, "a": [답의 줄], "p": [찾은 글 번호], "f": 파일을 넣었는지}]. 넣은 사진과 파일은 저장하지 않습니다.
-- kept_at: 마지막으로 질문했거나 고정을 푼 때. 고정하지 않았으면 이때부터 7일 뒤에 지웁니다.
create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null,
  turns jsonb not null,
  asked_at timestamptz not null default now(),
  kept_at timestamptz not null default now(),
  pinned boolean not null default false
);
create index chat_sessions_user_id on public.chat_sessions (user_id, asked_at desc);
create index chat_sessions_kept_at on public.chat_sessions (kept_at) where not pinned;
alter table public.chat_sessions enable row level security;
revoke all on public.chat_sessions from anon, authenticated;
grant select, delete on public.chat_sessions to authenticated;
create policy "내 세션 읽기" on public.chat_sessions for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()) and (pinned or kept_at > now() - interval '7 days'));
create policy "내 세션 지우기" on public.chat_sessions for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));

create function public.clear_old_chats() returns void
language sql security definer set search_path = '' as $$
  delete from public.chat_sessions where not pinned and kept_at <= now() - interval '7 days'
$$;

-- 질문과 답 하나를 더하고 세션 번호를 돌려줍니다. chat이 없거나 이미 지워졌으면 새 세션을 만듭니다.
-- 한 세션은 최근 50개 질문, 한 사람은 고정하지 않은 세션 100개까지입니다.
create function public.add_chat_turn(chat uuid, turn jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  saved uuid;
begin
  if not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  if jsonb_typeof(turn) is distinct from 'object' or jsonb_typeof(turn -> 'q') is distinct from 'string'
    or turn ->> 'q' !~ '[^[:space:]]' or octet_length(turn::text) > 16000 then
    raise exception 'bad turn' using errcode = '22023';
  end if;
  perform public.clear_old_chats();
  update public.chat_sessions s set
    turns = (case when jsonb_array_length(s.turns) >= 50 then s.turns - 0 else s.turns end) || jsonb_build_array(turn),
    asked_at = now(), kept_at = now()
  where s.id = chat and s.user_id = me returning s.id into saved;
  if saved is null then
    insert into public.chat_sessions (user_id, title, turns) values (me, left(btrim(turn ->> 'q'), 80), jsonb_build_array(turn)) returning id into saved;
    delete from public.chat_sessions where id in (
      select id from public.chat_sessions where user_id = me and not pinned order by asked_at desc, id offset 100);
  end if;
  return saved;
end $$;

-- 고정하거나 풉니다. 고정은 20개까지이고, 더 고정하려 하면 'full'을 돌려줍니다. 풀면 그때부터 7일 뒤에 지워집니다.
create function public.pin_chat(chat uuid, pin boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
begin
  if not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('pin_chat ' || me, 0));
  if pin and (select count(*) from public.chat_sessions where user_id = me and pinned and id <> chat) >= 20 then
    return 'full';
  end if;
  update public.chat_sessions set pinned = pin, kept_at = case when pin then kept_at else now() end
    where id = chat and user_id = me and pinned <> pin and (pinned or kept_at > now() - interval '7 days');
  return case when found or exists (select from public.chat_sessions where id = chat and user_id = me and pinned = pin) then 'done' else 'gone' end;
end $$;

/* ---------- 함수를 부를 수 있는 사람 ---------- */

revoke execute on function public.is_member(), public.vote(bigint, int), public.poll_results(bigint[]), public.lock_poll(), public.followed_posts(),
  public.clear_old_chats(), public.add_chat_turn(uuid, jsonb), public.pin_chat(uuid, boolean) from public, anon, authenticated;
grant execute on function public.is_member(), public.vote(bigint, int), public.followed_posts(), public.add_chat_turn(uuid, jsonb), public.pin_chat(uuid, boolean) to authenticated;
grant execute on function public.poll_results(bigint[]) to anon, authenticated;

-- 다시 오지 않는 사람의 세션도 지우도록 매시간 돌립니다(Supabase의 pg_cron).
do $$
begin
  if exists (select from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('clear-old-chats', '17 * * * *', 'select public.clear_old_chats()');
  end if;
end $$;

commit;
notify pgrst, 'reload schema';
