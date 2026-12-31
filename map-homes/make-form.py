# 공인중개사가 여러 매물을 적는 엑셀 양식(public/listing-form.xlsx)을 만듭니다: python3 make-form.py (openpyxl 필요)
# 칸 이름과 고르는 말은 public/agent.js의 COL, ALSO, GOODS 등과 같아야 합니다.
import datetime
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

YES = ['예']
# 칸 이름, 필수(1)·선택(0), 너비, 예시, 고르는 말, 설명
COLS = [
    ('매물번호', 1, 9, '예시', None, '1, 2, 3… 사진을 짝지을 때 쓰는 번호예요. 미리 적어 두었어요.'),
    ('주소', 1, 30, '북구 용봉로 77', None, '광주 주소만, 구부터 번지까지(예: 북구 용봉동 300). 도로명과 지번 모두 돼요. 호수는 적지 마세요.'),
    ('건물 동', 0, 8, '', None, '빌라·오피스텔·아파트가 여러 동이면 적어요. 예: 101'),
    ('지번 숨기기', 0, 10, '예', YES, '단독·다가구는 집주인의 요청을 확인하고 예. 오피스텔은 비워도 동까지만 보여요. 빌라와 아파트는 지번이 나오니 비워 두세요.'),
    ('건물 종류', 1, 14, '단독·다가구', ['단독·다가구', '빌라', '오피스텔', '아파트'], '건축물대장에 적힌 종류예요. 원룸 건물은 대개 단독·다가구예요. 연립·다세대는 빌라로 골라요.'),
    ('월세(만원)', 1, 10, 35, None, '만원 단위 숫자만. 35만원이면 35'),
    ('보증금(만원)', 1, 11, 300, None, '만원 단위 숫자만. 없으면 0'),
    ('관리비(만원)', 1, 11, 5, None, '만원 단위 숫자만. 없으면 0. 5.5처럼 소수도 돼요.'),
    ('관리비에 포함', 0, 16, '수도, 인터넷', None, '수도, 인터넷, 가스, 전기 가운데에서 쉼표로 나눠 적어요.'),
    ('관리비 내역', 0, 26, '', None, '관리비가 10만원 이상이면 꼭 적어요. 예: 일반관리비 7만원, 수도 1만원, 인터넷 2만원'),
    ('전용면적(㎡)', 1, 11, 23.1, None, '㎡로 적어요. 평이면 3.3을 곱해요.'),
    ('방 개수', 1, 8, 1, None, '원룸은 1'),
    ('욕실 개수', 1, 9, 1, None, '1~5'),
    ('주방 분리', 0, 9, '', YES, '원룸인데 주방이 방과 따로 나뉘어 있으면 예'),
    ('방향', 1, 9, '남향', ['남향', '남동향', '남서향', '동향', '서향', '북동향', '북서향', '북향'], '창이 난 쪽'),
    ('방향 기준', 1, 10, '안방', ['안방', '거실'], '방향을 잰 곳. 원룸은 안방'),
    ('난방', 1, 11, '개별난방', ['개별난방', '중앙난방', '전기난방'], '개별난방은 가스보일러예요.'),
    ('층', 1, 8, 2, None, '이 방의 층. 반지하면 반지하라고 적어요.'),
    ('전체 층', 1, 8, 4, None, '건물 전체의 층수'),
    ('사용승인일', 1, 12, datetime.date(2018, 3, 2), None, '건축물대장에 적힌 날짜. 예: 2018-03-02'),
    ('총 주차대수', 1, 11, 5, None, '건물 전체. 없으면 0'),
    ('위반건축물', 0, 11, '', YES, '건축물대장에 위반건축물로 적혀 있으면 예'),
    ('가구·가전', 0, 34, '침대, 책상, 옷장, 냉장고, 세탁기, 에어컨', None, '침대, 책상, 옷장, 냉장고, 세탁기, 에어컨, 인덕션, 전자레인지 가운데에서 쉼표로 나눠 적어요.'),
    ('건물 시설', 0, 24, 'CCTV, 공동현관 잠금', None, '엘리베이터, CCTV, 공동현관 잠금, 복층, 세입자 주차 가능 가운데에서 쉼표로 나눠 적어요.'),
    ('입주 가능일', 0, 12, '', None, '바로 입주할 수 있으면 비워요. 지난 날짜는 안 돼요. 예: 2027-03-02'),
    ('최소 계약(개월)', 1, 12, 12, ['1', '2', '3', '6', '12', '24'], '1, 2, 3, 6, 12, 24 가운데 하나'),
    ('계약 조건', 0, 20, '2인 거주 가능', None, '2인 거주 가능, 반려동물 가능, 여성 전용, 금액 조정 가능 가운데에서 쉼표로 나눠 적어요.'),
    ('외국인 계약·체류지 신고', 1, 15, '예', YES, '외국인이 계약할 수 있고 이 주소로 체류지 신고도 되면 예. 둘 다 되는 집만 올릴 수 있어요.'),
]
ROWS = 50
FONT = '맑은 고딕'
line = Side(style='thin', color='D5DCE0')
box = Border(left=line, right=line, top=line, bottom=line)
fill = lambda c: PatternFill('solid', fgColor=c)

