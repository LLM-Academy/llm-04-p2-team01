-- 집주인 가입과 매물 문의. leave.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 됩니다.
-- 집주인은 중개사와 같은 표(agents)를 쓰고 role로 나눕니다. 중개사 가입과 이미 올린 매물은 그대로입니다.
--
-- 집주인 승인: Table Editor > agents에서 role이 owner인 줄을 보고, Storage > agent-docs에서 reg_doc에 적힌 등기 서류를 엽니다.
--   서류의 소유자 이름과 주소가 boss, addr과 같은지 보고, tel로 전화해 본인인지 확인한 뒤 approved를 true로 바꿉니다.
-- 집주인은 확인받은 주소(addr)의 방만 올릴 수 있습니다.
-- 이 파일을 다시 실행했으면 address.sql도 다시 실행합니다(정확한 주소를 가리는 일이 풀립니다).
begin;

alter table public.consents drop constraint if exists consents_kind_check;
alter table public.consents add constraint consents_kind_check check (kind in ('user', 'agent', 'owner'));

/* ---------- 집주인 가입 ---------- */

-- 집주인 줄에서 boss는 집주인 이름, addr은 집 주소(예: 북구 용봉동 300-1), reg_doc은 등기 서류입니다. 이름, 전화번호, 서류는 사이트에 나오지 않습니다.
alter table public.agents add column if not exists role text not null default 'agent';
alter table public.agents alter column office drop not null, alter column reg_no drop not null, alter column biz_no drop not null, alter column biz_doc drop not null;
alter table public.agents drop constraint if exists agents_role;
alter table public.agents add constraint agents_role check (
  (role = 'agent' and num_nulls(office, reg_no, biz_no, biz_doc) = 0) or (role = 'owner' and num_nonnulls(office, reg_no, biz_no, biz_doc) = 0));
grant insert (role) on public.agents to authenticated; -- 가입할 때만 정하고 바꿀 수 없음

drop policy if exists "중개사 신청하기" on public.agents;
create policy "중개사 신청하기" on public.agents for insert to authenticated
  with check (id = (select auth.uid()) and (select public.is_member()) and coalesce((select auth.jwt()) -> 'app_metadata' -> 'providers' ? 'google', false)
    and exists (select from public.consents c where c.user_id = (select auth.uid()) and c.kind = agents.role));

-- 서류를 실제로 올렸는지(중개사 2개, 집주인 1개) 보고, 승인받은 뒤 전화번호가 아닌 것을 바꾸면 다시 확인받게 합니다.
create or replace function public.recheck_agent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if (tg_op = 'INSERT' or (new.biz_doc, new.reg_doc) is distinct from (old.biz_doc, old.reg_doc))
    and (select count(*) from storage.objects o where o.bucket_id = 'agent-docs' and o.name in (new.biz_doc, new.reg_doc)) < (case new.role when 'owner' then 1 else 2 end) then
    raise exception 'no doc' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.role, new.office, new.boss, new.reg_no, new.biz_no, new.biz_doc, new.reg_doc, new.addr) is distinct from (old.role, old.office, old.boss, old.reg_no, old.biz_no, old.biz_doc, old.reg_doc, old.addr) then
    new.approved := false;
  end if;
  return new;
end $$;

/* ---------- 매물 ---------- */

-- 집주인 매물의 소재지가 확인받은 주소와 같은지. 지번을 숨긴 매물은 동만 견줍니다.
create or replace function public.at_home(home text, addr text, approx boolean) returns boolean
language sql immutable set search_path = '' as $$
  select addr = home or (approx and starts_with(home, addr || ' '))
$$;

create or replace function public.check_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select from unnest(new.photos) p where split_part(p, '/', 1) <> new.agent_id::text) then
    raise exception 'photo owner' using errcode = '42501';
  end if;
  if current_user = 'authenticated' and exists (select from public.agents a where a.id = new.agent_id and a.role = 'owner' and not public.at_home(a.addr, new.addr, new.approx)) then
    raise exception 'other home' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- 승인된 중개사와 집주인의 거래 중인 매물. by로 나누고, 집주인의 이름과 전화번호는 주지 않습니다.
