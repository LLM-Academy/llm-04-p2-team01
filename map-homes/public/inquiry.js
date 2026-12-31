// 이 방 문의하기. 매물 상세의 단추로 엶. 받는 사람은 매물을 올린 사람(by): 집주인이 올렸으면 집주인, 공인중개사가 올렸으면 공인중개사
// 예시 매물은 예시 집주인이나 예시 공인중개사가 답함. 실제 매물(o.real)은 답을 만들지 않고, 올린 사람에게 커뮤니티 1:1 메시지로 보냄(fit.js의 askListing)
// 계약서 사진과 확인은 contract.js, 사진·PDF 넣기는 attach.js. 준비된 질문은 번역과 답이 정해져 있어 AI와 로그인 없이 됨. 직접 쓴 글만 AI(api/inquiry.js)가 한국어로 바꾸고 답함
// 글은 {k: 한국어 문장, v: 바뀌는 값}으로 두고 한국어(ko)와 화면 언어(tr)로 각각 적음. 값: 숫자, {w: 낱말}, {m: 만원}
const inqKo=({k,v=[]})=>k.replace(/\{(\d)\}/g,(_,i)=>v[i].m!==undefined?v[i].m+'만원':v[i].w??v[i]);
const inqTr=({k,v=[]})=>v.reduce((s,x,i)=>s.replaceAll(`{${i}}`,()=>x.m!==undefined?won(x.m):x.w!==undefined?lang==='ko'?x.w:tr(x.w).toLowerCase():x),tr(k));
// 매물마다 정해진 답. 같은 집에 다시 물어도 같은 답이 나옴
const dice=(o,salt,n)=>{let h=Math.imul(o.id+salt*97,2654435761);h^=h>>>15;return(Math.imul(h,2246822519)>>>16)%n};
const T=(k,...v)=>({k,v});
const lacks0=(id,word,salt)=>({step:1,when:o=>!o.has.includes(id),q:()=>T('방에 {0} 있나요?',{w:word}),
  a:o=>dice(o,salt,2)?T('방에 {0} 없어요. 직접 사서 놓으셔도 돼요.',{w:word}):T('지금은 {0} 없지만, 계약하시면 입주 전에 놓아 드릴게요.',{w:word}),next:()=>[]});
