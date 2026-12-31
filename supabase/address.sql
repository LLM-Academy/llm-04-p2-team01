-- 매물의 정확한 주소를 사이트에 보여 주지 않습니다. owner.sql 다음에 SQL Editor에서 실행합니다. 여러 번 실행해도 됩니다.
-- agent.sql이나 owner.sql을 나중에 다시 실행했으면 이 파일도 다시 실행합니다(listed와 ask_listing이 예전 내용으로 돌아갑니다).
-- 정확한 주소와 위치는 listings 표에 그대로 있고, 올린 사람과 운영자만 읽습니다. 사이트에는 아래 두 함수가 가린 것만 나갑니다.
begin;

-- 동까지만 보여 줄 매물인지. 집주인이 올린 매물은 모두, 공인중개사는 단독·다가구와 오피스텔.
-- 공인중개사가 광고하는 빌라와 아파트는 지번과 건물 동을 적어야 해서 가리지 않습니다(구로구청 부동산 광고 안내).
create or replace function public.hide_addr(role text, kind text) returns boolean
language sql immutable set search_path = '' as $$
  select role = 'owner' or kind in ('house', 'officetel')
$$;
revoke execute on function public.hide_addr(text, text) from public, anon, authenticated;

-- 가리는 매물의 지도 위치는 약 220m 간격으로 뭉뚱그립니다. 원래 자리를 거꾸로 셈할 수 없고, 많아야 160m쯤 어긋납니다.
create or replace function public.listed() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', 100000 + l.id, 'y', case when h.hide then round((l.y / 0.002)::numeric) * 0.002 else l.y::numeric end, 'x', case when h.hide then round((l.x / 0.0025)::numeric) * 0.0025 else l.x::numeric end, 'code', l.code, 'town', l.town, 'kind', l.kind, 'rent', l.rent, 'dep', l.dep, 'fee', l.fee, 'bills', to_jsonb(l.bills),
    'area', l.area, 'rooms', l.rooms, 'bath', l.bath, 'floor', l.floor, 'top', l.top, 'year', extract(year from l.built)::int, 'from', coalesce(l.move::text, ''),
    'face', l.face, 'stay', l.stay, 'heat', l.heat, 'by', a.role, 'has', to_jsonb(l.has),
    'real', jsonb_build_object('addr', case when h.hide then l.town else concat_ws(' ', l.addr, l.bldg) end, 'approx', h.hide, 'built', l.built, 'cars', l.cars, 'feeNote', l.fee_note, 'faceBy', l.face_by, 'illegal', l.illegal, 'photos', to_jsonb(l.photos))
      || case a.role when 'agent' then jsonb_build_object('office', a.office, 'boss', a.boss, 'reg', a.reg_no, 'at', a.addr, 'tel', a.tel) else '{}' end) order by l.id), '[]')
  from public.listings l join public.agents a on a.id = l.agent_id
  cross join lateral (select l.approx or public.hide_addr(a.role, l.kind) as hide) h
  where a.approved and l.status = 'open' and not l.held and (a.role = 'agent' or public.at_home(a.addr, l.addr, l.approx))
$$;

-- 문의 메시지는 유학생도 보므로 여기에도 정확한 주소를 적지 않습니다.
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
  perform public.send_message(a.id, format(E'[매물 문의] %s %s 월세 %s만원\n%s', case when l.approx or public.hide_addr(a.role, l.kind) then l.town else l.addr end, case l.floor when 0 then '반지하' else l.floor || '층' end, l.rent, body));
  return a.id;
end $$;

revoke execute on function public.listed(), public.ask_listing(bigint, text) from public, anon, authenticated;
grant execute on function public.listed() to anon, authenticated;
grant execute on function public.ask_listing(bigint, text) to authenticated;

commit;
notify pgrst, 'reload schema';
