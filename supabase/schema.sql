-- 커뮤니티 표와 권한. 새 Supabase 프로젝트의 SQL Editor에서 한 번 실행합니다.
begin;

create table public.dongs (
  gu text not null,
  dong text not null,
  primary key (gu, dong)
);
insert into public.dongs (gu, dong) values
  ('동구', '계림1동'), ('동구', '계림2동'), ('동구', '동명동'), ('동구', '산수1동'), ('동구', '산수2동'), ('동구', '서남동'), ('동구', '지산1동'), ('동구', '지산2동'),
  ('동구', '지원1동'), ('동구', '지원2동'), ('동구', '충장동'), ('동구', '학동'), ('동구', '학운동'), ('서구', '광천동'), ('서구', '금호1동'), ('서구', '금호2동'),
  ('서구', '농성1동'), ('서구', '농성2동'), ('서구', '동천동'), ('서구', '상무1동'), ('서구', '상무2동'), ('서구', '서창동'), ('서구', '양3동'), ('서구', '양동'),
  ('서구', '유덕동'), ('서구', '치평동'), ('서구', '풍암동'), ('서구', '화정1동'), ('서구', '화정2동'), ('서구', '화정3동'), ('서구', '화정4동'), ('남구', '대촌동'),
  ('남구', '방림1동'), ('남구', '방림2동'), ('남구', '백운1동'), ('남구', '백운2동'), ('남구', '봉선1동'), ('남구', '봉선2동'), ('남구', '사직동'), ('남구', '송암동'),
  ('남구', '양림동'), ('남구', '월산4동'), ('남구', '월산5동'), ('남구', '월산동'), ('남구', '주월1동'), ('남구', '주월2동'), ('남구', '진월동'), ('남구', '효덕동'),
  ('북구', '건국동'), ('북구', '동림동'), ('북구', '두암1동'), ('북구', '두암2동'), ('북구', '두암3동'), ('북구', '매곡동'), ('북구', '문화동'), ('북구', '문흥1동'),
  ('북구', '문흥2동'), ('북구', '삼각동'), ('북구', '석곡동'), ('북구', '신안동'), ('북구', '신용동'), ('북구', '양산동'), ('북구', '오치1동'), ('북구', '오치2동'),
  ('북구', '용봉동'), ('북구', '우산동'), ('북구', '운암1동'), ('북구', '운암2동'), ('북구', '운암3동'), ('북구', '일곡동'), ('북구', '임동'), ('북구', '중앙동'),
  ('북구', '중흥1동'), ('북구', '중흥동'), ('북구', '풍향동'), ('광산구', '도산동'), ('광산구', '동곡동'), ('광산구', '본량동'), ('광산구', '비아동'), ('광산구', '삼도동'),
  ('광산구', '송정1동'), ('광산구', '송정2동'), ('광산구', '수완동'), ('광산구', '신가동'), ('광산구', '신창동'), ('광산구', '신흥동'), ('광산구', '어룡동'), ('광산구', '우산동'),
  ('광산구', '운남동'), ('광산구', '월곡1동'), ('광산구', '월곡2동'), ('광산구', '임곡동'), ('광산구', '첨단1동'), ('광산구', '첨단2동'), ('광산구', '평동'), ('광산구', '하남동');

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  -- 앞뒤 빈칸, 줄바꿈, 보이지 않는 글자는 막습니다. 다른 사람과 똑같아 보이는 닉네임을 줄입니다.
  name text not null check (
    char_length(name) <= 20 and name ~ '^\S(.*\S)?$'
    and name !~ '[[:cntrl:]\u00ad\u034f\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0]'
  ),
  created_at timestamptz not null default now()
);
create unique index profiles_name_key on public.profiles (lower(name));

-- sample: 화면 확인용 예시 글에만 들어갑니다. 이용자는 이 칸을 쓸 수 없습니다.
create table public.posts (
  id bigint generated always as identity primary key,
  author_id uuid default auth.uid() references public.profiles on delete cascade,
  sample jsonb,
  cat text not null check (cat in ('home', 'life', 'free')),
  kind text check (kind in ('review', 'ask')),
  body text not null default '' check (char_length(body) <= 1000),
  photo text check (photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  gu text,
  dong text,
  home_type text check (home_type in ('one', 'two', 'dorm', 'share', 'etc')),
  rent int check (rent between 0 and 9999),
  deposit int check (deposit between 0 and 99999),
  found_by text check (found_by in ('friend', 'agent', 'app', 'school', 'etc')),
  lived_year int check (lived_year between 2000 and 2100),
  good text check (char_length(good) <= 300),
  bad text check (char_length(bad) <= 300),
  like_count int not null default 0,
  repost_count int not null default 0,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  foreign key (gu, dong) references public.dongs,
  check ((author_id is null) = (sample is not null)),
  check ((cat = 'home') = (kind is not null)),
  constraint posts_content check (
    sample is not null
    or (kind is not distinct from 'review' and gu is not null and dong is not null and home_type is not null
        and coalesce(good, '') || coalesce(bad, '') ~ '[^[:space:]]')
    or (kind is distinct from 'review' and (body ~ '[^[:space:]]' or photo is not null)
        and num_nonnulls(gu, dong, home_type, rent, deposit, found_by, lived_year, good, bad) = 0)
  )
);
create index posts_created_at on public.posts (created_at desc);
create index posts_author_id on public.posts (author_id);
create index posts_dong on public.posts (gu, dong) where kind = 'review';

create table public.comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts on delete cascade,
  author_id uuid default auth.uid() references public.profiles on delete cascade,
  sample jsonb,
  body text not null check (char_length(body) <= 500 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  check ((author_id is null) = (sample is not null))
);
create index comments_post_id on public.comments (post_id);
create index comments_author_id on public.comments (author_id);

-- 좋아요, 저장, 재게시, 숨기기
create table public.post_marks (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  post_id bigint not null references public.posts on delete cascade,
  kind text not null check (kind in ('like', 'save', 'repost', 'hide')),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id, kind)
);
create index post_marks_post_id on public.post_marks (post_id);

