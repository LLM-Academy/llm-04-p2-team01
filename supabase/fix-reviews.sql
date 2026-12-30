-- 예시 후기 4개를 이어진 매물의 실제 자리에 맞게 고칩니다.
-- 29(용봉동, 매물 7): 후문이 아니라 서쪽 상대 근처 / 38(진월동, 매물 46): 가장 가까운 마트가 355m
-- 88(선암동, 매물 215): 30m 안에 식당과 술집이 여럿 / 93(쌍암동, 매물 110): 공원까지 바로 옆이 아니라 걸어서 몇 분
-- 실행하면 실제 사이트의 커뮤니티 글이 바로 바뀝니다. 배포할 때 같이 실행하세요. 여러 번 실행해도 됩니다.
begin;
create temp table fix on commit drop as select * from jsonb_to_recordset($fix$[
  {"id": 29, "lang": "vi", "body": "ngay khu Sangdae (phía tây trường), đi học 5p. tối t6 thì thôi khỏi ngủ", "good": "gần trường", "bad": "ồn t6", "translated": {
    "ko": {"body": "상대 골목이라 학교 금방감. 금요일밤엔 잠은 포기", "good": "학교 가까움", "bad": "금요일밤 시끄러움"},
    "en": {"body": "in the Sangdae area, west side of campus. forget about sleep on Friday nights", "good": "near school", "bad": "loud on Fridays"}}},
  {"id": 38, "lang": "vi", "body": "cửa hàng tiện lợi gần, siêu thị thì phải đi bộ một chút. còn lại bình thường", "good": "gần cửa hàng tiện lợi", "bad": "ko có gì đặc biệt", "translated": {
    "ko": {"body": "편의점 가깝고 마트는 좀 걸어야됨. 나머진 평범", "good": "편의점 가까움", "bad": "특별한거 없음"},
    "en": {"body": "convenience store nearby, supermarket is a bit of a walk. otherwise average", "good": "convenience store nearby", "bad": "nothing special"}}},
  {"id": 88, "lang": "en", "body": "new building, tons of food right downstairs. a bit loud at night", "good": "new, food everywhere", "bad": "loud at night", "translated": {
    "ko": {"body": "신축이고 밑에 먹을데 많음. 밤엔 좀 시끄러움", "good": "신축, 먹을데 많음", "bad": "밤에 시끄러움"},
    "vi": {"body": "nhà mới, ngay dưới nhà nhiều quán ăn. tối hơi ồn", "good": "mới, nhiều quán ăn", "bad": "tối ồn"}}},
  {"id": 93, "lang": "zh", "body": "走几分钟就到湖边公园，晚上安静。贵了点，忍了", "good": "公园 安静", "bad": "贵", "translated": {
    "ko": {"body": "호수공원 걸어서 금방. 밤에 조용. 좀 비쌈 참는중", "good": "공원 조용", "bad": "비쌈"},
    "en": {"body": "a few minutes' walk to the lake park, quiet at night. a bit pricey, dealing with it", "good": "park, quiet", "bad": "pricey"},
    "vi": {"body": "đi bộ vài phút là tới công viên hồ, tối yên tĩnh. hơi đắt, ráng chịu", "good": "công viên, yên tĩnh", "bad": "đắt"}}}
]$fix$) as f(id bigint, lang text, body text, good text, bad text, translated jsonb);
update public.posts p set body = f.body, good = f.good, bad = f.bad from fix f where p.id = f.id and p.sample is not null;
-- 글을 고치면 번역이 지워지고 고친 시각이 남으므로(stamp_edit) 다시 넣음
update public.posts p set lang = f.lang, translated = f.translated, edited_at = null from fix f where p.id = f.id and p.sample is not null;
commit;
