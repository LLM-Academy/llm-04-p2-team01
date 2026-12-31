// 엑셀(.xlsx)과 ZIP을 브라우저에서 읽음. 파일은 어디로도 보내지 않음. 매물을 여러 개 올릴 때 agent.js가 씀
'use strict';
{
const bad=t=>Object.assign(Error(t),{say:t});
// ZIP 안의 파일 이름 → 내용을 꺼내는 함수. 필요한 파일만 풀어서 큰 ZIP도 한꺼번에 메모리에 올리지 않음
async function readZip(blob){
  const view=async(a,b)=>new DataView(await blob.slice(a,b).arrayBuffer()),from=Math.max(0,blob.size-65557),end=await view(from);let e=end.byteLength-22;
  while(e>=0&&end.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw bad('ZIP이나 엑셀(.xlsx) 파일이 아닙니다.');
  const n=end.getUint16(e+10,true),size=end.getUint32(e+12,true),at=end.getUint32(e+16,true);
  if(n===0xffff||at===0xffffffff)throw bad('파일이 너무 큽니다. 나눠서 올려 주세요.');
  const d=await view(at,at+size),out=new Map();
  for(let i=0,p=0;i<n;i++){
    if(p+46>d.byteLength||d.getUint32(p,true)!==0x02014b50)throw bad('파일이 깨졌습니다. 다시 만들어 주세요.');
    const flag=d.getUint16(p+8,true),how=d.getUint16(p+10,true),packed=d.getUint32(p+20,true),full=d.getUint32(p+24,true),len=d.getUint16(p+28,true),raw=new Uint8Array(d.buffer,d.byteOffset+p+46,len),head=d.getUint32(p+42,true);
    // 윈도우에서 만든 ZIP은 한글 이름이 UTF-8이 아닐 수 있음
    let name;try{name=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{name=new TextDecoder('euc-kr').decode(raw)}
    p+=46+len+d.getUint16(p+30,true)+d.getUint16(p+32,true);
    if(name.endsWith('/'))continue;
    out.set(name.replace(/\\/g,'/').normalize('NFC'),async()=>{
      if(flag&1)throw bad('암호가 걸린 파일은 열 수 없습니다.');if(full>6e7)throw bad('파일이 너무 큽니다.');
      const h=await view(head,head+30),s=head+30+h.getUint16(26,true)+h.getUint16(28,true),part=blob.slice(s,s+packed);
      if(how===0)return part;if(how!==8)throw bad('이 방식으로 압축한 파일은 열 수 없습니다.');
      if(!window.DecompressionStream)throw bad('브라우저가 오래돼서 이 파일을 열 수 없습니다. 크롬이나 엣지를 최신으로 바꿔 주세요.');
      return new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    });
  }
  return out;
}
const all=(x,tag)=>[...x.getElementsByTagNameNS('*',tag)];
// 엑셀의 첫 '매물' 시트를 [줄 번호, 칸들]로. 숫자 칸은 숫자, 나머지는 글자. pictures: 엑셀 안에 넣은 그림이 있는지
async function readSheet(file){
  let Z;try{Z=await readZip(file)}catch(e){throw e.say?.startsWith('ZIP이나')?bad('엑셀 파일(.xlsx)이 아닙니다. 예전 형식(.xls)이나 암호가 걸린 파일이면 "다른 이름으로 저장"에서 "Excel 통합 문서(.xlsx)"로 저장해 주세요.'):e}
  const xml=async name=>{const f=Z.get(name);if(!f)return null;const d=new DOMParser().parseFromString(await(await f()).text(),'text/xml');if(d.getElementsByTagName('parsererror').length)throw bad('엑셀 파일이 깨졌습니다. 다시 저장해 주세요.');return d};
  const book=await xml('xl/workbook.xml');if(!book)throw bad('엑셀 파일(.xlsx)이 아닙니다.');
  const rel=await xml('xl/_rels/workbook.xml.rels'),S=all(book,'sheet'),pick=S.find(s=>s.getAttribute('name').trim()==='매물')||S[0],id=pick&&[...pick.attributes].find(a=>a.localName==='id'&&a.prefix)?.value;
  const to=all(rel,'Relationship').find(r=>r.getAttribute('Id')===id)?.getAttribute('Target')||'worksheets/sheet1.xml',sheet=await xml(to.startsWith('/')?to.slice(1):'xl/'+to);
  if(!sheet)throw bad('엑셀에서 시트를 찾지 못했습니다.');
  const words=x=>all(x,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join(''),str=await xml('xl/sharedStrings.xml'),SS=str?all(str,'si').map(words):[];
  const rows=all(sheet,'row').map((r,i)=>{
    const L=[];let k=-1;
    for(const c of all(r,'c')){
      const ref=/^[A-Z]+/.exec(c.getAttribute('r')||'')?.[0];k=ref?[...ref].reduce((n,x)=>n*26+x.charCodeAt()-64,0)-1:k+1;
      const t=c.getAttribute('t'),v=all(c,'v')[0]?.textContent??'';
      L[k]=t==='s'?SS[+v]??'':t==='inlineStr'?words(c):t==='e'?'#오류':t==='b'?(v==='1'?'예':'아니요'):t==='str'||v===''?v:+v;
      if(typeof L[k]==='string')L[k]=L[k].normalize('NFC').trim();
    }
    return[+r.getAttribute('r')||i+1,Array.from(L,x=>x??'')];
  });
  return{rows,late:['1','true'].includes(all(book,'workbookPr')[0]?.getAttribute('date1904')),pictures:[...Z.keys()].some(n=>n.startsWith('xl/media/'))};
}
Object.assign(window,{readZip,readSheet});
}
