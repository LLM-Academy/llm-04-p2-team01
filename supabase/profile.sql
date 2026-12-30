-- 유저 프로필, 차단, 프로필 신고, 댓글 신고와 자동 숨김, 알림 읽음. social.sql 다음에 SQL Editor에서 한 번 실행합니다.
-- 새 화면보다 먼저 실행해야 합니다. 예전 화면은 그대로 돌아가고, 닉네임만 정한 계정의 팔로우만 막힙니다.
begin;

/* ---------- 프로필 ---------- */

-- 늘 공개되는 것. 이용자는 아래 save_profile()로만 고칩니다.
alter table public.profiles
  add column bio text check (char_length(bio) <= 150 and bio ~ '[^[:space:]]'),
  add column photo text,
  add column color text check (color in ('#8a3b4f', '#2f6b57', '#3d5a94', '#7a5a1e', '#6a4694', '#9a4a2c', '#4a5f6b')),
  add constraint profiles_photo check (photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and split_part(photo, '/', 1) = id::text);

-- 공개할지 본인이 고르는 것. 본인만 읽을 수 있고, 다른 사람은 profile_card()로 공개한 것만 봅니다.
create table public.profile_details (
  user_id uuid primary key references public.profiles on delete cascade,
  uni text check (char_length(uni) <= 40 and uni ~ '^\S(.*\S)?$' and uni !~ '[[:cntrl:]]'),
  nation text check (nation ~ '^[A-Z]{2}$'),
  langs text[] not null default '{}' check (cardinality(langs) <= 5 and array_position(langs, null) is null
    and char_length(array_to_string(langs, '')) = 2 * cardinality(langs) and array_to_string(langs, ',') ~ '^([a-z]{2}(,[a-z]{2})*)?$'),
  show_uni boolean not null default false,
  show_nation boolean not null default false,
  show_langs boolean not null default false
);
alter table public.profile_details enable row level security;
revoke all on public.profile_details from anon, authenticated;
grant select on public.profile_details to authenticated;
create policy "내 정보 읽기" on public.profile_details for select to authenticated using (user_id = (select auth.uid()));

-- 다른 사람에게 보이는 모습. 공개하지 않은 항목은 null입니다.
create function public.profile_card(who uuid)
returns table (id uuid, name text, bio text, photo text, color text, joined timestamptz, uni text, nation text, langs text[], followers int, following int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.bio, p.photo, p.color, date_trunc('month', p.created_at, 'Asia/Seoul'),
    case when d.show_uni then d.uni end, case when d.show_nation then d.nation end, case when d.show_langs then d.langs end,
    (select count(*)::int from public.follows f where f.followee_id = p.id),
    (select count(*)::int from public.follows f where f.follower_id = p.id)
  from public.profiles p left join public.profile_details d on d.user_id = p.id where p.id = who
$$;

-- 닉네임과 프로필을 한꺼번에 저장합니다. Google로 로그인한 계정만 씁니다.
create function public.save_profile(name text, bio text, photo text, color text, uni text, nation text, langs text[], show_uni boolean, show_nation boolean, show_langs boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  update public.profiles p set name = save_profile.name, bio = save_profile.bio, photo = save_profile.photo, color = save_profile.color where p.id = auth.uid();
  if not found then
    raise exception 'no profile' using errcode = 'P0002';
  end if;
  insert into public.profile_details as d values (auth.uid(), uni, nation, coalesce(langs, '{}'), coalesce(show_uni, false), coalesce(show_nation, false), coalesce(show_langs, false))
  on conflict (user_id) do update set uni = excluded.uni, nation = excluded.nation, langs = excluded.langs,
    show_uni = excluded.show_uni, show_nation = excluded.show_nation, show_langs = excluded.show_langs;
end $$;

/* ---------- 차단 ---------- */

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_id on public.blocks (blocked_id);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select, insert (blocked_id), delete on public.blocks to authenticated;
-- 누구를 차단했는지는 본인만 봅니다.
create policy "내 차단 읽기" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "차단하기" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "차단 풀기" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));

-- 두 사람의 팔로우와 차단이 동시에 들어와도 어긋나지 않게 차례로 처리합니다.
create function public.lock_pair(a uuid, b uuid) returns void
language sql set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('pair ' || least(a, b) || greatest(a, b), 0))
$$;

-- 차단하면 서로의 팔로우가 풀립니다.
create function public.drop_follows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_pair(new.blocker_id, new.blocked_id);
  delete from public.follows where (follower_id, followee_id) in ((new.blocker_id, new.blocked_id), (new.blocked_id, new.blocker_id));
  return new;
end $$;
create trigger drop_follows before insert on public.blocks for each row execute function public.drop_follows();

