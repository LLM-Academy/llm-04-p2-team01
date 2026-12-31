// 계약서 확인. 대화(inquiry.js)로 보낸 예시 계약서 사진을 번역하고, 매물 정보나 집주인의 말과 다른 점을 짚어 줌
// 로그인한 사람은 AI(api/contract.js)가 사진을 읽고, 아니면 준비한 예시 결과를 보여 줌. 금액과 기간은 AI가 아니라 여기서 비교함
// 한국어가 아닌 화면에서는 계약서 전체를 번역한 이미지를 먼저 보여 줌. 맨 아래에 상담받을 곳을 안내함
// 학생이 직접 넣은 계약서(attach.js, m.files)도 같은 방법으로 확인함. 이때는 예시 결과를 보여 주지 않고 AI가 읽은 것만 보여 줌
// 계약이 안전한지는 판단하지 않음
const DAY=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
// 이 매물의 예시 계약서. 확인할 것이 하나는 있게 일부러 매물이나 집주인의 말과 다르게 적음. 단위는 만원
function paper(o){
  const from=o.from>today()?o.from:today(),end=new Date(from+'T00:00');end.setMonth(end.getMonth()+o.stay);end.setDate(end.getDate()-1);
  return{rent:o.rent,dep:o.dep,fee:o.fee+(dice(o,21,3)?2:0),months:o.stay,from,to:DAY(end),terms:[
    {topic:'repair',...T('보일러와 가전이 고장 나면 임차인이 수리한다.')},
    ...dice(o,22,2)?[{topic:'leave',...T('계약 기간이 끝나기 전에 나가려면 두 달 전에 알려야 한다.')}]:[],
    ...dice(o,23,2)?[{topic:'clean',...T('나갈 때 청소비 {0}을 낸다.',{m:5+dice(o,24,3)})}]:[],
    {topic:'back',...T('보증금은 나가는 날 방을 확인한 뒤 돌려준다.')}]};
}
const cleanFee=o=>paper(o).terms.find(t=>t.topic==='clean')?.v[0]||{m:5};
// 계약서에 대한 질문. deal: 계약서를 받은 뒤에만 나옴, covers: 이걸 물으면 다시 권하지 않을 질문
Object.assign(ASKS,{
  sign:{step:3,deal:true,doc:true,when:()=>true,q:()=>T('계약서를 먼저 볼 수 있나요?'),a:()=>T('네, 계약서 사진을 보내 드려요. 서명하기 전에 확인해 주세요.'),next:()=>[]},
  dFee:{step:3,deal:true,q:o=>o.fee?T('매물에는 관리비가 {0}인데 계약서에는 {1}이에요. 왜 달라요?',{m:o.fee},{m:paper(o).fee}):T('매물에는 관리비가 없는데 계약서에는 {0}이에요. 왜 달라요?',{m:paper(o).fee}),
    a:o=>dice(o,25,2)?T('제가 잘못 적었어요. 매물에 적힌 대로 고쳐 드릴게요.'):T('관리비가 올랐어요. 계약서에 적힌 금액이 맞아요.'),next:()=>[]},
  dFix:{step:3,deal:true,covers:'fix',q:()=>T('가전이 고장 나면 제가 고쳐야 한다고 적혀 있어요. 바꿀 수 있나요?'),a:()=>T('네, 오래돼서 고장 난 것은 집주인이 고친다고 바꿔 적을게요.'),next:()=>[]},
  dLeave:{step:3,deal:true,covers:'leave',q:()=>T('나가기 두 달 전에 알려야 한다고 적혀 있어요. 한 달 전으로 바꿀 수 있나요?'),a:()=>T('네, 한 달 전으로 고쳐 드릴게요.'),next:()=>[]},
  dClean:{step:3,deal:true,q:o=>T('나갈 때 청소비 {0}은 꼭 내야 하나요?',cleanFee(o)),a:o=>dice(o,26,2)?T('방을 깨끗이 비우고 나가시면 안 받을게요. 계약서에도 적어 둘게요.'):T('네, 나가실 때 모두 내는 돈이에요.'),next:()=>[]}
});
const TOPIC={repair:['fix','dFix'],leave:['leave','dLeave'],clean:[null,'dClean'],back:['back',null]};

