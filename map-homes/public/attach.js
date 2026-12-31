// 문의 대화(inquiry.js)에 사진과 PDF 넣기. 입력칸 옆의 + 단추, 붙여넣기, 끌어다 놓기로 넣음
// 넣은 파일은 이 화면의 메모리에만 둠(sentFiles). 새로고침하면 사라지고, 계약서 확인을 눌렀을 때만 AI로 보냄(contract.js)
// 사진 줄이기(shrunk)와 파일 읽기(dataOf)는 chat.js와 같이 씀
const PINMAX=4,PINPDF=3,PINSUM=4.2e6; // 한 번에 넣는 개수, PDF 크기(MB), 모두 합친 글자 수(서버가 한 번에 받는 크기 4.5MB보다 작게)
const sentFiles=new Map(); // 보낸 묶음 번호 → [{name, pdf, src}]
async function pinRead(file){
  const pdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name),no=Error(tr('이 파일은 열 수 없습니다. JPG, PNG 사진이나 PDF로 넣어 주세요.'));
  if(!pdf&&!file.type.startsWith('image/'))throw Error(tr('사진이나 PDF만 넣을 수 있습니다.'));
  if(pdf&&file.size>PINPDF*1048576)throw Error(tr`PDF는 ${PINPDF}MB까지 넣을 수 있습니다.`);
  const data=await(pdf?dataOf(file):shrunk(file)).catch(e=>{throw e?.message==='long'?Error(tr('사진이 너무 길어 글자를 읽을 수 없습니다. 필요한 부분만 잘라서 넣어 주세요.')):no});
  if(!data||pdf&&!data.startsWith('JVBERi'))throw no; // %PDF-로 시작하지 않으면 PDF가 아님
  return{name:file.name,pdf,src:`data:${pdf?'application/pdf':'image/jpeg'};base64,${data}`};
}
const lineIcon=d=>`<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const PDFICON='M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',PICICON='M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01';
// + 단추, 메뉴, 넣어 둔 파일 줄. changed: 바뀔 때마다 부름, tell: 안 된 까닭을 보여 줌
function pinBar(changed,tell,back){
  let list=[],reading=0,off=false;
  const plus=el('button','plus0'),menu=el('div','menu0'),tray=el('div','tray0');
  plus.type='button';plus.innerHTML=lineIcon('M12 5v14M5 12h14');plus.setAttribute('aria-label',tr('사진·파일 넣기'));plus.setAttribute('aria-expanded','false');menu.hidden=tray.hidden=true;
  const show=on=>{menu.hidden=!on;plus.setAttribute('aria-expanded',on)};
  plus.onclick=()=>{show(menu.hidden);if(!menu.hidden)menu.querySelector('button').focus()};
  for(const [name,icon,accept] of [['사진',PICICON,'image/*'],['PDF 파일',PDFICON,'application/pdf,.pdf']]){
    const b=el('button'),i=el('input');b.type='button';b.innerHTML=lineIcon(icon);b.append(el('span','',tr(name)));
    i.type='file';i.accept=accept;i.multiple=true;i.hidden=true;i.onchange=()=>{const F=[...i.files];i.value='';add(F)};
    b.onclick=()=>{show(false);i.click()};menu.append(b,i);
  }
  const draw=()=>{
    tray.hidden=!list.length&&!reading;tray.replaceChildren();plus.disabled=off;if(tray.hidden)return;
    const row=el('div','pins0');
    list.forEach(f=>{const d=el('div','pin0'),x=el('button','x0','×');x.type='button';x.disabled=off;x.setAttribute('aria-label',tr('넣은 파일 빼기')+': '+f.name);x.onclick=()=>{list=list.filter(g=>g!==f);tell('');draw();changed();back()};
      if(f.pdf)d.insertAdjacentHTML('beforeend',lineIcon(PDFICON));else{const i=el('img');i.src=f.src;i.alt='';d.append(i)}
      d.append(el('span','',f.name),x);row.append(d)});
    if(reading)row.append(el('p','sub0',tr('파일을 여는 중입니다…')));
    tray.append(row,el('p','sub0',tr('이름, 등록번호, 계좌번호는 가리고 넣어 주세요. 계약서 확인을 누를 때만 Google Gemini로 보냅니다.')));
  };
  async function add(files){
    if(off||!files.length)return;
    tell('');let bad='';reading++;draw();changed();
    for(const f of files){
      if(list.length>=PINMAX){bad=tr`한 번에 ${PINMAX}개까지 넣을 수 있습니다.`;break}
      try{const p=await pinRead(f);if(list.length>=PINMAX)bad=tr`한 번에 ${PINMAX}개까지 넣을 수 있습니다.`;else if(list.reduce((n,g)=>n+g.src.length,p.src.length)>PINSUM)bad=tr('파일이 너무 큽니다. 나눠서 넣어 주세요.');else list.push(p)}catch(e){bad=e.message}
    }
    reading--;draw();changed();if(bad)tell(bad);back();
  }
  return{plus,menu,tray,add,show,files:()=>list,wait:()=>reading>0,lock:on=>{if(on!==off){off=on;if(on)show(false);draw()}},take:()=>{const L=list;list=[];draw();return L}};
}
// 대화에 보이는 보낸 파일. 사진은 크게 보기, PDF는 새 탭에서 열림
function sentRow(m){
  const F=sentFiles.get(m.fid),row=el('div','sent0');
  m.files.forEach((f,i)=>{
    const b=el('button',f.pdf||!F?'doc0':'img0');b.type='button';b.disabled=!F;b.setAttribute('aria-label',f.name+(F?' '+tr('크게 보기'):''));
    if(F&&!f.pdf){const g=el('img');g.src=F[i].src;g.alt='';b.append(g);b.onclick=()=>showPic(F[i].src,f.name,f.name)}
    else{b.innerHTML=lineIcon(f.pdf?PDFICON:PICICON);b.append(el('span','',f.name));
      if(F)b.onclick=()=>{const u=URL.createObjectURL(new Blob([Uint8Array.from(atob(F[i].src.split(',')[1]),c=>c.charCodeAt(0))],{type:'application/pdf'}));open(u,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(u),6e4)}}
    row.append(b)});
  return row;
}