book = Workbook()
s = book.active
s.title = '매물'
s['A1'] = '한 줄에 매물 하나씩 적어 주세요. 진한 칸은 꼭 적고, 옅은 칸은 해당할 때만 적어요. 칸을 누르면 설명이 나와요.'
s['A1'].font = Font(name=FONT, size=11, bold=True)
s.row_dimensions[1].height = 24
for i, (name, need, width, example, choices, help_) in enumerate(COLS, 1):
    col = get_column_letter(i)
    s.column_dimensions[col].width = width
    h = s.cell(2, i, name)
    h.font = Font(name=FONT, size=10, bold=True, color='FFFFFF' if need else '0F1419')
    h.fill = fill('0F1419' if need else 'DDE4E8')
    h.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    e = s.cell(3, i, example if example != '' else None)
    e.font = Font(name=FONT, size=10, color='7A868E', italic=True)
    e.fill = fill('F4F6F7')
    for r in range(3, ROWS + 4):
        c = s.cell(r, i)
        c.border = box
        c.alignment = Alignment(vertical='center', horizontal='left' if width > 12 else 'center')
        if r > 3:
            c.font = Font(name=FONT, size=10)
        if name in ('사용승인일', '입주 가능일'):
            c.number_format = 'yyyy-mm-dd'
    h.border = box
    # 칸을 누르면 설명이 뜨고, 고르는 칸은 목록이 나옴. 목록에 없는 말을 적어도 막지 않고 사이트에서 알려 줌
    v = DataValidation(type='list', formula1='"' + ','.join(choices) + '"', allow_blank=True) if choices else DataValidation(allow_blank=True)
    v.promptTitle, v.prompt, v.showInputMessage, v.showErrorMessage = name[:32], help_[:255], True, False
    v.add(f'{col}4:{col}{ROWS + 3}')
    s.add_data_validation(v)
s.row_dimensions[2].height = 34
for n in range(1, ROWS + 1):
    s.cell(n + 3, 1, n)
s.freeze_panes = 'C4'
s.sheet_view.zoomScale = 100
s.page_setup.orientation, s.page_setup.fitToWidth, s.page_setup.fitToHeight = 'landscape', 1, 0
s.sheet_properties.pageSetUpPr.fitToPage = True

g = book.create_sheet('적는 방법')
g.column_dimensions['A'].width, g.column_dimensions['B'].width, g.column_dimensions['C'].width = 22, 9, 90
def put(r, *v, bold=False, color='0F1419', bg=None):
    for i, x in enumerate(v, 1):
        c = g.cell(r, i, x)
        c.font = Font(name=FONT, size=10, bold=bold, color=color)
        c.alignment = Alignment(vertical='center', wrap_text=i == 3, horizontal='center' if i == 2 else 'left')
        if bg:
            c.fill = fill(bg)
r = 1
put(r, '올리는 순서', bold=True); r += 1
for t in ('"매물" 시트에 한 줄에 하나씩, 50개까지 적고 저장해요. 회색 예시 줄은 지우지 않아도 올라가지 않아요.',
          '같은 건물의 방이 여러 개면 윗줄을 복사해서 층과 월세처럼 다른 칸만 바꿔요. 매물번호는 겹치지 않게 둬요.',
          '사진은 매물번호로 짝지어요. 1번 매물 사진을 "1" 폴더에 넣거나, 파일 이름을 1-1.jpg, 1-2.jpg로 바꿔요. 윈도우에서 여러 장을 골라 이름을 1로 바꾸면 1 (1), 1 (2)가 되는데 그대로 써도 돼요.',
          '사진은 매물마다 1~10장이고 이름 차례로 첫 사진이 대표예요. 엑셀 안에 붙인 사진은 읽지 않아요.',
          '사이트의 "엑셀로 여러 매물 한 번에 올리기"에서 이 엑셀과 사진(폴더, 파일, ZIP)을 골라요. 틀린 칸을 알려 드리고, 확인한 뒤에 올라가요.'):
    g.cell(r, 1, f'{r - 1}. {t}').font = Font(name=FONT, size=10)
    g.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
    g.cell(r, 1).alignment = Alignment(wrap_text=True, vertical='center')
    g.row_dimensions[r].height = 32
    r += 1
r += 1
put(r, '칸 이름', '필수', '적는 방법', bold=True, color='FFFFFF', bg='0F1419'); r += 1
for name, need, _, _, choices, help_ in COLS:
    put(r, name, '필수' if need else '', help_ + (f' (목록: {", ".join(choices)})' if choices and len(choices) > 1 else ''))
    g.cell(r, 1).font = Font(name=FONT, size=10, bold=True)
    g.row_dimensions[r].height = 32 if len(help_) > 55 else 20
    r += 1
book.properties.creator = '광주 유학생 동네 지도'
book.save(Path(__file__).parent / 'public/listing-form.xlsx')
print('만듦:', len(COLS), '칸')
