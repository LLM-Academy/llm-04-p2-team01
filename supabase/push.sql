-- 찜한 매물과 매물 알림, 휴대폰 알림. social.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 저장된 것은 그대로 남습니다.
-- push_alerts: 알림을 켠 휴대폰과 지켜보는 조건. 이름, 메일은 적지 않고, 계정은 메시지 알림을 켰을 때만 적습니다(message-push.sql). 화면에서는 읽고 쓸 수 없고 서버(map-homes/api)만 비밀키로 씁니다.
create table if not exists public.push_alerts (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) = 87),
  auth text not null check (length(auth) = 22),
  lang text not null default 'ko' check (lang in ('ko', 'en', 'vi')),
  sex text check (sex in ('f', 'm', 'x')),
  list jsonb not null check (jsonb_typeof(list) = 'array'),
  known int[] not null default '{}',
  updated_at timestamptz not null default now()
);
-- 찜한 매물과 마지막으로 알린 금액
alter table public.push_alerts add column if not exists favs jsonb not null default '[]' check (jsonb_typeof(favs) = 'array');
alter table public.push_alerts enable row level security;
revoke all on public.push_alerts from public, anon, authenticated;
grant select, insert, update, delete on public.push_alerts to service_role;

-- 로그인하지 않은 사람의 매물 찜. who는 브라우저가 만든 무작위 번호라 누구인지 알 수 없습니다.
create table if not exists public.home_saves (
  who uuid not null,
  home int not null check (home > 0),
  at timestamptz not null default now(),
  primary key (who, home)
);
alter table public.home_saves enable row level security;
revoke all on public.home_saves from public, anon, authenticated;
grant select, insert, update, delete on public.home_saves to service_role;

-- 로그인한 사람의 찜과 매물 알림(map-homes/public/my-homes.js). 구글로 로그인한 본인만 읽고 쓰고 지울 수 있고, 계정을 지우면 같이 지워집니다.
-- kind: fav 찜한 매물(key는 매물 번호), watch 지켜보는 조건, news 알린 새 매물(key는 매물 번호), known 이미 확인한 매물 번호들
create table if not exists public.my_homes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('fav', 'watch', 'news', 'known')),
  key text not null check (char_length(key) between 1 and 800),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 60000),
  primary key (user_id, kind, key),
  check (kind not in ('fav', 'news') or key ~ '^[1-9][0-9]{0,8}$')
);
alter table public.my_homes enable row level security;
revoke all on public.my_homes from public, anon, authenticated;
grant select, insert (kind, key, data), update (kind, key, data), delete on public.my_homes to authenticated;
grant select on public.my_homes to service_role;
drop policy if exists "내 매물 읽기" on public.my_homes;
create policy "내 매물 읽기" on public.my_homes for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));
drop policy if exists "내 매물 저장" on public.my_homes;
create policy "내 매물 저장" on public.my_homes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()));
drop policy if exists "내 매물 고치기" on public.my_homes;
create policy "내 매물 고치기" on public.my_homes for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
drop policy if exists "내 매물 지우기" on public.my_homes;
create policy "내 매물 지우기" on public.my_homes for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));

-- 한 사람이 끝없이 쌓지 못하게 막습니다. 화면은 많아야 백 줄쯤 씁니다.
create or replace function public.cap_homes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.my_homes h where h.user_id = new.user_id) > 300 then
    raise exception 'too many' using errcode = '23514';
  end if;
  return null;
end $$;
drop trigger if exists cap_homes on public.my_homes;
create trigger cap_homes after insert on public.my_homes for each row execute function public.cap_homes();
revoke execute on function public.cap_homes() from public, anon, authenticated;

-- 매물마다 찜한 사람 수와 그 방의 알림을 받는 휴대폰 수
create or replace function public.home_counts() returns table (home int, saves bigint, alerts bigint)
language sql stable set search_path = '' as $$
  select x.home, sum(x.s), sum(x.a) from (
    select h.home, 1 as s, 0 as a from public.home_saves h
    union all
    select m.key::int, 1, 0 from public.my_homes m where m.kind = 'fav' and m.data ->> 'gone' is distinct from 'true'
    union all
    select (f ->> 'id')::int, 0, 1 from public.push_alerts p, jsonb_array_elements(p.favs) f
  ) x group by x.home
$$;
revoke execute on function public.home_counts() from public, anon, authenticated;
grant execute on function public.home_counts() to service_role;
notify pgrst, 'reload schema';
