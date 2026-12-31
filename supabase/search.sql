-- 최근 검색을 계정에 저장합니다. social.sql 다음에 SQL Editor에서 실행합니다.
-- agent.sql(중개사 가입과 매물)과 겹치는 이름이 없어 어느 것을 먼저 실행해도 됩니다. 여러 번 실행해도 저장된 검색은 그대로 남습니다.
-- 구글로 로그인한 본인만 읽고 쓰고 지울 수 있습니다. 계정을 지우면 같이 지워집니다.
begin;

-- q: 처음 적은 문장. data: 그때의 조건, 이어서 적은 말, 질문과 답, 매물 번호(map-homes/public/search.js의 snap)
create table if not exists public.search_sessions (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  q text not null check (char_length(q) between 1 and 500),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 64000),
  saved_at timestamptz not null default now(),
  primary key (user_id, q)
);
alter table public.search_sessions enable row level security;
revoke all on public.search_sessions from anon, authenticated;
grant select, insert (q, data), update (q, data), delete on public.search_sessions to authenticated;
drop policy if exists "내 검색 읽기" on public.search_sessions;
create policy "내 검색 읽기" on public.search_sessions for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));
drop policy if exists "내 검색 저장" on public.search_sessions;
create policy "내 검색 저장" on public.search_sessions for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()));
drop policy if exists "내 검색 고치기" on public.search_sessions;
create policy "내 검색 고치기" on public.search_sessions for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
drop policy if exists "내 검색 지우기" on public.search_sessions;
create policy "내 검색 지우기" on public.search_sessions for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));

create or replace function public.stamp_search() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.saved_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists stamp_search on public.search_sessions;
create trigger stamp_search before insert or update on public.search_sessions
  for each row execute function public.stamp_search();

-- 한 사람은 최근 8개까지
create or replace function public.trim_searches() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.search_sessions s where s.user_id = new.user_id and s.q in (
    select o.q from public.search_sessions o where o.user_id = new.user_id order by o.saved_at desc, o.q offset 8);
  return null;
end $$;
drop trigger if exists trim_searches on public.search_sessions;
create trigger trim_searches after insert on public.search_sessions
  for each row execute function public.trim_searches();
revoke execute on function public.stamp_search(), public.trim_searches() from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';