create or replace function public.listed() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', 100000 + l.id, 'y', l.y, 'x', l.x, 'code', l.code, 'town', l.town, 'kind', l.kind, 'rent', l.rent, 'dep', l.dep, 'fee', l.fee, 'bills', to_jsonb(l.bills),
    'area', l.area, 'rooms', l.rooms, 'bath', l.bath, 'floor', l.floor, 'top', l.top, 'year', extract(year from l.built)::int, 'from', coalesce(l.move::text, ''),
    'face', l.face, 'stay', l.stay, 'heat', l.heat, 'by', a.role, 'has', to_jsonb(l.has),
    'real', jsonb_build_object('addr', concat_ws(' ', l.addr, l.bldg), 'approx', l.approx, 'built', l.built, 'cars', l.cars, 'feeNote', l.fee_note, 'faceBy', l.face_by, 'illegal', l.illegal, 'photos', to_jsonb(l.photos))
      || case a.role when 'agent' then jsonb_build_object('office', a.office, 'boss', a.boss, 'reg', a.reg_no, 'at', a.addr, 'tel', a.tel) else '{}' end) order by l.id), '[]')
  from public.listings l join public.agents a on a.id = l.agent_id
  where a.approved and l.status = 'open' and not l.held and (a.role = 'agent' or public.at_home(a.addr, l.addr, l.approx))
$$;

/* ---------- 매물 문의 ---------- */

-- 메시지를 주고받으려면 닉네임이 있어야 합니다. 없으면 만들어 줍니다. 나중에 프로필에서 바꿀 수 있습니다.
create or replace function public.give_name(who uuid, base text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  for i in 1..20 loop
    exit when exists (select from public.profiles p where p.id = who);
    insert into public.profiles (id, name) values (who, base || ' ' || (1000 + floor(random() * 9000))::int) on conflict do nothing;
  end loop;
end $$;

-- 매물을 올린 중개사나 집주인에게 1:1 메시지를 보내고, 받은 사람의 번호를 돌려줍니다. home: 사이트의 매물 번호
-- 횟수 제한, 차단, 신고, 번역은 1:1 메시지(message.sql)와 같습니다.
create or replace function public.ask_listing(home bigint, body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  l public.listings;
  a public.agents;
begin
  if me is null or not public.is_member() then
    raise exception 'login required' using errcode = '42501';
  end if;
  if body is null or char_length(body) > 400 or body !~ '[^[:space:]]' then
    raise exception 'body' using errcode = '23514';
  end if;
  select * into l from public.listings x where x.id = home - 100000 and x.status = 'open' and not x.held;
  select * into a from public.agents x where x.id = l.agent_id and x.approved;
  if a.id is null then
    raise exception 'gone' using errcode = 'P0001';
  elsif a.id = me then
    raise exception 'mine' using errcode = 'P0001';
  end if;
  perform public.give_name(a.id, case a.role when 'owner' then '집주인' else coalesce(nullif(left(regexp_replace(a.office, '[^가-힣A-Za-z0-9]', '', 'g'), 14), ''), '공인중개사') end);
  perform public.give_name(me, '유학생');
  perform public.send_message(a.id, format(E'[매물 문의] %s %s 월세 %s만원\n%s', l.addr, case l.floor when 0 then '반지하' else l.floor || '층' end, l.rent, body));
  return a.id;
end $$;

revoke execute on function public.at_home(text, text, boolean), public.give_name(uuid, text), public.ask_listing(bigint, text) from public, anon, authenticated;
grant execute on function public.at_home(text, text, boolean), public.ask_listing(bigint, text) to authenticated;

commit;
notify pgrst, 'reload schema';