/* ---------- 팔로우 ---------- */

-- 팔로우는 Google로 로그인한 계정만 합니다. 차단한 사이에서는 할 수 없습니다.
create function public.check_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  perform public.lock_pair(new.follower_id, new.followee_id);
  if exists (select from public.blocks where (blocker_id, blocked_id) in ((new.follower_id, new.followee_id), (new.followee_id, new.follower_id))) then
    raise exception 'cannot_follow' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger check_follow before insert on public.follows for each row execute function public.check_follow();

-- 이 파일을 실행하기 전의 팔로우는 상대에게 알리지 않는다고 안내했으므로 누구인지 알려 주지 않습니다.
alter table public.follows add column quiet boolean not null default false;
update public.follows set quiet = true;

-- 나를 팔로우한 사람. 본인만 봅니다. 알리지 않기로 한 사람은 빈 줄로 주어 몇 명인지만 알 수 있습니다.
create function public.my_followers()
returns table (id uuid, name text, photo text, color text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.photo, p.color, case when not f.quiet then f.created_at end from public.follows f left join public.profiles p on p.id = f.follower_id and not f.quiet
  where f.followee_id = auth.uid() order by f.quiet, f.created_at desc limit 200
$$;

/* ---------- 프로필 신고 ---------- */

-- 신고 내용은 이용자가 읽을 수 없고, Supabase 관리 화면에서만 봅니다.
create table public.profile_reports (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  reason text not null check (reason in ('abuse', 'ad', 'privacy', 'scam', 'etc')),
  created_at timestamptz not null default now(),
  unique (profile_id, reporter_id),
  check (profile_id <> reporter_id)
);
create index profile_reports_reporter_id on public.profile_reports (reporter_id);
alter table public.profile_reports enable row level security;
revoke all on public.profile_reports from anon, authenticated;
grant insert (profile_id, reason) on public.profile_reports to authenticated;
create policy "프로필 신고하기" on public.profile_reports for insert to authenticated with check (reporter_id = (select auth.uid()));

/* ---------- 댓글 신고, 신고가 모이면 숨기기 ---------- */

-- 이용자는 자기가 신고한 댓글 번호만 읽습니다(그 댓글을 자기 화면에서 빼려고). 나머지는 Supabase 관리 화면에서만 봅니다.
create table public.comment_reports (
  id bigint generated always as identity primary key,
  comment_id bigint not null references public.comments on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  reason text not null check (reason in ('abuse', 'ad', 'privacy', 'scam', 'etc')),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);
create index comment_reports_reporter_id on public.comment_reports (reporter_id);
alter table public.comment_reports enable row level security;
revoke all on public.comment_reports from anon, authenticated;
grant select (comment_id), insert (comment_id, reason) on public.comment_reports to authenticated;
create policy "내가 신고한 댓글 읽기" on public.comment_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "댓글 신고하기" on public.comment_reports for insert to authenticated with check (reporter_id = (select auth.uid()));

-- member: Google로 로그인한 계정의 신고인지. 익명 계정과 이메일 계정은 얼마든지 새로 만들 수 있어 숨길 때 세지 않습니다. 이용자는 이 칸을 쓸 수 없습니다.
alter table public.reports add column member boolean not null default (public.is_member() and coalesce(auth.jwt() -> 'app_metadata' -> 'providers' ? 'google', false));
alter table public.comment_reports add column member boolean not null default (public.is_member() and coalesce(auth.jwt() -> 'app_metadata' -> 'providers' ? 'google', false));
update public.reports r set member = true from auth.users u where u.id = r.reporter_id and u.raw_app_meta_data -> 'providers' ? 'google';

-- report_state: hidden이면 쓴 사람에게만 보입니다. 운영자가 kept로 바꾸면 다시 보이고, 신고가 더 들어와도 숨기지 않습니다.
alter table public.posts add column report_state text check (report_state in ('hidden', 'kept'));
alter table public.comments add column report_state text check (report_state in ('hidden', 'kept'));
drop policy "누구나 읽기" on public.posts;
create policy "누구나 읽기" on public.posts for select to anon, authenticated
  using (report_state is distinct from 'hidden' or author_id = (select auth.uid()));
drop policy "누구나 읽기" on public.comments;
create policy "누구나 읽기" on public.comments for select to anon, authenticated
  using (author_id = (select auth.uid())
    or (report_state is distinct from 'hidden' and exists (select from public.posts p where p.id = post_id))); -- 숨긴 글의 댓글도 함께 숨깁니다.

-- 서로 다른 3명이 신고하면 숨깁니다. 쓴 사람의 신고는 세지 않고, 예시 글(author_id가 없음)은 숨기지 않습니다. 신고가 동시에 들어와도 빠짐없이 세도록 글이나 댓글을 먼저 잠급니다.
create function public.hide_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  enough constant int := 3;
begin
  if not new.member then
    return null;
  end if;
  if tg_table_name = 'reports' then
    perform from public.posts where id = new.post_id for no key update;
    update public.posts p set report_state = 'hidden' where p.id = new.post_id and p.report_state is null
      and (select count(*) from public.reports r where r.post_id = p.id and r.member and r.reporter_id <> p.author_id) >= enough;
  else
    perform from public.comments where id = new.comment_id for no key update;
    update public.comments c set report_state = 'hidden' where c.id = new.comment_id and c.report_state is null
      and (select count(*) from public.comment_reports r where r.comment_id = c.id and r.member and r.reporter_id <> c.author_id) >= enough;
  end if;
  return null;
end $$;
create trigger hide_reported after insert on public.reports for each row execute function public.hide_reported();
create trigger hide_reported after insert on public.comment_reports for each row execute function public.hide_reported();

-- 되살린 글의 내용을 바꾸면 다시 숨길 수 있게 합니다. 바꾸기 전에 들어온 신고는 남겨 두되 세지 않습니다.
create function public.recheck_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.reports set member = false where post_id = new.id;
  new.report_state := null;
  return new;
end $$;
create trigger recheck_reported before update of body, photo, good, bad on public.posts for each row
  when (old.report_state = 'kept' and (old.body, old.photo, old.good, old.bad) is distinct from (new.body, new.photo, new.good, new.bad))
  execute function public.recheck_reported();

/* ---------- 알림 읽음 ---------- */

-- seen_at까지의 알림은 모두 읽은 것입니다. read는 그 뒤의 알림 가운데 하나씩 눌러 읽은 것입니다.
-- 알림 이름: c댓글 번호, p글 번호, f팔로우한 사람(취소했다가 다시 팔로우해도 같은 이름이라, 한 번 읽었으면 되풀이해 알리지 않습니다)
create table public.notice_state (
  user_id uuid primary key references public.profiles on delete cascade,
  seen_at timestamptz not null default 'epoch',
  read text[] not null default '{}'
);
alter table public.notice_state enable row level security;
revoke all on public.notice_state from anon, authenticated;
grant select on public.notice_state to authenticated;
create policy "내 읽음 읽기" on public.notice_state for select to authenticated using (user_id = (select auth.uid()));
-- 지금까지 온 알림은 읽은 것으로 시작합니다.
insert into public.notice_state (user_id, seen_at) select id, now() from public.profiles;
-- 새로 온 사람도 그때부터 셉니다. 전에 같은 닉네임을 부른 글이 안 읽은 알림으로 쌓이지 않습니다.
create function public.start_notices() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notice_state (user_id, seen_at) values (new.id, now());
  return new;
end $$;
create trigger start_notices after insert on public.profiles for each row execute function public.start_notices();

create function public.read_notice(notice text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'login required' using errcode = '42501';
  end if;
  if notice is null or notice !~ '^([cp][0-9]{1,19}|f[0-9a-f-]{36})$' then
    raise exception 'bad notice' using errcode = '22023';
  end if;
  -- 최근에 읽은 1000개까지만 적어 둡니다.
  insert into public.notice_state as s (user_id, read) values (auth.uid(), array[notice])
  on conflict (user_id) do update set read = (array_remove(s.read, notice))[greatest(1, cardinality(array_remove(s.read, notice)) - 998):] || notice;
end $$;

-- until: 화면에서 본 가장 새로운 알림의 때. 그사이 새로 온 알림은 안 읽은 채로 둡니다.
create function public.read_all_notices(until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'login required' using errcode = '42501';
  end if;
  insert into public.notice_state as s (user_id, seen_at) values (auth.uid(), least(until, now()))
  on conflict (user_id) do update set seen_at = greatest(s.seen_at, excluded.seen_at);
end $$;

/* ---------- 함수를 부를 수 있는 사람 ---------- */

revoke execute on function public.profile_card(uuid), public.save_profile(text, text, text, text, text, text, text[], boolean, boolean, boolean), public.lock_pair(uuid, uuid),
  public.drop_follows(), public.check_follow(), public.hide_reported(), public.recheck_reported(), public.start_notices(), public.my_followers(), public.read_notice(text), public.read_all_notices(timestamptz) from public, anon, authenticated;
grant execute on function public.profile_card(uuid) to anon, authenticated;
grant execute on function public.save_profile(text, text, text, text, text, text, text[], boolean, boolean, boolean), public.my_followers(),
  public.read_notice(text), public.read_all_notices(timestamptz) to authenticated;

commit;
notify pgrst, 'reload schema';
