// 매물 번호마다 그 집에 살았던 사람의 후기. make-reviews.js가 만듦. 매물도 후기도 모두 지어낸 예시임
// {post: 커뮤니티 글 번호, name, year, 언어: [후기, 좋은 점, 아쉬운 점]}
window.REVIEW={
7:{"post":29,"name":"ở 2 kỳ rồi","year":2026,"ko":["상대 골목이라 학교 금방감. 금요일밤엔 잠은 포기","학교 가까움","금요일밤 시끄러움"],"en":["in the Sangdae area, west side of campus. forget about sleep on Friday nights","near school","loud on Fridays"],"vi":["ngay khu Sangdae (phía tây trường), đi học 5p. tối t6 thì thôi khỏi ngủ","gần trường","ồn t6"]},
46:{"post":38,"name":"k rành","year":2026,"ko":["편의점 가깝고 마트는 좀 걸어야됨. 나머진 평범","편의점 가까움","특별한거 없음"],"en":["convenience store nearby, supermarket is a bit of a walk. otherwise average","convenience store nearby","nothing special"],"vi":["cửa hàng tiện lợi gần, siêu thị thì phải đi bộ một chút. còn lại bình thường","gần cửa hàng tiện lợi","ko có gì đặc biệt"]},
80:{"post":92,"name":"पार्टटाइम","year":2026,"ko":["근처 식당많아서 알바 바로구함. 저녁에 차많음","알바자리 있음","차많음"],"en":["lots of restaurants, found a part-time job fast. heavy traffic in the evening","jobs nearby","traffic"],"vi":["gần nhiều quán ăn, kiếm việc làm thêm nhanh. tối nhiều xe","có việc làm thêm","nhiều xe"]},
95:{"post":80,"name":"kutubxona","year":2026,"ko":["학교 바로앞 밤에도 밝음. 방은 성냥갑","밝고 가까움","개좁음"],"en":["right by the school, bright at night. the room is a matchbox","bright, close","tiny"],"vi":["ngay trước trường, đêm vẫn sáng. phòng như hộp diêm","sáng, gần","nhỏ xíu"]},
110:{"post":93,"name":"湖边散步","year":2026,"ko":["호수공원 걸어서 금방. 밤에 조용. 좀 비쌈 참는중","공원 조용","비쌈"],"en":["a few minutes' walk to the lake park, quiet at night. a bit pricey, dealing with it","park, quiet","pricey"],"vi":["đi bộ vài phút là tới công viên hồ, tối yên tĩnh. hơi đắt, ráng chịu","công viên, yên tĩnh","đắt"]},
135:{"post":97,"name":"ភ្នំ","year":2026,"ko":["뷰좋고 조용. 장보면 택시타야됨","뷰","언덕"],"en":["nice view, quiet. need a taxi if you buy groceries","view","steep road"],"vi":["view đẹp, yên tĩnh. mua đồ nhiều phải đi taxi","view","dốc"]},
215:{"post":88,"name":"weekend starver","year":2026,"ko":["신축이고 밑에 먹을데 많음. 밤엔 좀 시끄러움","신축, 먹을데 많음","밤에 시끄러움"],"en":["new building, tons of food right downstairs. a bit loud at night","new, food everywhere","loud at night"],"vi":["nhà mới, ngay dưới nhà nhiều quán ăn. tối hơi ồn","mới, nhiều quán ăn","tối ồn"]},
242:{"post":90,"name":"Айгерим","year":2026,"ko":["여긴 우리 가게 우리 사람들. 한국어 까먹음","고향식재료","저녁에 사람많음"],"en":["our shops, our people. you can forget your Korean","food from home","crowded in the evening"],"vi":["ở đây có tiệm và người của mình. quên luôn tiếng Hàn","đồ ăn quê nhà","tối đông người"]},
303:{"post":32,"name":"дээвэр","year":2026,"ko":["옥탑. 노을 죽임. 엘베 없음 진짜 없음","뷰","계단 계단 계단"],"en":["rooftop room. great sunset. there is NO elevator","view","stairs, stairs, stairs"],"vi":["phòng áp mái. hoàng hôn đẹp. KHÔNG có thang máy","view","cầu thang, cầu thang, cầu thang"]},
304:{"post":83,"name":"chân to","year":2026,"ko":["조용함. 새소리. 언덕은 등산임","조용함","언덕"],"en":["quiet. birds. the hill is basically hiking","quiet","THE HILL"],"vi":["yên tĩnh. chim hót. leo dốc như leo núi","yên tĩnh","DỐC"]},
339:{"post":71,"name":"béo lên 6kg","year":2026,"ko":["식당 바로 위층. 1년살고 6키로 찜. 새벽2시에도 노래소리","먹을거 천지","시끄럽고 살찜"],"en":["right above restaurants. gained 6kg in a year. karaoke at 2am","food everywhere","noise, and weight"],"vi":["ngay trên quán ăn. ở 1 năm béo 6 ký. 2h sáng vẫn nghe karaoke","đồ ăn khắp nơi","ồn, và béo"]},
363:{"post":35,"name":"赖床专业户","year":2026,"ko":["지하철 3분이라 20분 더잠. 도로 시끄러운데 적응됨","역 가까움","차소리"],"en":["3 minutes from the subway so 20 more minutes of sleep. loud road, you get used to it","near the station","traffic noise"],"vi":["cách ga 3 phút, ngủ thêm được 20 phút. đường ồn nhưng quen là được","gần ga","tiếng xe"]}
};
// 동네 분위기를 말한 후기: 동네, 무엇을 어떻게(review-tags.js), home(글은 위의 그 매물 후기) 또는 text(매물과 이어지지 않은 후기)
window.VOICE=[
{"town":"북구 용봉동","tags":{"quiet":-1},"home":7},
{"town":"동구 지산동","tags":{"view":1},"home":303},
{"town":"서구 쌍촌동","tags":{"quiet":-1},"home":363},
{"town":"북구 용봉동","tags":{"quiet":-1,"fun":1},"home":339},
{"town":"동구 서석동","tags":{"night":1},"home":95},
{"town":"동구 지산동","tags":{"quiet":1},"home":304},
{"town":"광산구 선암동","tags":{"quiet":-1,"fun":1},"home":215},
{"town":"광산구 월곡동","tags":{"same":1},"home":242},
{"town":"광산구 우산동","tags":{"job":1},"home":80},
{"town":"광산구 쌍암동","tags":{"quiet":1},"home":110},
{"town":"북구 두암동","tags":{"quiet":1,"view":1},"home":135}
];
