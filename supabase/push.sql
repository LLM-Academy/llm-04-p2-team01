-- 휴대폰 새 매물 알림을 켠 휴대폰과 지켜보는 조건. SQL Editor에서 한 번 실행합니다. 여러 번 실행해도 됩니다.
-- 이름, 메일, 계정은 적지 않습니다. 화면에서는 읽고 쓸 수 없고 서버(map-homes/api)만 비밀키로 씁니다.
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

-- 매물 찜. who는 브라우저가 만든 무작위 번호라 누구인지 알 수 없습니다.
create table if not exists public.home_saves (
  who uuid not null,
  home int not null check (home > 0),
  at timestamptz not null default now(),
  primary key (who, home)
);
alter table public.home_saves enable row level security;
revoke all on public.home_saves from public, anon, authenticated;
grant select, insert, update, delete on public.home_saves to service_role;

-- 매물마다 찜한 사람 수와 그 방의 알림을 받는 휴대폰 수
create or replace function public.home_counts() returns table (home int, saves bigint, alerts bigint)
language sql stable set search_path = '' as $$
  select x.home, sum(x.s), sum(x.a) from (
    select h.home, 1 as s, 0 as a from public.home_saves h
    union all
    select (f ->> 'id')::int, 0, 1 from public.push_alerts p, jsonb_array_elements(p.favs) f
  ) x group by x.home
$$;
revoke execute on function public.home_counts() from public, anon, authenticated;
grant execute on function public.home_counts() to service_role;
