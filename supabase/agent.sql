-- 공인중개사가 매물을 올리는 기능과 개인정보 동의 기록, 회원탈퇴. social.sql 다음에 SQL Editor에서 한 번 실행합니다.
-- 새 화면보다 먼저 실행합니다. 실행하기 전에도 사이트는 예시 매물만으로 그대로 돌아갑니다.
--
-- 중개사 승인: 가입 신청이 들어오면 Supabase 관리 화면의 Table Editor > agents에서 내용을 확인하고 approved를 true로 바꿉니다.
-- 가입 서류: Storage > agent-docs에서 agents의 biz_doc(사업자등록증)과 reg_doc(중개사무소 등록증)에 적힌 파일을 엽니다. 본인과 운영자만 볼 수 있습니다.
-- 매물 숨기기: Table Editor > listings에서 held를 true로 바꾸면 사이트에서 빠집니다. 중개사는 이 칸을 고칠 수 없습니다.
begin;

/* ---------- 개인정보 수집·이용 동의 ---------- */

-- 누가 언제 어느 판(ver)의 동의문에 동의했는지 남깁니다. user: 구글 로그인, agent: 중개사 가입. 고치거나 지울 수 없고, 계정을 지우면 함께 지워집니다.
create table public.consents (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('user', 'agent')),
  ver text not null check (ver ~ '^[0-9.]{1,12}$'),
  agreed_at timestamptz not null default now(),
  primary key (user_id, kind, ver)
);
alter table public.consents enable row level security;
revoke all on public.consents from anon, authenticated;
grant select, insert (kind, ver) on public.consents to authenticated;
create policy "내 동의 읽기" on public.consents for select to authenticated using (user_id = (select auth.uid()));
create policy "동의 남기기" on public.consents for insert to authenticated with check (user_id = (select auth.uid()) and (select public.is_member()));

/* ---------- 중개사 가입 ---------- */

-- 사업자등록번호 10자리의 마지막 숫자가 앞 숫자들과 맞는지 봅니다. 진짜 있는 번호인지는 운영자가 확인합니다.
create function public.biz_ok(no text) returns boolean
language sql immutable set search_path = '' as $$
  select no ~ '^[0-9]{10}$' and (10 - (
    (select sum(substr(no, i, 1)::int * substr('137137135', i, 1)::int) from generate_series(1, 9) i)
    + substr(no, 9, 1)::int * 5 / 10) % 10) % 10 = right(no, 1)::int
$$;

-- 사업자등록증과 중개사무소 등록증을 두는 비공개 저장소. 커뮤니티 사진(photos)과 달리 주소를 알아도 열 수 없습니다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agent-docs', 'agent-docs', false, 5242880, array['image/jpeg', 'application/pdf']);