create table public.reports (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  reason text not null check (reason in ('abuse', 'ad', 'privacy', 'scam', 'etc')),
  created_at timestamptz not null default now(),
  unique (post_id, reporter_id)
);
create index reports_reporter_id on public.reports (reporter_id);

-- 누가 눌렀는지는 숨기고 개수만 글에 적습니다.
create function public.count_marks() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m public.post_marks := coalesce(new, old);
  n int := case when tg_op = 'INSERT' then 1 else -1 end;
begin
  if m.kind = 'like' then
    update public.posts set like_count = like_count + n where id = m.post_id;
  elsif m.kind = 'repost' then
    update public.posts set repost_count = repost_count + n where id = m.post_id;
  end if;
  return null;
end $$;
create trigger count_marks after insert or delete on public.post_marks
  for each row execute function public.count_marks();

create function public.stamp_edit() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.edited_at := now();
  return new;
end $$;
create trigger stamp_edit before update of cat, kind, body, photo, gu, dong, home_type, rent, deposit, found_by, lived_year, good, bad
  on public.posts for each row execute function public.stamp_edit();

revoke execute on function public.count_marks(), public.stamp_edit() from public, anon, authenticated;

-- 권한: 먼저 모두 막고 필요한 것만 엽니다.
alter table public.dongs enable row level security;
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_marks enable row level security;
alter table public.reports enable row level security;

revoke all on public.dongs, public.profiles, public.posts, public.comments, public.post_marks, public.reports from anon, authenticated;

grant select on public.dongs, public.profiles, public.posts, public.comments to anon, authenticated;
grant insert (name), update (name) on public.profiles to authenticated;
grant insert (cat, kind, body, photo, gu, dong, home_type, rent, deposit, found_by, lived_year, good, bad),
      update (cat, kind, body, photo, gu, dong, home_type, rent, deposit, found_by, lived_year, good, bad),
      delete on public.posts to authenticated;
grant insert (post_id, body), delete on public.comments to authenticated;
grant select, insert (post_id, kind), delete on public.post_marks to authenticated;
grant insert (post_id, reason) on public.reports to authenticated;

create policy "누구나 읽기" on public.dongs for select to anon, authenticated using (true);
create policy "누구나 읽기" on public.profiles for select to anon, authenticated using (true);
create policy "내 프로필 만들기" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "내 프로필 고치기" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "누구나 읽기" on public.posts for select to anon, authenticated using (true);
create policy "내 글 쓰기" on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()) and (photo is null or split_part(photo, '/', 1) = (select auth.uid())::text));
create policy "내 글 고치기" on public.posts for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) and (photo is null or split_part(photo, '/', 1) = (select auth.uid())::text));
create policy "내 글 지우기" on public.posts for delete to authenticated using (author_id = (select auth.uid()));

create policy "누구나 읽기" on public.comments for select to anon, authenticated using (true);
create policy "내 댓글 쓰기" on public.comments for insert to authenticated with check (author_id = (select auth.uid()));
create policy "내 댓글 지우기" on public.comments for delete to authenticated using (author_id = (select auth.uid()));

create policy "내 표시 읽기" on public.post_marks for select to authenticated using (user_id = (select auth.uid()));
create policy "내 표시 하기" on public.post_marks for insert to authenticated with check (user_id = (select auth.uid()));
create policy "내 표시 지우기" on public.post_marks for delete to authenticated using (user_id = (select auth.uid()));

-- 신고 내용은 이용자가 읽을 수 없고, Supabase 관리 화면에서만 봅니다.
create policy "신고하기" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));

-- 사진: 주소를 아는 사람은 볼 수 있고, 올리기와 지우기는 자기 폴더에서만 됩니다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg']);
create policy "내 폴더에 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "내 사진 찾기" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "내 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
