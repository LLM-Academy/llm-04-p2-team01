-- 로그인하지 않은 사람(익명 계정)의 AI 사용을 줄입니다. ai.sql 다음에 SQL Editor에서 한 번 실행합니다.
-- Authentication에서 Allow anonymous sign-ins를 켜기 전에 실행합니다. 여러 번 실행해도 됩니다.
-- 익명 계정은 새로 만들면 횟수가 다시 생기므로 AI 답변은 막고, 글 번역은 하루 20번까지만 합니다.
create or replace function public.use_ai(what text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  guest constant boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  daily_limit constant int := case what when 'ask' then 20 when 'translate' then case when guest then 20 else 100 end end; -- 한 사람의 하루 질문 수, 번역 수
  me constant uuid := auth.uid();
  today constant date := (now() at time zone 'Asia/Seoul')::date;
begin
  if daily_limit is null then
    raise exception 'unknown kind';
  end if;
  if guest and what = 'ask' then
    raise exception 'login required' using errcode = '42501';
  end if;
  delete from public.ai_usage where user_id = me and day < today;
  insert into public.ai_usage as u (user_id, day, kind, used) values (me, today, what, 1)
  on conflict (user_id, day, kind) do update set used = u.used + 1 where u.used < daily_limit;
  return found;
end $$;
revoke execute on function public.use_ai(text) from public, anon;
grant execute on function public.use_ai(text) to authenticated;