create table public.agents (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  office text not null check (char_length(office) between 2 and 40 and office !~ '[[:cntrl:]]'),
  boss text not null check (char_length(boss) between 2 and 40 and boss !~ '[[:cntrl:]]'),
  reg_no text not null check (reg_no ~ '^[0-9가-힣-]{5,30}$'),
  biz_no text not null check (public.biz_ok(biz_no)), -- 사업자등록번호. 숫자만. 화면에 공개하지 않음
  biz_doc text not null check (biz_doc ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|pdf)$' and split_part(biz_doc, '/', 1) = id::text), -- 사업자등록증 파일
  reg_doc text not null check (reg_doc ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|pdf)$' and split_part(reg_doc, '/', 1) = id::text and reg_doc <> biz_doc), -- 중개사무소 등록증 파일
  addr text not null check (char_length(addr) between 5 and 100 and addr !~ '[[:cntrl:]]'),
  tel text not null check (tel ~ '^0[0-9]{1,3}-?[0-9]{3,4}-?[0-9]{4}$'),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index agents_reg_no on public.agents (reg_no) where approved; -- 승인된 중개사무소의 등록번호는 겹치지 않음
alter table public.agents enable row level security;
revoke all on public.agents from anon, authenticated;
grant select, insert (office, boss, reg_no, biz_no, biz_doc, reg_doc, addr, tel), update (office, boss, reg_no, biz_no, biz_doc, reg_doc, addr, tel) on public.agents to authenticated;
create policy "내 중개사무소 읽기" on public.agents for select to authenticated using (id = (select auth.uid()));
create policy "중개사 신청하기" on public.agents for insert to authenticated
  with check (id = (select auth.uid()) and (select public.is_member()) and coalesce((select auth.jwt()) -> 'app_metadata' -> 'providers' ? 'google', false)
    and exists (select from public.consents c where c.user_id = (select auth.uid()) and c.kind = 'agent'));
create policy "내 중개사무소 고치기" on public.agents for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- 탈퇴할 때 중개사 정보를 먼저 지웁니다. 올린 매물도 함께 지워지고, 그다음 가입 서류를 지울 수 있게 됩니다.
grant delete on public.agents to authenticated;
create policy "내 중개사무소 지우기" on public.agents for delete to authenticated using (id = (select auth.uid()));

create policy "내 가입 서류 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'agent-docs' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()));
create policy "내 가입 서류 보기" on storage.objects for select to authenticated
  using (bucket_id = 'agent-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- 가입에 쓰고 있는 파일은 지울 수 없습니다. 새 파일로 바꾼 뒤에는 예전 파일을 지울 수 있습니다.
create policy "안 쓰는 가입 서류 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'agent-docs' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select from public.agents a where a.id = (select auth.uid()) and name in (a.biz_doc, a.reg_doc)));

-- 서류 두 가지를 실제로 올렸는지 보고, 승인받은 뒤 전화번호가 아닌 것을 바꾸면 다시 확인받게 합니다.
create function public.recheck_agent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if (tg_op = 'INSERT' or (new.biz_doc, new.reg_doc) is distinct from (old.biz_doc, old.reg_doc))
    and (select count(*) from storage.objects o where o.bucket_id = 'agent-docs' and o.name in (new.biz_doc, new.reg_doc)) < 2 then
    raise exception 'no doc' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.office, new.boss, new.reg_no, new.biz_no, new.biz_doc, new.reg_doc, new.addr) is distinct from (old.office, old.boss, old.reg_no, old.biz_no, old.biz_doc, old.reg_doc, old.addr) then
    new.approved := false;
  end if;
  return new;
end $$;
create trigger recheck_agent before insert or update on public.agents for each row execute function public.recheck_agent();

/* ---------- 매물 ---------- */

-- 칸 이름과 값은 예시 매물(map-homes/public/data/homes.js)과 같습니다. 돈은 만원입니다.
create table public.listings (
  id bigint generated always as identity primary key,
  agent_id uuid not null default auth.uid() references public.agents on delete cascade,
  status text not null default 'open' check (status in ('open', 'done')), -- done: 거래가 끝나 내린 매물
  held boolean not null default false,
  y double precision not null check (y between 34.9 and 35.4),
  x double precision not null check (x between 126.6 and 127.1),
  code text not null check (code ~ '^[0-9]{10}$'),
  town text not null check (town ~ '^(동구|서구|남구|북구|광산구) [가-힣0-9]{1,15}$'),
  addr text not null check (char_length(addr) between 3 and 100 and addr !~ '[[:cntrl:]]'), -- 화면에 나오는 소재지
  bldg text check (bldg ~ '^[0-9A-Za-z가-힣]{1,8}동$'), -- 빌라, 오피스텔, 아파트의 건물 동(예: 101동)
  approx boolean not null default false, -- 지번을 숨김. 지도 위치도 조금 옮긴 자리
  kind text not null check (kind in ('house', 'villa', 'officetel', 'apt')),
  rent int not null check (rent between 1 and 1000),
  dep int not null check (dep between 0 and 100000),
  fee numeric(4, 1) not null check (fee between 0 and 200),
  fee_note text check (char_length(fee_note) <= 200),
  bills text[] not null check (bills <@ array['water', 'elec', 'gas', 'net']),
  area numeric(5, 1) not null check (area between 5 and 500),
  rooms int not null check (rooms between 1 and 6),
  bath int not null check (bath between 1 and 5),
  floor int not null check (floor between 0 and 60), -- 0은 반지하
  top int not null check (top between 1 and 60 and top >= floor),
  built date not null check (built >= '1950-01-01'), -- 사용승인일
  cars int not null check (cars between 0 and 9999), -- 건물 전체 주차대수
  move date, -- 비우면 바로 입주
  face text not null check (face in ('S', 'SE', 'SW', 'E', 'W', 'NE', 'NW', 'N')),
  face_by text not null check (face_by in ('living', 'main')), -- 방향을 잰 곳: 거실, 안방
  stay int not null check (stay between 1 and 24),
  heat text not null check (heat in ('gas', 'central', 'elec')),
  illegal boolean not null default false, -- 건축물대장의 위반건축물
  has text[] not null check (
    has <@ array['foreign', 'report', 'two', 'women', 'nego', 'bed', 'desk', 'closet', 'washer', 'fridge', 'aircon', 'induction', 'microwave', 'elev', 'parking', 'cctv', 'lock', 'pet', 'loft', 'kitchen']
    and has @> array['foreign', 'report']), -- 외국인이 계약하고 체류지를 신고할 수 있는 집만 올립니다.
  photos text[] not null check (cardinality(photos) between 1 and 10 and array_position(photos, null) is null
    and array_to_string(photos, ',') ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg(,[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg)*$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_approx check (not approx or (kind = 'house' and addr = town)), -- 지번은 단독·다가구만 숨길 수 있습니다.
  constraint listings_fee_note check (fee < 10 or coalesce(fee_note, '') ~ '[^[:space:]]') -- 관리비가 10만원 이상이면 내역을 적습니다.
);
create index listings_agent_id on public.listings (agent_id);
alter table public.listings enable row level security;
revoke all on public.listings from anon, authenticated;
grant select, delete,
  insert (status, y, x, code, town, addr, bldg, approx, kind, rent, dep, fee, fee_note, bills, area, rooms, bath, floor, top, built, cars, move, face, face_by, stay, heat, illegal, has, photos),
  update (status, y, x, code, town, addr, bldg, approx, kind, rent, dep, fee, fee_note, bills, area, rooms, bath, floor, top, built, cars, move, face, face_by, stay, heat, illegal, has, photos)
  on public.listings to authenticated;
create policy "내 매물 읽기" on public.listings for select to authenticated using (agent_id = (select auth.uid()));
create policy "내 매물 지우기" on public.listings for delete to authenticated using (agent_id = (select auth.uid()));
create policy "승인된 중개사만 올리기" on public.listings for insert to authenticated
  with check (agent_id = (select auth.uid()) and exists (select from public.agents a where a.id = (select auth.uid()) and a.approved));
create policy "내 매물 고치기" on public.listings for update to authenticated using (agent_id = (select auth.uid())) with check (agent_id = (select auth.uid()));

-- 사진은 커뮤니티와 같은 photos 저장소의 자기 폴더에 올립니다. 남의 사진은 걸 수 없습니다.
create function public.check_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select from unnest(new.photos) p where split_part(p, '/', 1) <> new.agent_id::text) then
    raise exception 'photo owner' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger check_listing before insert or update on public.listings for each row execute function public.check_listing();

/* ---------- 회원탈퇴 ---------- */

-- 자기 계정만 지웁니다. 프로필, 글, 댓글, 메시지, 동의 기록, 중개사 정보, 매물이 함께 지워집니다.
-- 저장소 파일은 여기서 지울 수 없어서 화면(map-homes/fit/fit.js의 leave)이 먼저 지웁니다. 파일이 남아 있으면 멈춥니다.
create function public.leave_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
begin
  if who is null then
    raise exception 'login' using errcode = '42501';
  end if;
  if exists (select from storage.objects o where o.bucket_id in ('photos', 'agent-docs') and (storage.foldername(o.name))[1] = who::text) then
    raise exception 'files left' using errcode = '23514';
  end if;
  delete from auth.users where id = who;
end $$;

/* ---------- 사이트에 보이는 매물 ---------- */

-- 승인된 중개사의 거래 중인 매물만 예시 매물과 같은 모양으로 줍니다. 표를 직접 읽는 것은 막혀 있습니다.
create function public.listed() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', 100000 + l.id, 'y', l.y, 'x', l.x, 'code', l.code, 'town', l.town, 'kind', l.kind, 'rent', l.rent, 'dep', l.dep, 'fee', l.fee, 'bills', to_jsonb(l.bills),
    'area', l.area, 'rooms', l.rooms, 'bath', l.bath, 'floor', l.floor, 'top', l.top, 'year', extract(year from l.built)::int, 'from', coalesce(l.move::text, ''),
    'face', l.face, 'stay', l.stay, 'heat', l.heat, 'by', 'agent', 'has', to_jsonb(l.has),
    'real', jsonb_build_object('addr', concat_ws(' ', l.addr, l.bldg), 'approx', l.approx, 'built', l.built, 'cars', l.cars, 'feeNote', l.fee_note, 'faceBy', l.face_by, 'illegal', l.illegal, 'photos', to_jsonb(l.photos),
      'office', a.office, 'boss', a.boss, 'reg', a.reg_no, 'at', a.addr, 'tel', a.tel)) order by l.id), '[]')
  from public.listings l join public.agents a on a.id = l.agent_id
  where a.approved and l.status = 'open' and not l.held
$$;

revoke execute on function public.biz_ok(text), public.recheck_agent(), public.check_listing(), public.listed(), public.leave_account() from public, anon, authenticated;
grant execute on function public.biz_ok(text) to authenticated;
grant execute on function public.listed() to anon, authenticated;
grant execute on function public.leave_account() to authenticated;

commit;
notify pgrst, 'reload schema';