// 질문: step 집 구하는 단계(권하는 순서), when 이 매물에서 권할지(매물 정보에 없는 것만. 없으면 앞의 답에 이어서만 권함), q 질문, a 예시 집주인의 답, next 이어서 물어볼 질문
const ASKS={
  // 1. 방 확인. 여권 계약과 체류지 신고는 안 되면 그 방을 포기해야 할 수 있어 맨 앞에 둠
  pass:{step:1,when:()=>true,q:()=>T('외국인등록증이 아직 없는데 여권으로 계약할 수 있나요?'),
    a:o=>dice(o,1,3)?T('네, 여권으로 계약할 수 있어요. 외국인등록증이 나오면 알려 주세요.'):T('외국인등록증이 나온 뒤에 계약하고 싶어요. 그때까지 방은 맡아 둘게요.'),next:o=>dice(o,1,3)?[]:['hold']},
  report:{step:1,when:o=>!o.has.includes('report'),q:()=>T('이 주소로 체류지 신고를 할 수 있나요?'),
    a:o=>o.has.includes('report')||dice(o,2,3)?T('네, 할 수 있어요. 신고할 때 쓸 계약서를 드릴게요.'):T('이 방은 주소 신고가 어려워요.'),next:()=>[]},
  visit:{step:1,when:()=>true,q:()=>T('방을 직접 보러 갈 수 있나요?'),a:()=>T('네, 평일 저녁이나 주말에 보실 수 있어요. 오시기 전에 알려 주세요.'),next:()=>[]},
  washer:lacks0('washer','세탁기',5),
  aircon:lacks0('aircon','에어컨',6),
  fridge:lacks0('fridge','냉장고',7),
  bed:lacks0('bed','침대',8),
  power:{step:1,when:o=>!o.bills.includes('elec'),q:()=>T('전기 요금은 한 달에 보통 얼마나 나오나요?'),a:o=>T('보통 {0} 정도예요. 여름에는 에어컨 때문에 더 나올 수 있어요.',{m:2+dice(o,9,3)}),next:()=>[]},
  hold:{step:1,q:()=>T('방을 맡아 두려면 돈을 먼저 내야 하나요?'),a:()=>T('아니요, 돈은 계약서를 쓸 때 내시면 돼요.'),next:()=>[]},
  // 2. 조건 확인
  nego:{step:2,when:o=>o.has.includes('nego'),q:()=>T('월세를 조금 낮출 수 있나요?'),
    a:o=>dice(o,11,2)?T('보증금을 {0} 더 내시면 월세를 {1} 낮춰 드릴게요.',{m:100},{m:1}):T('1년 넘게 사시면 월세를 {0} 낮춰 드릴게요.',{m:1}),next:()=>[]},
  short:{step:2,when:o=>o.stay>6,q:o=>T('{0}개월보다 짧게 계약할 수 있나요?',o.stay),
    a:o=>dice(o,10,2)?T('6개월도 할 수 있어요. 대신 월세가 {0} 올라요.',{m:3}):T('아니요, 최소 {0}개월은 계약하셔야 해요.',o.stay),next:()=>[]},
  // 3. 계약 전 확인
  insure:{step:3,when:()=>true,q:()=>T('보증금 보증보험에 가입할 수 있나요?'),
    a:o=>dice(o,4,2)?T('네, 가입할 수 있어요. 필요한 서류를 준비해 드릴게요.'):T('가입할 수 있는지 아직 몰라요. 확인해 보고 알려 드릴게요.'),next:()=>[]},
  papers:{step:3,when:()=>true,q:()=>T('계약할 때 무엇을 준비해야 하나요?'),a:()=>T('신분증과 계약금이 필요해요. 방을 직접 보고 계약서를 쓴 다음에 보내 주세요.'),next:()=>[]},
  // 4. 살면서, 나갈 때
  fix:{step:4,when:()=>true,q:()=>T('보일러나 가전이 고장 나면 누가 고치나요?'),a:()=>T('오래돼서 고장 난 것은 집주인이 고쳐요. 고장 나면 바로 알려 주세요.'),next:()=>[]},
  leave:{step:4,when:()=>true,q:()=>T('계약 기간이 끝나기 전에 나가야 하면 어떻게 하나요?'),a:()=>T('다음 세입자를 구하면 나가실 수 있어요. 한 달 전에는 알려 주세요.'),next:()=>['back']},
  back:{step:4,when:()=>true,q:()=>T('이사 나갈 때 보증금은 언제 돌려받나요?'),a:()=>T('나가시는 날 방을 같이 확인하고 바로 돌려드려요.'),next:()=>['leave']}
};
// 이 매물에 맞는 질문인지. 매물 정보에 이미 적힌 것(세탁기가 있는 방의 세탁기 질문)은 권하지도, AI에 알리지도 않음
const fitsHome=(a,o)=>!a.when||a.when(o);
// 이 매물의 정보와 준비된 답(한국어). AI 예시 집주인이 이것만 보고 답해 앞뒤가 맞음
const inqFacts=o=>[`${o.town}, 방 ${o.rooms}개, ${o.area}㎡, ${o.floor?`${o.floor}층 / 전체 ${o.top}층`:'반지하'}, ${o.year}년에 지음`,
  `월세 ${o.rent}만원, 보증금 ${o.dep}만원, ${o.fee?`관리비 ${o.fee}만원`:'관리비 없음'}`,
  `요금 포함: ${o.bills.map(b=>BILL[b]).join(', ')||'없음'}. 따로 냄: ${Object.keys(BILL).filter(b=>!o.bills.includes(b)).map(b=>BILL[b]).join(', ')||'없음'}`,
  `입주: ${o.from<=today()?'바로 가능':o.from+'부터'}, 최소 계약 ${o.stay}개월, 난방: ${HEAT[o.heat]}, ${FACE[o.face]}`,
  `있는 것: ${Object.keys(YES).filter(k=>o.has.includes(k)).map(k=>YES[k][0]).join(', ')||'없음'}`,
  ...Object.values(ASKS).filter(a=>!a.deal&&fitsHome(a,o)).map(a=>`${inqKo(a.q(o))} → ${inqKo(a.a(o))}`)];

