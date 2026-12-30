// 커뮤니티 예시 후기와 예시 매물의 짝: [후기 글 번호(Supabase posts.id), 매물 번호, 후기에 맞게 고칠 값]
// 동네, 방 개수, 월세, 보증금이 후기와 같아야 함(make-reviews.js가 확인). 보증금과 월세는 후기에서 온 값
// add, del: has에 넣고 뺄 것. 그 밖의 값은 후기 본문에 나온 층, 위치, 집주인, 새 건물 같은 내용에 맞춤
// 첫 칸이 null이면 후기는 지웠고 매물 값만 그대로 둔 것(12-30에 후기를 12개로 줄임)
// 지우기 전에 짝이 없던 후기: 3(예시동), 36(주월동: 외국인 1% 미만이라 매물 없음), 30과 86(셰어하우스: 방 하나만 빌리는 매물이 없음)
module.exports = [
  [null, 3, { dep: 300, rent: 33 }],
  [29, 7, { dep: 300, rent: 32 }],
  [71, 339, { dep: 300, rent: 36, floor: 2 }],                                        // 식당 골목 바로 위층
  [null, 351, { dep: 200, rent: 30, by: 'owner' }],                                     // 집주인이 가까이 삶
  [null, 352, { dep: 500, rent: 41, floor: 4, year: 2025, add: ['closet'], del: ['loft'] }],             // 신축, 붙박이장, 맞은편 집이 가까움
  [32, 303, { dep: 200, rent: 25, floor: 4, top: 4, del: ['elev'] }],                         // 옥탑, 엘리베이터 없음
  [83, 304, { dep: 200, rent: 27 }],
  [null, 343, { dep: 500, rent: 45, y: 35.1794, x: 126.8744 }],                         // 집 앞 공원(운암제3공원)
  [null, 22, { dep: 300, rent: 34, y: 35.17515, x: 126.87939 }],                        // 운암시장 5분
  [null, 155, { dep: 200, rent: 29 }],
  [null, 166, { dep: 500, rent: 42, by: 'agent' }],
  [null, 103, { dep: 300, rent: 35, by: 'agent', add: ['washer'] }],
  [null, 107, { dep: 500, rent: 43, rooms: 2, area: 44.2 }],
  [null, 4, { dep: 200, rent: 28 }],
  [null, 157, { dep: 200, rent: 27, del: ['loft'] }],
  [null, 337, { dep: 300, rent: 29, kind: 'villa', add: ['kitchen'] }],                              // 빌라, 분리형 주방
  [null, 327, { dep: 300, rent: 32, y: 35.16576, x: 126.90571, del: ['kitchen'] }],     // 광주역 근처
  [38, 46, { dep: 300, rent: 31, by: 'agent' }],                                      // 편의점 가까움, 마트는 걸어감
  [null, 55, { dep: 300, rent: 32 }],
  [null, 36, { dep: 500, rent: 48 }],
  [88, 215, { dep: 200, rent: 30, year: 2022 }],                                      // 새 건물
  [null, 42, { dep: 200, rent: 31, floor: 3 }],
  [80, 95, { dep: 300, rent: 35, area: 17.6, del: ['women'] }],                       // 학교 바로 앞, 방이 작은 편
  [null, 89, { dep: 200, rent: 33 }],
  [null, 88, { dep: 500, rent: 40 }],
  [null, 283, { dep: 200, rent: 31 }],
  [null, 175, { dep: 500, rent: 46 }],                                                  // 마트 가까움
  [90, 242, { dep: 300, rent: 33 }],
  [null, 241, { dep: 500, rent: 44, by: 'agent' }],
  [92, 80, { dep: 300, rent: 30 }],
  [93, 110, { dep: 500, rent: 38, floor: 3, y: 35.21706, x: 126.8458 }],              // 쌍암공원 쪽
  [null, 105, { dep: 500, rent: 40, floor: 3 }],
  [null, 224, { dep: 500, rent: 45, rooms: 2, area: 43.5 }],
  [97, 135, { dep: 200, rent: 29, floor: 3 }],                                        // 전망
  [35, 363, { dep: 500, rent: 39, y: 35.15194, x: 126.86861 }],                       // 쌍촌역 3분
  [null, 364, { dep: 300, rent: 37, y: 35.15333, x: 126.86615 }],                       // 쌍촌역에서 가게 길
  [null, 362, { dep: 500, rent: 48, rooms: 2, area: 45.8, del: ['women'] }],
];
