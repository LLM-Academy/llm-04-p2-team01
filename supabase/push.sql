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
alter table public.push_alerts enable row level security;
revoke all on public.push_alerts from public, anon, authenticated;
grant select, insert, update, delete on public.push_alerts to service_role;