// 대화는 이 탭에만 둠. {매물 번호: [{by: me | host, id | ko, t, l, next}]}. 준비된 글은 k, v, AI가 만든 글은 ko와 번역 t(언어 l)
const INQ='gj-inquiry';
let talks={};try{talks=JSON.parse(sessionStorage[INQ]||'{}')||{}}catch{}
const keepTalks=()=>{try{sessionStorage[INQ]=JSON.stringify(talks)}catch{};const b=$('#sheet .askhost');if(b&&inqHome)b.textContent=tr(hostText(inqHome))};
const koOf=m=>m.k?inqKo(m):m.ko,myOf=m=>m.k?inqTr(m):m.l===lang&&m.t||m.ko;
// 다음에 물어볼 질문: 마지막 답에 이어지는 것 먼저, 그다음 확인한 계약서에서 나온 것(contract.js), 그다음 지금 단계에서 안 물은 것, 다음 단계들, 건너뛴 앞 단계 순서. 이미 물은 것은 뺌. [화면에 적을 글, 한국어, 준비된 질문의 이름]
function suggest(o){
  const L=talks[o.id]||[],done=new Set(L.flatMap(m=>[m.id,ASKS[m.id]?.covers])),last=L.at(-1),said=new Set(L.map(koOf)),out=[];
  if(last?.next?.ko&&!said.has(last.next.ko)&&(lang==='ko'||last.next.l===lang))out.push([lang==='ko'?last.next.ko:last.next.t,last.next.ko]);
  const now=ASKS[L.findLast(m=>ASKS[m.id])?.id]?.step||1,turn=k=>(ASKS[k].step-now+4)%4;
  const ids=[...(last?.by==='host'&&ASKS[last.of]?.next(o)||[]),...dealAsks(o),...Object.keys(ASKS).filter(k=>ASKS[k].when?.(o)).sort((a,b)=>turn(a)-turn(b))];
  [...new Set(ids)].filter(k=>!done.has(k)&&fitsHome(ASKS[k],o)).forEach(k=>{const q=ASKS[k].q(o);out.push([inqTr(q),inqKo(q),k])});
  return out;
}