// 계약서 사진. 실제 문서로 잘못 보지 않게 '예시'를 크게 적고, 이름·주소·계좌는 넣지 않음
const shots={};
function paperShot(o){
  if(shots[o.id])return shots[o.id];
  const P=paper(o),c=el('canvas'),g=c.getContext('2d'),F=(n,b)=>g.font=`${b?700:400} ${n}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
  c.width=900;c.height=1180;g.fillStyle='#8c7b69';g.fillRect(0,0,900,1180);
  g.translate(450,590);g.rotate(-.012);g.translate(-450,-590);g.shadowColor='#0008';g.shadowBlur=22;g.fillStyle='#fdfcf8';g.fillRect(40,40,820,1100);g.shadowColor='transparent';
  g.save();g.translate(450,640);g.rotate(-.5);g.textAlign='center';g.fillStyle='#c0392b1c';F(230,1);g.fillText('예시',0,80);g.restore();
  g.fillStyle='#1b1b1b';g.textAlign='center';F(42,1);g.fillText('임대차 계약서',450,125);F(19);g.fillStyle='#8a2b1f';g.fillText('시험용으로 만든 예시입니다. 효력이 없습니다.',450,162);
  g.textAlign='left';g.fillStyle='#1b1b1b';g.strokeStyle='#555';g.lineWidth=1.5;
  const money=m=>m?`${(m*1e4).toLocaleString('ko')}원`:'없음';let y=195;
  for(const [k,v] of [['소재지',`광주 ${o.town} (예시)`],['보증금',money(P.dep)],['월세',P.rent?`매달 ${money(P.rent)}`:'없음'],['관리비',P.fee?`매달 ${money(P.fee)}`:'없음'],['계약 기간',`${P.from} ~ ${P.to} (${P.months}개월)`]]){
    g.strokeRect(80,y,740,62);g.strokeRect(80,y,170,62);F(25,1);g.fillText(k,100,y+40);F(25);g.fillText(v,272,y+40);y+=62;
  }
  y+=60;F(29,1);g.fillText('특약 사항',80,y);y+=16;F(25);
  P.terms.forEach((t,i)=>{let s=`${i+1}. `;y+=38;for(const w of inqKo(t).split(' ')){if(g.measureText(s+w).width>725){g.fillText(s,80,y);y+=36;s='    '}s+=w+' '}g.fillText(s,80,y);y+=6});
  F(25);g.fillText('임대인: 예시 집주인 (서명 전)',80,1010);g.fillText('임차인: ____________ (서명 전)',80,1058);
  return shots[o.id]=c.toDataURL('image/jpeg',.85);
}

// 번역한 계약서 이미지. 휴대폰에서도 읽히게 원본보다 좁고 글씨를 크게 그림. 참고용이라는 말을 이미지 안에 넣음 → {src,w,h,text}
const outs={};
function outShot(o,m){
  const P=paper(o),ai=m.check?.ai,R=ai||P,key=[o.id,lang,!!m.files,JSON.stringify(ai||0)].join();
  if(outs[key])return outs[key];
  const money=v=>v===null?tr('못 읽었습니다'):v?'₩'+(v*1e4).toLocaleString('en'):tr('없음'),per=v=>v?tr`매달 ${money(v)}`:money(v),say=t=>t.out||t.ko;
  const when=R.from&&R.to?`${R.from} ~ ${R.to}`+(R.months?` (${tr`${R.months}개월`})`:''):tr('못 읽었습니다');
  const rows=[[tr('소재지'),ai?ai.place?say(ai.place):tr('못 읽었습니다'):`광주 ${o.town} (${tr('예시')})`],[tr('보증금'),money(R.dep)],[tr('월세'),per(R.rent)],[tr('관리비'),per(R.fee)],[tr('계약 기간'),when]];
  const terms=R.terms.map((t,i)=>`${i+1}. ${ai?say(t):inqTr(t).replace(/₩(\d+)K/g,(_,n)=>'₩'+(n*1e3).toLocaleString('en'))}`),rest=ai?(ai.rest||[]).map(say):[tr('시험용으로 만든 예시입니다. 효력이 없습니다.'),tr('임대인: 예시 집주인 (서명 전)'),tr('임차인: ____________ (서명 전)')];
  const note=tr('이 번역본은 참고용으로만 사용하세요. 계약하기 전에 한국어 원문을 확인하세요.');
  const W=640,c=el('canvas'),g=c.getContext('2d'),F=(n,b)=>g.font=`${b?700:400} ${n}px "Segoe UI",Roboto,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif`;
  const wrap=(s,w)=>{const L=[''];for(let x of s.split(/\s+/)){if(L.at(-1)&&g.measureText(L.at(-1)+' '+x).width>w)L.push('');while(g.measureText(x).width>w){let n=x.length;while(n>1&&g.measureText(x.slice(0,n)).width>w)n--;L[L.length-1]=x.slice(0,n);L.push('');x=x.slice(n)}L[L.length-1]+=(L.at(-1)?' ':'')+x}return L};
  // 먼저 높이만 재고(on=false), 그 높이로 그림
  const draw=on=>{
    let y=0;const text=(L,x,h)=>{for(const s of L){y+=h;if(on)g.fillText(s,x,y-h*.28)}};
    const box=(L,fill,color)=>{const h=L.length*32+28;if(on){g.fillStyle=fill;g.fillRect(0,y,W,h);g.fillStyle=color}y+=12;text(L,28,32);y+=16};
    F(23,1);box(wrap(note,W-56),'#fff3d1','#4d3600');
    if(on)g.fillStyle='#1b1b1b';y+=18;F(33,1);text(wrap(tr('임대차 계약서'),W-56),28,44);y+=14;
    for(const [k,v] of rows){F(23,1);const a=wrap(k,154);F(24);const b=wrap(v,384),h=Math.max(a.length,b.length)*32+22,top=y;
      if(on){g.strokeStyle='#777';g.lineWidth=1.5;g.strokeRect(28,top,584,h);g.strokeRect(28,top,178,h)}
      y=top+10;F(23,1);text(a,40,32);y=top+10;F(24);text(b,218,32);y=top+h}
    y+=26;F(27,1);text([tr('특약 사항')],28,38);F(24);for(const t of terms){y+=8;text(wrap(t,W-56),28,33)}
    y+=26;F(21);if(on)g.fillStyle='#46535e';for(const t of rest){y+=4;text(wrap(t,W-56),28,30)}
    return Math.ceil(y+28);
  };
  const h=draw(false);c.width=W;c.height=h;g.fillStyle='#fdfcf8';g.fillRect(0,0,W,h);
  if(!m.files){g.save();g.translate(W/2,h/2+40);g.rotate(-.5);g.textAlign='center';g.fillStyle='#c0392b14';F(150,1);g.fillText(tr('예시'),0,50);g.restore()}draw(true);
  return outs[key]={src:c.toDataURL('image/png'),w:W,h,text:[note,tr('임대차 계약서'),...rows.map(r=>r.join(': ')),tr('특약 사항'),...terms,...rest].join('\n')};
}
// 상담받을 곳. 공식 안내에서 확인한 내용(2026-12-31). [이름, 전화, 설명, 공식 안내]
const HELP=[
  ['외국인을 위한 마을변호사','1345','집 계약도 무료로 법률 상담을 받을 수 있습니다. 통역도 연결해 줍니다. 평일 09:00~18:00, 통화료는 따로 나옵니다.','https://www.immigration.go.kr/immigration/1530/subview.do'],
  ['전남광주외국인주민지원센터','1644-3828','집과 생활에 대해 여러 언어로 상담합니다.','https://www.girc.or.kr/page/f_consultation.php'],
  ['대한법률구조공단','132','전화로 무료 법률 상담을 합니다.','https://www.hldcc.or.kr'],
  ['광주 주택임대차분쟁조정위원회','062-710-3430','보증금이나 수리 문제로 집주인과 의견이 다를 때 조정을 신청할 수 있습니다.','https://www.hldcc.or.kr/hp/dar/dispArrGuidanceDetail.do']];
// 제목을 눌러 접고 펴는 부분. 상담받을 곳(help0)만 처음에 접혀 있음. 접은 상태는 대화에 같이 적어 두어 화면을 다시 그려도 남음
function foldCard(m,k,title,...body){
  const d=el('details','fold0 '+k),s=el('summary'),open=()=>!(m.shut?.[k]??k==='help0');s.append(el('h3','',title));d.append(s,...body);d.open=open();
  d.ontoggle=()=>{if(d.open===open())return;(m.shut||={})[k]=!d.open;keepTalks()};return d;
}
function helpBox(m){
  const b=foldCard(m,'help0',tr('계약 전에 상담받아 보세요'));b.append(el('p','sub0',tr('계약 내용이 걱정되면 서명하기 전에 전화로 물어보세요.')));
  for(const [name,tel,text,url] of HELP){const d=el('div','hp0'),h=el('b','',tr(name)),t=el('a','tel0',tel),a=el('a','',tr('공식 안내'));t.href='tel:'+tel.replace(/-/g,'');a.href=tel==='1345'&&lang!=='ko'?'https://www.immigration.go.kr/immigration_eng/1858/subview.do':url;a.target='_blank';a.rel='noopener';d.append(h,t,el('span','',tr(text)),a);b.append(d)}
  return b;
}

// 읽은 계약서를 매물 정보, 집주인의 말과 비교함. rows: 금액과 기간, terms: 특약(kind: same 같음 | diff 다름 | ask 확인 필요 | new 새로 나옴 | plain), ask: 이어서 물어볼 질문
function compare(o,m){
  const P=paper(o),L=talks[o.id]||[],ai=m.check?.ai,R=ai||P;
  const rows=[['rent',R.rent,o.rent],['dep',R.dep,o.dep],['fee',R.fee,o.fee],['months',R.months,o.stay]].filter(r=>r[2]!==null).map(([k,here,home])=>({k,here,home,kind:here===null?'none':here===home?'same':'diff'}));
  const terms=R.terms.map(t=>{
    const base=ai?{ko:t.ko,text:lang==='ko'?t.ko:m.check.l===lang&&t.out||t.ko}:{ko:inqKo(t),text:inqTr(t)},unsaid=t.topic==='clean'?'new':TOPIC[t.topic]?.[1]?'ask':'plain';
    // 집주인의 말: AI가 고른 말이거나(실제 대화에 있는 것만), 준비한 결과면 같은 내용을 물었을 때의 답
    const said=ai?L.find(x=>x.by==='host'&&koOf(x)===t.said):L.find(x=>x.of&&x.of===TOPIC[t.topic]?.[0]);
    return{...base,topic:t.topic,said,kind:!said?unsaid:(ai?t.agrees:t.topic==='back')?'same':'diff'};
  });
  const open=t=>['diff','ask','new'].includes(t.kind),has=k=>P.terms.some(t=>t.topic===k);
  const ask=m.files?[]:[...rows[2].kind==='diff'&&R.fee===P.fee?['dFee']:[],...terms.filter(t=>open(t)&&has(t.topic)).map(t=>TOPIC[t.topic][1]).filter(Boolean)];
  return{rows,terms,open,ask,count:rows.filter(r=>r.kind!=='same').length+terms.filter(open).length};
}
// 확인한 계약서가 있으면 이어서 물어볼 질문의 이름(inquiry.js의 suggest가 씀)
const dealAsks=o=>{const m=(talks[o.id]||[]).find(m=>ASKS[m.of]?.doc&&m.check);return m?compare(o,m).ask:[]};

const pic=el('dialog');pic.id='pic0';document.body.append(pic);pic.onclick=()=>pic.close();
function showPic(src,alt=tr('예시 계약서'),name=tr('예시 계약서')){const i=el('img'),b=el('button','shut','×');i.src=src;i.alt=alt;b.type='button';b.setAttribute('aria-label',tr('닫기'));pic.replaceChildren(b,i);pic.setAttribute('aria-label',name);pic.showModal()}
const dealBusy=new WeakSet(); // 지금 읽는 중인 계약서
// 집주인이 보낸 사진과 확인 단추, 확인한 결과. again: 대화를 다시 그림
function dealCard(o,m,again){
  const own=!!m.files,F=own?sentFiles.get(m.fid)?.map(f=>f.src):[paperShot(o)],at=(talks[o.id]||[]).indexOf(m),box=el('div','deal0');box.dataset.at=at;
  if(!own){const src=F[0],shot=el('button','shot0'),img=el('img');img.src=src;img.alt=tr('예시 계약서');img.width=900;img.height=1180;shot.type='button';shot.setAttribute('aria-label',tr('예시 계약서 크게 보기'));shot.append(img,el('span','',tr('크게 보기')));shot.onclick=()=>showPic(src);box.append(shot)}
  const wait=dealBusy.has(m),go=el('button','read0',wait?tr('계약서를 읽는 중입니다…'):m.check?tr('다시 확인하기'):tr(own?'계약서 번역하고 확인하기':'계약서 확인하기'));go.type='button';go.disabled=wait;
  go.onclick=async()=>{
    if(!signedIn()&&!own)m.check={};
    else{
      dealBusy.add(m);again();
      const said=(talks[o.id]||[]).filter(x=>x.by==='host'&&x!==m).slice(-20).map(koOf),l=lang;let c;
      try{const r=await askAI('api/contract',{files:F,said,to:l},own?58000:35000);c=r.ok?{ai:await r.json(),l}:{bad:r.status}}catch{c={bad:1}}
      dealBusy.delete(m);if(!talks[o.id]?.includes(m))return;m.check=c;
    }
    keepTalks();if(inqHome===o){again();const r=inq.querySelector(`.deal0[data-at="${at}"] .res0`),g=inq.querySelector('.log0');if(r)g.scrollTop+=r.getBoundingClientRect().top-g.getBoundingClientRect().top} // scrollIntoView는 창 전체를 밀어 제목이 사라져서 대화 칸만 움직임
  };
  if(own){
    const done=m.check?.ai,note=s=>box.append(el('p','sub0',s));
    if(!done||m.check.l!==lang||wait){
      if(!F)note(tr('새로고침해서 파일 내용이 지워졌습니다. 확인하려면 다시 넣어 주세요.'));
      else if(!signedIn()&&!wait){const b=el('button','read0',tr('로그인하기'));b.type='button';b.onclick=()=>{inq.close();askLogin('')};box.append(b);note(tr('계약서 확인은 로그인해야 쓸 수 있습니다. 로그인한 뒤 파일을 다시 넣어 주세요.'))}
      else{box.append(go);note(m.check?.bad?tr({401:'로그인이 끊겼습니다. 다시 로그인해 주세요.',422:'계약서 내용을 찾지 못했습니다. 글자가 잘 보이는 계약서를 넣어 주세요.',429:'지금 질문이 많습니다. 1분 뒤에 다시 해 주세요.'}[m.check.bad]||'지금은 AI가 파일을 읽을 수 없습니다. 잠시 뒤 다시 해 주세요.'):tr('계약서라면 누르세요. 파일을 Google Gemini에 보내 읽고, 우리 서버에는 저장하지 않습니다.'))}
    }
    if(!done)return box;
  }else if(!m.check||m.check.bad||m.check.l&&m.check.l!==lang||wait||!m.check.ai&&signedIn())box.append(go);
  if(!m.check){box.append(el('p','sub0',signedIn()?tr('누르면 이 예시 사진을 Google Gemini에 보내 읽습니다.'):tr('로그인하면 AI가 사진을 직접 읽습니다. 지금은 준비한 예시 결과를 보여 드립니다.')));return box}
  const C=compare(o,m),res=el('div','res0'),ai=!!m.check.ai,NAME={rent:'월세',dep:'보증금',fee:'관리비',months:'계약 기간'},TAG={diff:'다릅니다',ask:'확인 필요',new:'새로 나왔습니다',same:'같습니다',none:'못 읽었습니다'};
  const amount=(k,v)=>k==='months'?tr`${v}개월`:v?won(v):tr('없음');
  // 전체 번역을 먼저 보여 줌. 한국어 화면은 원본이 한국어라 필요 없음. AI가 다른 언어로 번역한 결과면 다시 확인할 때까지 뺌
  if(lang!=='ko'&&(!ai||m.check.l===lang)){const t=outShot(o,m),b=el('button','out0'),i=el('img');i.src=t.src;i.width=t.w;i.height=t.h;i.alt=t.text;b.type='button';b.append(i,el('span','',tr('크게 보기')));b.onclick=()=>showPic(t.src,t.text);res.append(foldCard(m,'copy0',tr('번역한 계약서'),b))}
  if(m.check.ai?.cut)res.append(el('p','sub0',tr('내용이 길어 일부가 빠졌습니다. 한국어 원문을 꼭 확인하세요.')));
  const chk=foldCard(m,'chk0',C.count?tr`확인할 것 ${C.count}개`:tr('다른 점을 찾지 못했습니다'));res.append(chk);
  chk.append(el('p','sub0',ai?tr(own?'AI가 파일을 읽은 결과입니다. 틀릴 수 있습니다.':'AI가 사진을 읽은 결과입니다. 틀릴 수 있습니다.'):m.check.bad?tr('지금은 AI가 사진을 읽을 수 없어 준비한 예시 결과를 보여 드립니다.'):tr('AI가 읽은 것이 아니라 준비한 예시 결과입니다.')));
  const item=(kind,name,...lines)=>{const d=el('div','it0 '+kind),h=el('b','',name);if(TAG[kind])h.append(' ',el('i','',tr(TAG[kind])));d.append(h,...lines);return d};
  const row=r=>item(r.kind,tr(NAME[r.k]),r.kind==='none'?el('span','',tr(own?'파일에서 읽지 못했습니다. 직접 확인해 주세요.':'사진에서 읽지 못했습니다. 직접 확인해 주세요.')):el('span','',r.kind==='same'?amount(r.k,r.here):tr`계약서 ${amount(r.k,r.here)} · 매물 ${amount(r.k,r.home)}`));
  const term=t=>{
    const L=[];if(t.text!==t.ko){const k=el('span','orig0',t.ko);k.lang='ko';L.push(k)}else if(lang!=='ko')L.push(el('span','orig0',tr('번역하지 못해 한국어 원문만 보여 드립니다.')));
    if(t.kind==='diff')L.push(el('span','said0',tr`대화에서 들은 말: ${myOf(t.said)}`));
    if(t.kind==='ask'||t.kind==='new')L.push(el('span','said0',tr('아직 대화에서 이야기하지 않은 내용입니다.')));
    return item(t.kind,t.text,...L);
  };
  const other=t=>!C.open(t);
  if(C.count)chk.append(...C.rows.filter(r=>r.kind!=='same').map(row),...C.terms.filter(C.open).map(term));
  if(C.ask.length)chk.append(el('p','sub0',tr('물어볼 질문을 아래 칸에 회색 글씨로 넣어 두었습니다.')));
  const more=el('details','more0');more.append(el('summary','',tr('나머지 내용')),...C.rows.filter(r=>r.kind==='same').map(row),...C.terms.filter(other).map(term));
  chk.append(more);res.append(el('p','sub0',tr('번역과 비교만 해 드립니다. 계약이 안전한지는 판단하지 않고, 법률 상담이 아닙니다. 서명하기 전에 한국어 원문을 확인하세요.')),helpBox(m));
  box.append(res);return box;
}
