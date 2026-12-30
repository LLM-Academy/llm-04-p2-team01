-- 예시 후기 29번(북구 용봉동, 7번 매물)의 위치를 매물에 맞게 고칩니다.
-- 이 집은 전남대 서쪽 상대 골목에 있고 후문(동쪽)에서는 약 800m 떨어져 있어 "후문 가까움"이 틀렸습니다.
-- 실행하면 실제 사이트의 커뮤니티 글이 바로 바뀝니다. 배포할 때 같이 실행하세요. 여러 번 실행해도 됩니다.
begin;
update public.posts set body = 'ngay khu Sangdae (phía tây trường), đi học 5p. tối t6 thì thôi khỏi ngủ'
where id = 29 and sample is not null;
-- 글을 고치면 번역이 지워지고 고친 시각이 남으므로(stamp_edit) 다시 넣음
update public.posts set lang = 'vi', edited_at = null, translated = '{
  "ko": {"body": "상대 골목이라 학교 금방감. 금요일밤엔 잠은 포기", "good": "학교 가까움", "bad": "금요일밤 시끄러움"},
  "en": {"body": "in the Sangdae area, west side of campus. forget about sleep on Friday nights", "good": "near school", "bad": "loud on Fridays"}
}'::jsonb
where id = 29 and sample is not null;
commit;
