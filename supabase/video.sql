-- 글에 동영상 올리기. leave.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 됩니다.
-- leave.sql을 나중에 다시 실행했으면 이 파일도 다시 실행합니다(leave_files가 예전 내용으로 돌아갑니다).
-- 동영상의 첫 장면은 사진(photo)으로 함께 저장하므로, 동영상이 있는 글에는 늘 photo도 있습니다.
begin;

alter table public.posts add column if not exists video text;
alter table public.posts drop constraint if exists posts_video;
alter table public.posts add constraint posts_video check (video is null or (photo is not null and video ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|mov|webm)$'));
-- 같은 동영상을 두 글에 붙이지 않습니다. 연결이 끊겨 브라우저가 같은 요청을 다시 보내도 글이 두 개가 되지 않습니다.
create unique index if not exists posts_video_key on public.posts (video) where video is not null;
grant insert (video), update (video) on public.posts to authenticated;

-- Google로 로그인한 사람만, 자기가 올린 동영상만 붙일 수 있습니다.
drop policy if exists "동영상은 로그인한 사람이 자기 것만 붙이기" on public.posts;
create policy "동영상은 로그인한 사람이 자기 것만 붙이기" on public.posts as restrictive for insert to authenticated
  with check (video is null or ((select public.is_member()) and split_part(video, '/', 1) = (select auth.uid())::text));
drop policy if exists "동영상은 로그인한 사람이 자기 것만 바꾸기" on public.posts;
create policy "동영상은 로그인한 사람이 자기 것만 바꾸기" on public.posts as restrictive for update to authenticated
  with check (video is null or ((select public.is_member()) and split_part(video, '/', 1) = (select auth.uid())::text));

-- 동영상만 바꿔도 '수정됨'을 적고, 표가 들어온 투표는 고칠 수 없게 합니다.
drop trigger if exists stamp_edit_video on public.posts;
create trigger stamp_edit_video before update of video on public.posts for each row
  when (old.video is distinct from new.video) execute function public.stamp_edit();
drop trigger if exists lock_poll_video on public.posts;
create trigger lock_poll_video before update of video on public.posts for each row
  when (old.poll is not null and old.video is distinct from new.video) execute function public.lock_poll();

-- 운영자가 되살린 글의 동영상만 바꿔도 다시 신고받을 수 있게 합니다(profile.sql).
drop trigger if exists recheck_reported_video on public.posts;
create trigger recheck_reported_video before update of video on public.posts for each row
  when (old.report_state = 'kept' and old.video is distinct from new.video) execute function public.recheck_reported();

/* ---------- 저장 공간 ---------- */

-- 한 개에 30MB까지. 주소를 아는 사람은 볼 수 있고, 올리기와 지우기는 자기 폴더에서만 됩니다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 31457280, array['video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 올려도 된다고 내준 파일 이름. 여러 개를 한꺼번에 올려 한도를 넘지 못하게, 이름을 먼저 받은 파일만 올릴 수 있습니다.
create table if not exists public.video_tickets (
  name text primary key,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  dropped boolean not null default false -- 올리기를 취소했거나 실패함
);
create index if not exists video_tickets_user_id on public.video_tickets (user_id);
alter table public.video_tickets enable row level security;
revoke all on public.video_tickets from anon, authenticated;

-- 올릴 파일 이름을 내줍니다. 올릴 수 없으면 이유를 줍니다. login: 로그인 필요, daily: 오늘 한도를 다 씀, full: 저장 공간이 참
-- 하루에 5개까지 저장하고, 취소나 실패까지 합쳐 10번까지 시도할 수 있습니다.
-- 무료 저장 공간 1GB를 사진과 함께 쓰므로 동영상은 700MB까지만 받습니다. 한 시간 안에 이름만 받고 아직 올리지 않은 것도 30MB씩 셉니다.
create or replace function public.video_ticket(kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  today constant timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  file text;
begin
  if not public.is_member() then
    return 'login';
  end if;
  if kind is null or kind not in ('mp4', 'mov', 'webm') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('video_ticket'));
  delete from public.video_tickets where created_at < now() - interval '2 days';
  if (select count(*) from storage.objects o where o.bucket_id = 'videos' and (storage.foldername(o.name))[1] = me::text and o.created_at >= today) >= 5
    or (select count(*) from public.video_tickets t where t.user_id = me and t.created_at >= today) >= 10 then
    return 'daily';
  end if;
  if (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o where o.bucket_id = 'videos')
    + 31457280 * (select count(*) from public.video_tickets t where not t.dropped and t.created_at > now() - interval '1 hour'
        and not exists (select from storage.objects o where o.bucket_id = 'videos' and o.name = t.name)) >= 734003200 then
    return 'full';
  end if;
  file := me || '/' || gen_random_uuid() || '.' || kind;
  insert into public.video_tickets (name, user_id) values (file, me);
  return file;
end $$;

-- 한 시간 안에 내가 받은 이름인지
create or replace function public.has_video_ticket(file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member() and exists (select from public.video_tickets t where t.name = file and t.user_id = (select auth.uid()) and not t.dropped and t.created_at > now() - interval '1 hour')
$$;

-- 취소하거나 실패한 이름이 저장 공간을 맡아 두지 않게 합니다. 하루 10번에는 그대로 셉니다.
create or replace function public.drop_video_ticket(file text) returns void
language sql volatile security definer set search_path = '' as $$
  update public.video_tickets t set dropped = true where t.name = file and t.user_id = (select auth.uid())
$$;

-- 올렸지만 글에 붙지 않은 채 한 시간이 지난 내 동영상. 화면이 다음 동영상을 올리기 전에 지웁니다.
create or replace function public.loose_videos() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'videos' and (storage.foldername(o.name))[1] = (select auth.uid())::text and o.created_at < now() - interval '1 hour'
    and not exists (select from public.posts p where p.video = o.name)
  limit 100
$$;
revoke execute on function public.video_ticket(text), public.has_video_ticket(text), public.drop_video_ticket(text), public.loose_videos() from public, anon;
grant execute on function public.video_ticket(text), public.has_video_ticket(text), public.drop_video_ticket(text), public.loose_videos() to authenticated;

drop policy if exists "내 폴더에 동영상 올리기" on storage.objects;
create policy "내 폴더에 동영상 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_video_ticket(name));
drop policy if exists "내 동영상 찾기" on storage.objects;
create policy "내 동영상 찾기" on storage.objects for select to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "내 동영상 지우기" on storage.objects;
create policy "내 동영상 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

/* ---------- 회원탈퇴 ---------- */

-- 탈퇴하기 전에 지울 내 파일(leave.sql). 남는 글에 붙은 사진과 동영상은 뺍니다.
create or replace function public.leave_files() returns table (bucket text, file text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
  where o.bucket_id in ('photos', 'videos', 'agent-docs') and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and not (o.bucket_id in ('photos', 'videos') and exists (
      select from public.posts p where p.author_id = (select auth.uid()) and (o.name in (p.photo, p.video) or o.name = any (p.poll_photos))))
$$;
revoke execute on function public.leave_files() from public, anon;
grant execute on function public.leave_files() to authenticated;

commit;
notify pgrst, 'reload schema';
