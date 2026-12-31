-- 회원탈퇴. agent.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 됩니다.
-- 탈퇴하면 계정과 프로필, 메시지, 팔로우, 최근 검색, 동의 기록, 중개사 정보와 매물이 지워집니다.
-- 커뮤니티 글과 댓글, 글에 붙인 사진은 남습니다. 쓴 사람과의 연결은 끊고 이름은 '탈퇴한 사용자'로 바꿉니다.
begin;

/* ---------- 글과 댓글 남기기 ---------- */

-- 프로필이 지워지기 바로 전에 그 사람의 글과 댓글에서 쓴 사람을 비웁니다. 관리 화면에서 계정을 지워도 똑같이 됩니다.
-- 쓴 사람이 없는 글은 sample 칸이 있어야 해서(schema.sql) 이름을 거기에 적습니다. left가 있으면 예시 글이 아니라 탈퇴한 사람의 글입니다.
create or replace function public.keep_posts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set author_id = null,
    sample = jsonb_strip_nulls(jsonb_build_object('name', '탈퇴한 사용자', 'left', true, 'area', gu || ' ' || dong))
    where author_id = old.id;
  update public.comments set author_id = null, sample = '{"name": "탈퇴한 사용자", "left": true}' where author_id = old.id;
  return old;
end $$;
drop trigger if exists keep_posts on public.profiles;
create trigger keep_posts before delete on public.profiles for each row execute function public.keep_posts();

-- 신고 3번이면 숨기기(profile.sql)를 탈퇴한 사람의 글과 댓글에도 씁니다. 예시 글은 전처럼 숨기지 않습니다.
create or replace function public.hide_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  enough constant int := 3;
begin
  if not new.member then
    return null;
  end if;
  if tg_table_name = 'reports' then
    perform from public.posts where id = new.post_id for no key update;
    update public.posts p set report_state = 'hidden' where p.id = new.post_id and p.report_state is null and (p.author_id is not null or p.sample ? 'left')
      and (select count(*) from public.reports r where r.post_id = p.id and r.member and r.reporter_id is distinct from p.author_id) >= enough;
  else
    perform from public.comments where id = new.comment_id for no key update;
    update public.comments c set report_state = 'hidden' where c.id = new.comment_id and c.report_state is null and (c.author_id is not null or c.sample ? 'left')
      and (select count(*) from public.comment_reports r where r.comment_id = c.id and r.member and r.reporter_id is distinct from c.author_id) >= enough;
  end if;
  return null;
end $$;

/* ---------- 탈퇴하기 ---------- */

-- 중개사 정보를 먼저 지웁니다. 올린 매물도 함께 지워지고, 그다음 가입 서류를 지울 수 있게 됩니다.
grant delete on public.agents to authenticated;
drop policy if exists "내 중개사무소 지우기" on public.agents;
create policy "내 중개사무소 지우기" on public.agents for delete to authenticated using (id = (select auth.uid()));

-- 탈퇴하기 전에 지울 내 파일. 남는 글에 붙은 사진은 뺍니다.
create or replace function public.leave_files() returns table (bucket text, file text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
  where o.bucket_id in ('photos', 'agent-docs') and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and not (o.bucket_id = 'photos' and exists (
      select from public.posts p where p.author_id = (select auth.uid()) and (p.photo = o.name or o.name = any (p.poll_photos))))
$$;

-- 자기 계정만 지웁니다. 파일은 여기서 지울 수 없어서 화면(map-homes/fit/fit.js의 leave)이 먼저 지웁니다. 지울 파일이 남아 있으면 멈춥니다.
create or replace function public.leave_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
begin
  if who is null then
    raise exception 'login' using errcode = '42501';
  end if;
  if exists (select from public.leave_files()) then
    raise exception 'files left' using errcode = '23514';
  end if;
  -- 예전 Supabase는 파일 주인이 남아 있으면 계정을 지우지 못합니다. 그럴 때만 남는 사진의 주인을 비웁니다.
  if exists (select from pg_catalog.pg_constraint where conrelid = 'storage.objects'::regclass and confrelid = 'auth.users'::regclass) then
    update storage.objects set owner = null where owner = who;
  end if;
  delete from auth.users where id = who;
end $$;

revoke execute on function public.keep_posts(), public.hide_reported(), public.leave_files(), public.leave_account() from public, anon, authenticated;
grant execute on function public.leave_files(), public.leave_account() to authenticated;

commit;
notify pgrst, 'reload schema';
