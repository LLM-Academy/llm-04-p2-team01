-- 새 메시지가 저장되면 사이트(map-homes/api/message.js)에 알리기. message-push.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 됩니다.
-- 이것을 실행했으면 Supabase의 Database Webhooks에는 따로 만들지 않습니다. 둘 다 있으면 요청이 두 번 나갑니다.
-- 실행하기 전에 아래 '여기에_비밀값'을 Vercel의 CRON_SECRET 값으로 바꿉니다. 바꾼 파일은 저장소에 올리지 않습니다.
-- CRON_SECRET을 바꾸면 다시 배포한 뒤 이 파일도 새 값으로 다시 실행합니다.
begin;

create extension if not exists pg_net;

-- 메시지 번호만 보냅니다. 받는 휴대폰과 이름은 사이트가 message_phones로 다시 묻습니다.
create or replace function public.message_push_send(message bigint) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://gwangju-homes.vercel.app/api/message',
    body := jsonb_build_object('type', 'INSERT', 'table', 'direct_messages', 'record', jsonb_build_object('id', message)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || trim('여기에_비밀값')),
    timeout_milliseconds := 5000
  );
$$;

-- 알림이 안 되더라도 메시지는 저장되게 합니다.
create or replace function public.message_push() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.message_push_send(new.id);
  return new;
exception when others then
  return new;
end $$;

-- 화면에서는 부를 수 없습니다.
revoke all on function public.message_push_send(bigint), public.message_push() from public, anon, authenticated;

create or replace trigger message_push after insert on public.direct_messages
for each row execute function public.message_push();

-- 비밀값을 바꾸지 않고 실행하면 여기서 멈추고, 전에 해 둔 것은 그대로 남습니다.
do $$
begin
  if (select prosrc from pg_proc where oid = 'public.message_push_send(bigint)'::regprocedure) like '%여기에' || '\_' || '비밀값%' then
    raise exception 'CRON_SECRET 값을 넣고 다시 실행해 주세요';
  end if;
end $$;

commit;
