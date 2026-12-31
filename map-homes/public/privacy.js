// 개인정보 수집·이용 동의. 회원 가입할 때 구글 계정을 연결하기 전에 묻고(welcome.js), 연결되면 동의한 때를 데이터베이스(supabase/agent.sql의 consents)에 남김
// 처리방침 전문은 privacy.html. 내용을 바꾸면 VER를 올림(모두에게 다시 물음)
'use strict';
{
// 아직 정하지 않은 값은 비워 둠. 화면에는 '미정'으로 나옴. 배포하기 전에 채울 것
const POLICY={
  ver:'1',
  since:'2026-12-31',       // 시행일. 예: '2027-01-10'
  operator:'',    // 운영자(팀 또는 사람 이름)
  officer:'',     // 개인정보 보호책임자 이름
  contact:'',     // 누구나 볼 수 있는 연락처(이메일). 공개 저장소와 사이트에 그대로 나옴
  dbCountry:'',   // Supabase 데이터베이스가 있는 나라(관리 화면의 Region)
  townAI:''       // 커뮤니티 번역과 답변을 만드는 AI 회사(Supabase의 ai 함수가 부르는 곳)
};
const T={
  ko:{title:'개인정보 수집·이용 동의',more:'개인정보처리방침 전체 보기',tick:'[필수] 위 내용에 동의하고, 만 14세 이상입니다.',yes:'동의하고 계속',no:'취소',
    user:[['모으는 것','구글 계정의 이메일, 이름, 프로필 사진 주소, 접속 기록(IP 주소, 브라우저 정보)'],['쓰는 곳','로그인과 계정 구분, AI 검색, 커뮤니티, 부정 이용 막기'],['보관하는 동안','탈퇴할 때까지. 커뮤니티에 쓴 글과 댓글은 탈퇴한 뒤에도 이름 없이 남습니다.'],['해외 전송','서버와 AI 회사(Supabase, Vercel, Google)가 해외에 있어 그곳에서 보관하고 처리합니다. AI 검색에 적은 말, 매물 문의에 직접 쓴 글, 확인을 맡긴 계약서, 커뮤니티 글은 AI로 보냅니다.'],['동의하지 않으면','동의하지 않아도 됩니다. 로그인 없이 지도와 매물은 볼 수 있지만 AI 검색과 메시지는 쓸 수 없습니다.']]},
  en:{title:'Consent to collect and use personal information',more:'Read the full Privacy Policy',tick:'[Required] I agree to the above, and I am 14 or older.',yes:'Agree and continue',no:'Cancel',
    user:[['What we collect','Your Google account email, name and profile photo address, and access records (IP address, browser information)'],['Why','Login and telling accounts apart, AI search, the community, and preventing misuse'],['How long','Until you delete your account. Your community posts and comments stay without your name.'],['Sent abroad','Our server and AI providers (Supabase, Vercel, Google) are outside Korea, so data is stored and processed there. What you type in AI search, your own messages about a home, contracts you ask us to check and your community posts are sent to AI.'],['If you do not agree','You can say no. You can still see the map and homes without logging in, but not use AI search or messages.']]},
  vi:{title:'Đồng ý thu thập và sử dụng thông tin cá nhân',more:'Xem toàn bộ Chính sách bảo mật',tick:'[Bắt buộc] Tôi đồng ý với nội dung trên và đã đủ 14 tuổi.',yes:'Đồng ý và tiếp tục',no:'Hủy',
    user:[['Thông tin thu thập','Email, tên, địa chỉ ảnh đại diện của tài khoản Google và lịch sử truy cập (địa chỉ IP, thông tin trình duyệt)'],['Mục đích','Đăng nhập và phân biệt tài khoản, tìm kiếm bằng AI, cộng đồng, ngăn lạm dụng'],['Thời gian lưu','Đến khi bạn xóa tài khoản. Bài viết và bình luận cộng đồng vẫn còn nhưng không hiện tên bạn.'],['Gửi ra nước ngoài','Máy chủ và công ty AI (Supabase, Vercel, Google) ở nước ngoài nên dữ liệu được lưu và xử lý ở đó. Nội dung bạn nhập khi tìm bằng AI, tin nhắn bạn tự viết để hỏi về phòng, hợp đồng bạn nhờ kiểm tra và bài viết cộng đồng được gửi đến AI.'],['Nếu không đồng ý','Bạn có thể từ chối. Không đăng nhập vẫn xem được bản đồ và phòng, nhưng không dùng được tìm kiếm AI và tin nhắn.']]},
  'zh-Hans':{title:'同意收集和使用个人信息',more:'查看完整隐私政策',tick:'[必选] 我同意以上内容，并且已满14岁。',yes:'同意并继续',no:'取消',
    user:[['收集内容','Google账号的邮箱、姓名、头像地址和访问记录（IP地址、浏览器信息）'],['用途','登录和区分账号、AI搜索、社区、防止滥用'],['保存期限','至注销账号为止。您在社区写的帖子和评论在注销后仍会以不显示名称的形式保留。'],['向境外传输','服务器和AI公司（Supabase、Vercel、Google）位于韩国境外，数据会在当地保存和处理。您在AI搜索中输入的内容、自己写的房源咨询、要求检查的合同和社区帖子会发送给AI。'],['如果不同意','您可以不同意。不登录也可以查看地图和房源，但无法使用AI搜索和消息。']]}
};
// 공인중개사 가입 서류의 동의(한국어 화면에서만)
const AGENT=[['모으는 것','사업자등록번호, 사업자등록증, 중개사무소 등록증, 중개사무소 이름·주소·전화번호, 대표 공인중개사 이름, 등록번호'],['쓰는 곳','개업공인중개사인지 확인, 매물 광고에 중개사무소 정보 표시'],['공개되는 것','중개사무소 이름, 대표 이름, 등록번호, 주소, 전화번호는 매물 화면에 공개됩니다. 사업자등록번호와 서류 두 가지는 공개하지 않습니다.'],['보관하는 동안','중개사 탈퇴 때까지. 가입이 거절되면 바로 지웁니다.'],['동의하지 않으면','동의하지 않아도 되지만 공인중개사로 가입할 수 없습니다.']];
// 집주인 가입 서류의 동의(한국어 화면에서만)
const OWNER=[['모으는 것','소유자 이름, 전화번호, 집 주소, 등기사항증명서'],['쓰는 곳','집 소유자 본인인지 확인'],['공개되는 것','매물에 적은 집 주소는 공개됩니다(지번을 숨기면 동까지만). 이름, 전화번호, 서류는 공개하지 않습니다.'],['보관하는 동안','탈퇴할 때까지. 가입이 거절되면 바로 지웁니다.'],['동의하지 않으면','동의하지 않아도 되지만 집주인으로 가입할 수 없습니다.']];
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const now=()=>{let l='ko';try{l=typeof lang==='string'?lang:'ko'}catch{}return T[l]?l:'en'};
const read=(s,k)=>{try{return s[k]}catch{}},write=(s,k)=>{try{s[k]=POLICY.ver}catch{}};
// 무엇을 왜 얼마나 모으는지와 전문으로 가는 길
function agreeText(kind,l='ko'){
  const d=el('dl','','agree-list'),a=el('a',T[l].more,'agree-more');({agent:AGENT,owner:OWNER}[kind]||T[l].user).forEach(([k,v])=>d.append(el('dt',k),el('dd',v)));
  a.href=`privacy.html?lang=${l}`;a.target='_blank';return[el('b',kind!=='user'?'개인정보 수집·이용 동의':''),d,a].filter(e=>e.textContent);
}
// 동의서를 보여 주고, 동의했으면 true. kind: 가입할 역할(user, agent, owner). 중개사와 집주인은 가입 서류의 동의까지 한 번에 받음
let asking=null;
function agree(kind='user'){
  return asking??=new Promise(done=>{
    const own=kind!=='user',l=own?'ko':now(),t=T[l],D=el('dialog'),h=el('h2',t.title),row=el('div','','row'),yes=el('button',t.yes,'yes'),no=el('button',t.no),ticks=[];
    const tick=text=>{const lab=el('label'),box=el('input');box.type='checkbox';box.onchange=()=>{yes.disabled=!ticks.every(b=>b.checked)};ticks.push(box);lab.append(box,el('span',text));return lab};
    D.id='agree';D.lang=l;h.id='agreeh';D.setAttribute('aria-labelledby','agreeh');yes.type=no.type='button';yes.disabled=true;
    row.append(no,yes);D.append(h,...agreeText('user',l),tick(t.tick));
    if(own)D.append(el('h3',kind==='owner'?'집주인 가입 서류':'공인중개사 가입 서류'),...agreeText(kind).slice(1),tick('[필수] 가입 서류의 수집·이용에 동의합니다.'));
    D.append(row);let ok=false;
    yes.onclick=()=>{ok=true;write(sessionStorage,'gj-agreed');try{sessionStorage['gj-agreed-as']=kind}catch{}D.close()};no.onclick=()=>D.close();
    D.onclose=()=>{D.remove();asking=null;done(ok)};document.body.append(D);D.showModal();D.scrollTop=0;
  });
}
// 가입 서류의 동의를 방금 받은 역할(agent.js가 신청서에서 다시 묻지 않게)
const agreedAs=()=>read(sessionStorage,'gj-agreed-as')||'';
// 동의한 때를 남김. 이미 있으면 그대로 둠
async function agreed(db,kind){const{error}=await db.from('consents').upsert({kind,ver:POLICY.ver},{onConflict:'user_id,kind,ver',ignoreDuplicates:true});if(error)throw error}
// 로그인한 사람의 동의가 남아 있는지 보고, 없으면 남김. 이 계정으로 동의한 적이 없으면 물음. 거절하면 false
// 가입하지 않고 '로그인하기'를 눌러 방금 생긴 계정이면 역할부터 고르게 하고(welcome.js의 newcomer), 거절하면 그 계정을 바로 지움
let checked='';
async function keepAgree(db,user){
  if(checked===user.id)return true;
  const{data,error}=await Promise.race([db.from('consents').select('ver').eq('kind','user').eq('ver',POLICY.ver),new Promise(r=>setTimeout(r,8000,{error:true}))]);
  if(error)return true; // 표가 아직 없거나 연결이 끊김. 다음에 다시 봄
  const fresh=Date.now()-Date.parse(user.created_at)<6e5;let came=false;
  if(!data.length){
    if(read(sessionStorage,'gj-agreed')!==POLICY.ver){
      came=fresh&&!!window.newcomer;
      if(!await(came?newcomer():agree())){if(fresh)try{await db.rpc('leave_account')}catch{}return false}
    }
    try{await agreed(db,'user')}catch{return true}
  }
  checked=user.id;try{sessionStorage.removeItem('gj-agreed')}catch{}
  if(came)window.arrive?.();
  return true;
}
Object.assign(window,{POLICY,agree,agreeText,agreed,agreedAs,keepAgree});
}
