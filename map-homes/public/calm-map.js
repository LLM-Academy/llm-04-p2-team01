// 지도 시안: 처음에는 내 학교 근처와 매물 숫자만. 조건과 주변 시설은 단추 안에 접어 둠. 모양은 calm-map.css
// 카카오 키가 없을 때의 지도(index.html의 basic)를 대신함. 주소에 ?map=old를 붙이면 원래 지도. 정해지면 카카오 지도(kakaoMap)에도 옮겨야 함
if(!/[?&]map=old/.test(location.search))window.calmMap=function(msg){
  const SAY={
    ko:{all:'학교',whole:'광주 전체',near:'주변 시설',more:'확대',less:'축소',hint:'숫자는 매물 개수예요. 누르면 그 동네 방이 나와요.',ask:'학교를 고르면 그 근처 방부터 보여 드려요.',gu:{}},
    en:{all:'School',whole:'All Gwangju',near:'Places',more:'Zoom in',less:'Zoom out',hint:'Numbers are homes. Tap one to see them.',ask:'Choose your school to see homes near it first.',gu:{동구:'Dong-gu',서구:'Seo-gu',남구:'Nam-gu',북구:'Buk-gu',광산구:'Gwangsan'}},
    vi:{all:'Trường',whole:'Toàn Gwangju',near:'Tiện ích',more:'Phóng to',less:'Thu nhỏ',hint:'Số là số phòng. Chạm để xem phòng ở khu đó.',ask:'Chọn trường để xem phòng gần trường trước.',gu:{동구:'Dong-gu',서구:'Seo-gu',남구:'Nam-gu',북구:'Buk-gu',광산구:'Gwangsan'}},
    'zh-Hans':{all:'学校',whole:'光州全境',near:'周边设施',more:'放大',less:'缩小',hint:'数字是房源数量，点击可查看该区域的房源。',ask:'选择学校后，先显示学校附近的房源。',gu:{동구:'东区',서구:'西区',남구:'南区',북구:'北区',광산구:'光山区'}},
  },T=SAY[lang]||SAY.en;
  const box=$('#map'),stage=$('#stage'),NS='http://www.w3.org/2000/svg',COS=Math.cos(35.16*Math.PI/180);
  const mk=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p?.append(e);return e};
  const el=(t,c,h='')=>{const e=document.createElement(t);e.className=c;e.innerHTML=h;return e};
  const press=(g,name,go)=>{g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',name);mk('title',{},g).textContent=name;g.onclick=go;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}};
  document.documentElement.dataset.calm='';

  // ---- 위쪽 단추 세 개: 학교, 조건, 주변 시설 ----
  const row=el('div','calm-row'),uni=el('select','calm-uni'),near=el('button','calm-near'),badge=el('i','calm-n'),tray=el('div','calm-tray');
  uni.setAttribute('aria-label',tr('대학교'));
  uni.append(new Option(T.all,''),...U.map(u=>new Option(nick(u),u.name)));
  uni.onchange=()=>pick(U.find(u=>u.name===uni.value)||null);
  near.type='button';near.setAttribute('aria-expanded','false');
  tray.hidden=true;$('#filter').append(badge);
  row.append(uni,$('#filter'),near);stage.append(row,tray);
  const fold=on=>{tray.hidden=!on;near.setAttribute('aria-expanded',on)};
  near.onclick=()=>fold(tray.hidden);
  document.addEventListener('pointerdown',e=>{if(!tray.hidden&&!e.target.closest('.calm-tray,.calm-near'))fold(false)});
  addEventListener('keydown',e=>{if(e.key==='Escape')fold(false)});
  $('#bar').addEventListener('click',e=>{const r=$('#bar').getBoundingClientRect();if(e.target===$('#bar')&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))$('#bar').close()});
  // 카카오 검색이 있어야 하는 식당과 식료품점은 이 지도에서 빠짐
  let kind=null;
  const list=()=>shops().filter(k=>k.all);
  const shelf=()=>{
    near.innerHTML=`<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span>${kind?kind.short||kind.name:T.near}</span>`;near.classList.toggle('on',!!kind);
    tray.replaceChildren(...list().map(k=>{const b=el('button','',`${ico(k.icon)}<span>${k.short||k.name}</span>`);b.type='button';b.setAttribute('aria-pressed',k===kind);
      b.onclick=()=>{kind=k===kind?null:k;fold(false);shelf();if(kind&&!kind.wide&&far())zoom(3.2*fitK()/cam.k);else draw()};return b}));
  };

  // ---- 보는 자리: 가운데 경도, 위도와 위도 1도의 픽셀 수(k) ----
  let cam=null,W=0,H=0,moved=false,spot=null,saved=null,timer=0,at='',focus=null,flying=false; // focus: 눌러서 들어간 구. 그 구의 동네만 보임
  const X=D.features.flatMap(f=>polys(f).flatMap(p=>p[0].map(q=>q[0]))),Y=D.features.flatMap(f=>polys(f).flatMap(p=>p[0].map(q=>q[1])));
  const E=[Math.min(...X),Math.max(...X),Math.min(...Y),Math.max(...Y)],TOP=64;
  const fitK=(b=E)=>Math.min((W-40)/((b[1]-b[0])*COS),(H-TOP-32)/(b[3]-b[2]));
  const frame=(b,k=fitK(b))=>({x:(b[0]+b[1])/2,y:(b[2]+b[3])/2+(TOP-16)/2/k,k});
  const far=()=>cam.k<1.7*fitK(); // 멀리서 볼 때는 동이 아니라 구로 묶음
  const P=(x,y)=>[W/2+(x-cam.x)*COS*cam.k,H/2-(y-cam.y)*cam.k];
  const hold=c=>{const f=fitK();c.k=Math.max(f,Math.min(f*24,c.k));if(c.k<f*1.02)Object.assign(c,frame(E));else{c.x=Math.max(E[0],Math.min(E[1],c.x));c.y=Math.max(E[2],Math.min(E[3],c.y))}return c};
  const fly=to=>{
    to=hold({...to});cancelAnimationFrame(timer);const a={...cam},t0=performance.now();
    if(document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches){cam=to;flying=false;return draw()}
    flying=true;const go=t=>{const p=Math.min(1,Math.max(0,(t-t0)/350)),q=1-(1-p)**3;cam={x:a.x+(to.x-a.x)*q,y:a.y+(to.y-a.y)*q,k:a.k*(to.k/a.k)**q};flying=p<1;draw();if(p<1)timer=requestAnimationFrame(go)};
    timer=requestAnimationFrame(go);
  };
  // px, py 자리를 그대로 두고 m배
  const zoomed=(m,px=W/2,py=H/2)=>{const k=Math.max(fitK(),Math.min(fitK()*24,cam.k*m)),lx=cam.x+(px-W/2)/(COS*cam.k),ly=cam.y-(py-H/2)/cam.k;return{k,x:lx-(px-W/2)/(COS*k),y:ly+(py-H/2)/k}};
  const zoom=m=>fly(zoomed(m));
  // 학교 둘레 2km 남짓
  const around=u=>{const r=.021;return frame([u.lng-r/COS,u.lng+r/COS,u.lat-r,u.lat+r])};
  const home=()=>{const L=few()?tops():[],o=opened();if(o)return{...frame([o.x-.012,o.x+.012,o.y-.01,o.y+.01])};
    if(L.length){const Q=picked?[...L,{x:picked.lng,y:picked.lat}]:L,x=Q.map(o=>o.x),y=Q.map(o=>o.y);return frame([Math.min(...x)-.012,Math.max(...x)+.012,Math.min(...y)-.01,Math.max(...y)+.012])}
    return picked?around(picked):frame(E)};

  // ---- 그리기 ----
  const GU=Object.groupBy?Object.groupBy(D.features,f=>f.properties.gu):D.features.reduce((a,f)=>((a[f.properties.gu]||=[]).push(f),a),{});
  const name=g=>T.gu[g]||g;
  function draw(){
    if(!W||!H||!cam)return;
    if(far()&&!flying)focus=null;
    const svg=mk('svg',{viewBox:`0 0 ${W} ${H}`}),city=far(),deep=cam.k>11*fitK();svg.classList.toggle('city',city);
    const path=f=>polys(f).map(p=>p.map(r=>'M'+r.map(q=>P(...q).map(v=>v.toFixed(1)).join()).join('L')+'Z').join('')).join('');
    D.features.forEach(f=>{const g=f.properties.gu,e=mk('path',{class:'dong'+(spot?.has(f.properties.code)?' on':'')+(focus&&g!==focus?' off':''),'data-gu':g,'fill-rule':'evenodd',d:path(f)},svg);
      e.onclick=()=>{if(moved)return;if(city||focus&&g!==focus)return enter(g);if(spot)clear()}});
    const used=[],pill=(x,y,t,c)=>{const w=tagW(t)+14,b=[x-w/2,y-13,w,26];used.push(b);const g=mk('g',{class:c},svg);mk('rect',{x:b[0],y:b[1],width:w,height:26,rx:13},g);mk('text',{x,y:y+4.5},g).textContent=t;return g};
    // 학교: 내 학교만 이름표. 나머지는 점이고, 많이 확대하면 이름이 나옴
    const dots=U.filter(u=>u!==picked).map(u=>[u,...P(u.lng,u.lat)]).filter(([,x,y])=>x>-60&&y>-20&&x<W+60&&y<H+20);
    const mine=picked&&P(picked.lng,picked.lat);if(mine){const w=tagW(nick(picked))+14;used.push([mine[0]-w/2,mine[1]-13,w,26])}
    if(!city)dots.forEach(([u,x,y])=>{if(deep)press(pill(x,y,nick(u),'calm-school'),full(u),()=>!moved&&pick(u));else{used.push([x-7,y-7,14,14]);const g=mk('g',{class:'calm-dot'},svg);mk('circle',{cx:x,cy:y,r:12,class:'hit'},g);mk('circle',{cx:x,cy:y,r:4.5},g);press(g,full(u),()=>!moved&&pick(u))}});
    if(kind){
      const Q=kind.wide?kind.all:[...kind.all].sort((a,b)=>away(a)-away(b)).slice(0,15);
      Q.forEach(p=>{const[x,y]=P(p[1],p[0]);if(x<0||y<0||x>W||y>H)return;const g=mk('g',{class:'calm-shop'},svg);mk('circle',{cx:x,cy:y,r:kind.wide||deep?8:6},g);press(g,p[2],()=>!moved&&say(p[2],6000))});
    }else if(!few()&&!solo&&!open){
      const all=rents();
      if(city){
        const C=Object.entries(GU).map(([g,F])=>{const L=all.filter(o=>F.some(f=>f.properties.code===o.code)),q=F.map(spotOf),n=L.length,y=q.reduce((s,v)=>s+v[0],0)/q.length,x=q.reduce((s,v)=>s+v[1],0)/q.length,[a,b]=P(x,y);return{g,n,x:a,y:b,r:Math.min(W<500?34:42,26+Math.sqrt(n)*1.6)}}).filter(c=>c.n);
        // 가까운 구끼리 겹치지 않게 조금씩 밀어냄
        for(let i=0;i<60;i++)C.forEach(a=>C.forEach(b=>{if(a===b)return;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,o=a.r+b.r+8-d;if(o>0){a.x-=dx/d*o/2;a.y-=dy/d*o/2;b.x+=dx/d*o/2;b.y+=dy/d*o/2}}));
        C.forEach(c=>{const G=mk('g',{class:'won'},svg);mk('circle',{cx:c.x,cy:c.y,r:c.r},G);mk('text',{x:c.x,y:c.y-7,class:'s'},G).textContent=name(c.g);mk('text',{x:c.x,y:c.y+14,class:'big'},G).textContent=c.n;press(G,tr`${name(c.g)} 매물 ${c.n}개`,()=>!moved&&enter(c.g))});
      }else{
        const seen=all.filter(o=>{const f=D.features.find(f=>f.properties.code===o.code),[y,x]=spotOf(f),[a,b]=P(x,y);return(!focus||f.properties.gu===focus)&&a>20&&b>TOP&&a<W-20&&b<H-20});
        cluster(seen,f=>{const[y,x]=spotOf(f);return P(x,y)},used,TOP,W,H).forEach(c=>{const C=c.F.map(f=>f.properties.code),G=mk('g',{class:'won'+(spot&&C.some(v=>spot.has(v))?' on':'')},svg),one=c.d===54&&!c.F[1];
          mk('circle',{cx:c.x,cy:c.y,r:c.d/2-1},G);if(one)mk('text',{x:c.x,y:c.y-7,class:'s'},G).textContent=c.F[0].properties.name;mk('text',{x:c.x,y:c.y+(one?12:6)},G).textContent=c.n;
          press(G,cntText(c),()=>{if(moved)return;open=null;spot=new Set(C);view.where=()=>spot&&namesOf(c);area=new Set(HOMES.filter(o=>spot.has(o.code)).map(o=>o.id));cheap();top0();draw();setTimeout(reveal,80)})});
      }
    }
    if(mine)press(pill(...mine,nick(picked),'calm-school on'),full(picked),()=>!moved&&fly(around(picked)));
    const o=opened(),tags=[];
    (o?[o]:few()?tops():[]).forEach(o=>{const[x,y]=P(o.x,o.y),g=mk('g',{class:'spot'+(open?'':' tap')},svg),t=open?tr`월세 ${won(o.rent)}`:won(o.rent),w=tagW(t)+12,L=Math.max(4,Math.min(W-w-4,x-w/2)),Q=[y-38,y+12,y-66,y+40].find(v=>!clash([L,v,w,26],tags))??y-38;tags.push([L,Q,w,26]);mk('circle',{cx:x,cy:y,r:6},g);mk('rect',{x:L,y:Q,width:w,height:26,rx:13},g);mk('text',{x:L+w/2,y:Q+18},g).textContent=t;if(!open)g.onclick=()=>!moved&&show(o)});
    const old=box.querySelector('svg');old?old.replaceWith(svg):box.append(svg);
    less.disabled=cam.k<=fitK()*1.02;
    uni.value=picked?.name||'';uni.classList.toggle('set',!!picked);uni.options[0].textContent=picked?T.whole:T.all;
    const n=forms.size+(most.fee<Infinity)+(most.dep<Infinity)+(limit<Infinity)+extra.size;badge.textContent=n||'';badge.hidden=!n;
  }
  const away=p=>Math.hypot(p[0]-cam.y,(p[1]-cam.x)*COS);
  // 목록이 나와 지도가 좁아져도 고른 동네가 보이게 옮김
  const reveal=()=>{if(!spot)return;view.size();const[y,x]=spotOf(D.features.find(f=>spot.has(f.properties.code))),[a,b]=P(x,y);if(a<70||a>W-90||b<TOP+40||b>H-110)fly({...cam,x,y})};
  const clear=()=>{spot=area=null;open=null;cheap();draw()};
  const enter=g=>{focus=g;if(spot){spot=area=null;cheap()}const S=new Set(rents().map(o=>o.code)),L=GU[g].filter(f=>S.has(f.properties.code)),q=(L.length?L:GU[g]).flatMap(f=>polys(f).flatMap(p=>p[0])),x=q.map(v=>v[0]),y=q.map(v=>v[1]),t=frame([Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]);t.k=Math.max(t.k,fitK()*1.75);fly(t)};
  let gone=0;const say=(t,ms=0)=>{clearTimeout(gone);$('#msg').textContent=t;if(ms)gone=setTimeout(()=>{$('#msg').textContent=''},ms)};

  // ---- 움직이기: 끌기, 두 손가락, 휠, + - ----
  const pads=el('div','calm-zoom'),plus=el('button','','<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>'),less=el('button','','<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>');
  plus.type=less.type='button';plus.setAttribute('aria-label',T.more);less.setAttribute('aria-label',T.less);plus.onclick=()=>zoom(2);less.onclick=()=>zoom(.5);pads.append(plus,less);stage.append(pads);
  const F=new Map();let base=null;
  const mid=()=>{const v=[...F.values()],r=box.getBoundingClientRect();return{x:v.reduce((s,p)=>s+p[0],0)/v.length-r.x,y:v.reduce((s,p)=>s+p[1],0)/v.length-r.y,d:v[1]?Math.hypot(v[0][0]-v[1][0],v[0][1]-v[1][1]):0}};
  box.addEventListener('pointerdown',e=>{if(e.button)return;cancelAnimationFrame(timer);flying=false;if(!F.size)moved=false;F.set(e.pointerId,[e.clientX,e.clientY]);base={...mid(),cam:{...cam}}});
  addEventListener('pointermove',e=>{if(!F.has(e.pointerId))return;F.set(e.pointerId,[e.clientX,e.clientY]);const m=mid();if(!moved&&Math.hypot(m.x-base.x,m.y-base.y)<5&&Math.abs(m.d-base.d)<5)return;moved=true;
    cam=base.cam;const z=m.d&&base.d?zoomed(m.d/base.d,base.x,base.y):{...cam};cam=hold({k:z.k,x:z.x-(m.x-base.x)/(COS*z.k),y:z.y+(m.y-base.y)/z.k});draw()});
  const up=e=>{if(!F.delete(e.pointerId))return;if(F.size)base={...mid(),cam:{...cam}};else setTimeout(()=>{moved=false})};
  addEventListener('pointerup',up);addEventListener('pointercancel',up);
  box.addEventListener('wheel',e=>{e.preventDefault();cancelAnimationFrame(timer);flying=false;const r=box.getBoundingClientRect();cam=hold(zoomed(Math.exp(-e.deltaY*.0016),e.clientX-r.x,e.clientY-r.y));draw()},{passive:false});

  // ---- 사이트의 다른 부분이 부르는 것 ----
  const go=()=>{focus=spot=area=null;saved=null;cheap();if(cam)fly(home())};
  view.select=()=>{go();if(!few()&&!open)say(picked?'':T.ask,6000)};
  view.fit=go;view.bare=()=>{kind=null;shelf()};
  view.keep=()=>{saved||=cam&&{...cam}};view.go=()=>cam&&fly(home());
  view.paint=view.mark=()=>{if(!open&&saved){const s=saved;saved=null;return fly(s)}draw()};
  const show1=k=>{kind=list().find(x=>x.icon===k)||null;shelf();kind?.wide?fly(frame(E)):cam&&far()&&!kind?.wide?zoom(3.2*fitK()/cam.k):draw()};
  view.clinic=()=>show1('heal');view.shop=k=>show1(k);
  view.size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h||w===W&&h===H)return;const whole=cam&&cam.k<=fitK()*1.02;W=w;H=h;cam=!cam?home():whole?frame(E):cam;if(whole||!at)cam=hold(cam);at='ok';draw()};
  new ResizeObserver(view.size).observe(box);shelf();view.size();
  if((window.KAKAO_JS_KEY||'').trim())say(msg); // 키가 있는데 카카오 지도를 못 불러온 것이면 알림
  else{let first=true;try{first=!localStorage['gj-map-hint'];localStorage['gj-map-hint']=1}catch{}if(first||!picked)say(picked?T.hint:T.ask,6000)}
  started();
};