const inq=el('dialog');inq.id='inq';inq.setAttribute('aria-labelledby','inqT');document.body.append(inq);
// 실제 매물의 문의가 막힌 까닭(message.sql, owner.sql)
const NOSEND={gone:'지금은 문의할 수 없는 방입니다. 계약됐거나 내린 방입니다.',mine:'내가 올린 방입니다.',dm_closed:'메시지를 받지 않는 사람입니다.',dm_off:'내 프로필에서 메시지 받기를 켜면 보낼 수 있습니다.',dm_limit:'오늘 새로 보낼 수 있는 사람 수를 다 썼습니다. 내일 다시 보내 주세요.',dm_fast:'너무 빨리 보내고 있습니다. 1분 뒤에 다시 해 주세요.',body:'글이 너무 깁니다. 조금 줄여 주세요.'};
const coarse=matchMedia('(hover:none),(pointer:coarse)');
let inqHome=null,inqRun=0;
const hostOf=o=>o.real?.office||tr({owner:['집주인','예시 집주인'],agent:['공인중개사','예시 공인중개사']}[o.by][o.real?0:1]);
// 실제 매물의 대화는 알림 > 메시지에서 이어 감. hashchange로 화면이 한 번 더 바뀌어 대화가 닫히지 않게 주소는 pushState로 바꿈
async function openTalk(id){inq.close();if(location.hash!=='#alerts'){history.pushState(null,'','#alerts');route()}const w=await inTown().catch(()=>{});for(let i=0;i<20&&$('#town')?.hidden;i++)await new Promise(r=>setTimeout(r,20));w?.goTalk(id)}
// 매물 상세의 단추. 실제 매물에 이미 문의했으면(같은 계정) 답장까지 보이는 메시지 화면을 바로 엶
function askOpen(o){const to=o.real&&talks[o.id]?.findLast(m=>m.to&&m.who===whoIs()?.id)?.to;to?openTalk(to):askHost(o)}
function askHost(o){
  inqHome=o;const real=!!o.real;
  const top=el('header'),name=el('div','who0'),h=el('h2','',hostOf(o));h.id='inqT';
  const shut=el('button','shut','×');shut.type='button';shut.setAttribute('aria-label',tr('닫기'));shut.onclick=()=>inq.close();
  name.append(h);if(!real)name.append(el('span','fake',tr('예시')));top.append(name,shut);
  const card=el('div','card0');card.append(el('b','',titleOf(o)),el('span','',tr`월세 ${won(o.rent)}`+' · '+tr('보증금')+' '+won(o.dep)+' · '+tr('관리비')+' '+(o.fee?won(o.fee):tr('없음'))));
  // 알림 > 메시지에서 열었으면 매물로 가는 길을 둠
  if(document.body.dataset.page!=='map'){const b=el('button','to0',tr('이 매물 보기')+' ›');b.type='button';b.onclick=()=>{inq.close();openHome(o.id,'alerts')};card.append(b)}
  const log=el('div','log0'),list=el('div');list.setAttribute('role','log');
  log.append(el('p',real?'note0 real0':'note0',real?tr('이 방을 올린 사람에게 메시지로 보냅니다. 닉네임이 함께 보이고, 답장은 알림의 메시지로 옵니다.')+' '+tr(lang==='ko'?'여권 번호 같은 개인정보는 적지 마세요.':'직접 쓴 글은 번역하려고 Google Gemini에 보냅니다. 여권 번호 같은 개인정보는 적지 마세요.'):tr('실제 집주인이나 공인중개사가 아니라 예시로 만든 답입니다. 적은 글은 누구에게도 전달되지 않고, 답은 실제 계약 조건이 아닙니다.')+' '+tr('직접 쓴 글은 번역하고 답하려고 Google Gemini에 보냅니다. 여권 번호 같은 개인정보는 적지 마세요.')),list);
  const picks=el('div','picks0'),form=el('form'),box=el('div','box0'),ta=el('textarea'),gh=el('div','gh0'),tab=el('button','tab0'),go=el('button','go0'),prev=el('p','ko0'),msg=el('div','msg0');
  picks.setAttribute('role','group');picks.setAttribute('aria-label',tr('물어볼 만한 질문'));
  ta.rows=1;ta.maxLength=300;ta.autocomplete='off';ta.enterKeyHint='send';ta.setAttribute('aria-label',tr('문의할 글'));
  tab.type='button';tab.tabIndex=-1;msg.setAttribute('role','status');prev.setAttribute('aria-live','polite');
  const pin=pinBar(()=>paint(),s=>tell(s),()=>ta.focus());pin.plus.hidden=real; // 실제 매물의 문의에는 글만 보냄
  box.append(pin.plus,ta,gh,go);form.append(pin.menu,pin.tray,prev,box,msg);
  inq.replaceChildren(top,card,log,picks,form);
  // draft: 지금 적은 글의 한국어 {text, ko, id, check}. 없으면 먼저 한국어로 바꿔야 보낼 수 있음
  let draft=null,busy=false,hush=false;
  const talk=()=>talks[o.id]||[],known=s=>suggest(o).find(q=>q[0]===s);
  const mine=()=>{const s=ta.value.trim();if(!s)return null;const q=known(s);return q?{text:s,ko:q[1],id:q[2]}:lang==='ko'?{text:s,ko:s}:draft?.text===s?draft:null};
  const tell=(text,login)=>{msg.replaceChildren();if(!text)return;msg.append(el('span','',text));if(login){const b=el('button','',tr('로그인하기'));b.type='button';b.onclick=()=>{inq.close();askLogin('','',real?tr('문의하려면 로그인하세요'):'')};msg.append(b)}};
  function paint(){
    const s=ta.value.trim(),d=mine(),tip=suggest(o)[0],F=pin.files().length;pin.lock(busy);
    gh.hidden=!!ta.value||!tip||hush||busy||F>0;
    // 회색 글씨가 보일 때는 그 줄 수에 맞춰 칸이 늘어남(inquiry.css의 .box0)
    ta.style.height='auto';ta.style.height=gh.hidden?Math.min(ta.scrollHeight,120)+'px':'';
    if(!gh.hidden){gh.replaceChildren(el('span','',tip[0]),' ',tab);tab.textContent=coarse.matches?tr('눌러서 넣기'):'Tab';tab.setAttribute('aria-label',tr`추천 질문 넣기: ${tip[0]}`)}
    ta.placeholder=gh.hidden&&!ta.value?tr(F?'함께 보낼 말 (안 적어도 됩니다)':'궁금한 것을 적어 주세요'):'';
    prev.hidden=lang==='ko'||!d;prev.replaceChildren();
    if(!prev.hidden){const k=el('span','',d.ko);k.lang='ko';prev.append(el('b','',tr('한국어로 이렇게 보냅니다')),k);if(d.check)prev.append(el('em','',tr('금액이 맞는지 확인해 주세요.')))}
    go.textContent=s&&!d?tr('한국어로 바꾸기'):tr('보내기');go.disabled=busy||pin.wait()||!s&&!F;ta.readOnly=busy;
    // 첫 질문은 회색 글씨로 보이므로 단추에는 그다음 세 개
    picks.replaceChildren(...(busy?[]:suggest(o).slice(hush?0:1,hush?3:4)).map(q=>{const b=el('button','',q[0]);b.type='button';b.onclick=()=>fill(q[0]);return b}));
  }
  const fill=s=>{ta.value=s;tell('');paint();ta.focus();ta.setSelectionRange(s.length,s.length)};
  function bubbles(wait){
    list.replaceChildren(...talk().flatMap(m=>{
      const b=el('div','m0 '+m.by),t=myOf(m),k=koOf(m);b.append(el('small','sr0',m.by==='me'?tr('나'):hostOf(o)));
      const p=el('p','',t);b.append(p);if(t===k)p.lang='ko';
      if(m.files){p.replaceWith(sentRow(m));return[b,dealCard(o,m,()=>{paint();bubbles()})]} // 내가 넣은 파일
      if(lang!=='ko'){if(t!==k){const x=el('p','orig',k);x.lang='ko';b.append(x)}else if(!/^[\x00-\x7f]*$/.test(k))b.append(el('small','',tr('번역하지 못해 한국어 원문만 보여 드립니다.')))}
      return ASKS[m.of]?.doc?[b,dealCard(o,m,()=>{paint();bubbles()})]:b; // 계약서를 보낸 말 아래에 사진과 확인 결과
    }));
    const sent=real&&talk().at(-1)?.to;if(sent){const b=el('button','talk0',tr('보냈습니다. 대화 보기')+' ›');b.type='button';b.onclick=()=>openTalk(sent);list.append(b,...msgAsk())}
    if(wait)list.append(el('p','wait0',tr('답장을 쓰는 중입니다…')));
    log.scrollTop=log.scrollHeight;
  }
  const say=m=>{(talks[o.id]||=[]).push({...m,at:Date.now()});if(talks[o.id].length>60)talks[o.id].splice(0,talks[o.id].length-60);keepTalks()};
  const why=s=>tr({401:'로그인이 끊겼습니다. 다시 로그인해 주세요.',429:'지금 질문이 많습니다. 1분 뒤에 다시 해 주세요.'}[s]||'지금은 AI를 쓸 수 없습니다. 위의 추천 질문은 바로 보낼 수 있습니다.');
  // AI를 부름. 실패하면 {bad: 상태 번호}
  const call=async body=>{try{const r=await askAI('api/inquiry',body,22000);return r.ok?await r.json():{bad:r.status}}catch{return{bad:1}}};
  // 넣어 둔 파일을 대화에 올림. 내용은 메모리에만 두고 대화에는 이름만 적음
  const putFiles=()=>{const F=pin.take();if(!F.length)return;const fid=Date.now()+'-'+sentFiles.size;sentFiles.set(fid,F);say({by:'me',fid,files:F.map(({name,pdf})=>({name,pdf})),...T('파일을 보냈습니다.')})};
  async function send(){
    const s=ta.value.trim();if(busy||pin.wait()||!s&&!pin.files().length)return;
    const d=mine(),id=++inqRun,gone=()=>id!==inqRun||inqHome!==o;
    if(real&&!signedIn())return tell(tr('문의는 Google로 로그인하면 보낼 수 있습니다.'),true);
    if(!s){ // 파일만 보냄
      busy=true;tell('');putFiles();paint();bubbles(true);await new Promise(r=>setTimeout(r,700));say({by:'host',...T('파일을 받았어요. 확인해 보고 알려 드릴게요.')});
      if(gone())return;busy=hush=false;paint();bubbles();return ta.focus();
    }
    if(!d?.id&&!signedIn())return tell(tr('직접 쓴 글은 로그인하면 보낼 수 있습니다. 추천 질문은 로그인하지 않아도 됩니다.'),true);
    tell('');
    if(!d){ // 먼저 한국어로 바꿔 보여 주고, 확인한 뒤 다시 눌러야 보냄
      busy=true;paint();tell(tr('한국어로 바꾸는 중입니다…'));const r=await call({draft:s});if(gone())return;
      busy=false;tell(r.bad?why(r.bad):'',r.bad===401);if(!r.bad)draft={text:s,ko:r.ko,check:r.check};paint();return ta.focus();
    }
    if(real){
      busy=true;paint();tell(tr('보내는 중입니다…'));
      const r=await inTown().then(w=>w.askListing(o.id,d.ko)).catch(()=>({bad:''}));
      if(r.to)say({by:'me',to:r.to,who:whoIs()?.id,...(d.id?{id:d.id,...ASKS[d.id].q(o)}:{ko:d.ko,t:d.text,l:lang})});
      if(gone())return;
      busy=false;tell(r.to?'':tr(NOSEND[r.bad]||'보내지 못했습니다. 잠시 뒤 다시 해 주세요.'));if(r.to){ta.value='';draft=null;hush=false}
      paint();bubbles();return ta.focus();
    }
    const before=talk().slice(-12).map(m=>({by:m.by==='me'?'student':'host',text:koOf(m)}));
    busy=true;
    if(d.id){
      putFiles();say({by:'me',id:d.id,...ASKS[d.id].q(o)});ta.value='';paint();bubbles(true);
      await new Promise(r=>setTimeout(r,700));
      say({by:'host',of:d.id,...ASKS[d.id].a(o)}); // 창을 닫아도 답은 남김
    }else{
      tell(tr('답장을 기다리는 중입니다…'));paint();
      const r=await call({by:o.by,home:inqFacts(o),log:before,text:d.ko,to:lang});
      if(r.bad){if(gone())return;busy=false;tell(why(r.bad),r.bad===401);return paint()} // 적은 글은 칸에 그대로 둠
      putFiles();say({by:'me',ko:d.ko,t:d.text,l:lang});
      say(r.reply?{by:'host',ko:r.reply,t:r.out,l:lang,next:r.next?{ko:r.next,t:r.nextOut,l:lang}:undefined}:{by:'host',...T('확인해 보고 알려 드릴게요.')});
      if(!gone()){ta.value='';draft=null}
    }
    if(gone())return;
    busy=hush=false;tell('');paint();bubbles();ta.focus();
  }
  form.onsubmit=e=>{e.preventDefault();send()};
  // 추천 질문은 Tab 키나 Tab 표시를 눌렀을 때만 들어감. 회색 문장을 누르면 빈 칸에 커서만 놓임
  tab.onclick=()=>{const q=suggest(o)[0];if(q)fill(q[0])};
  ta.oninput=()=>{hush=false;tell('');paint()};
  ta.onkeydown=e=>{
    if(e.isComposing)return;
    // Tab은 회색 글씨가 보일 때만 씀. 넣은 뒤나 Esc로 숨긴 뒤에는 보통처럼 다음 단추로 감
    if(e.key==='Tab'&&!e.shiftKey&&!gh.hidden){e.preventDefault();tab.onclick()}
    else if(e.key==='Escape'&&!gh.hidden){e.preventDefault();e.stopPropagation();hush=true;paint()}
    else if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}
  };
  // 붙여넣기와 끌어다 놓기로도 넣음. 메뉴는 밖을 누르거나 Esc로 닫음
  ta.onpaste=e=>{const F=[...e.clipboardData.files];if(F.length){e.preventDefault();if(!real)pin.add(F)}};
  inq.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()};
  inq.ondrop=e=>{if(e.dataTransfer.files.length){e.preventDefault();if(!real)pin.add([...e.dataTransfer.files])}};
  inq.onpointerdown=e=>{if(!pin.menu.contains(e.target)&&!pin.plus.contains(e.target))pin.show(false)};
  form.onkeydown=e=>{if(e.key==='Escape'&&!pin.menu.hidden){e.preventDefault();e.stopPropagation();pin.show(false);pin.plus.focus()}};
  inq.repaint=()=>{if(real)bubbles()}; // 메시지 알림을 켜거나 미뤘을 때(alert.js)
  if(!inq.open)inq.showModal();
  paint();bubbles();ta.focus(); // 추천 단추를 먼저 그려야 대화가 맨 아래까지 내려감
}
// 닫으면 매물 상세의 단추로 돌아감. 대화가 있으면 단추 이름이 바뀜(keepTalks)
inq.addEventListener('close',()=>{if(inq.open)return;inqRun++;const o=inqHome;inqHome=null;const b=$('#sheet .askhost');if(!o)return;if(document.body.dataset.page==='alerts'){redrawTown();$('#town')?.contentDocument.querySelector(`[data-ask="${o.id}"]`)?.focus()}else if(b&&opened()===o)b.focus()});
inq.addEventListener('click',e=>{if(e.target===inq)inq.close()});
// 예시 매물에 문의한 대화. 알림 > 메시지에 '예시'로 섞어 보여 줌(fit.js). 실제 매물의 대화는 이미 메시지에 있어 뺌
window.askedTalks=()=>broker?[]:Object.entries(talks).map(([id,L])=>{
  const o=(window.HOMES||[]).find(o=>o.id===+id),m=L.at(-1);
  return o&&!o.real&&!barred(o)&&m&&{id:o.id,at:m.at||0,name:hostOf(o),demo:tr('예시'),home:titleOf(o),mine:m.by==='me',text:myOf(m)};
}).filter(Boolean).sort((a,b)=>b.at-a.at);
window.openAsk=id=>{const o=(window.HOMES||[]).find(o=>o.id===id);if(o)askHost(o)};
const hostText=o=>talks[o.id]?.length?'문의한 대화 보기':'이 방 문의하기';
