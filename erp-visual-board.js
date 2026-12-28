/* =========================================================================
 * SHIFTI ERP 경영 차트판 (홈 바로 아래 메뉴) — 2026-12-28 v1.1.0
 * - 숫자를 넣지 않아도 바로 열린다. 목표와 비용이 없으면 달성률과 남는 돈만 빼고 보여 준다.
 * - 목표 달성, 향 순위 변화, 돈의 흐름, 요일별 매출, 재고 과부족, 할 일을 차트로 보여 준다.
 * - 매출·재고·제품 자료는 읽기만 한다. 외부로 보내지 않는다.
 * - 목표와 비용 8개만 ERP(db.meta.visualBoard)에 저장해 로그인한 모든 기기가 같이 쓴다.
 * - 할 일 체크와 화면 설정은 이 브라우저(localStorage 'shiftiViz_*')에 저장한다.
 * - 화면은 Shadow DOM 안에 그려 ERP 스타일과 서로 영향을 주지 않는다.
 * - 메뉴를 핵심 메뉴에 보이려면 erp-menu-focus.js 의 CORE 에 'visual-board' 가 있어야 한다.
 * ========================================================================= */
(function(){
'use strict';
if(window.ERPVisualBoard)return;
const PAGE='visual-board';
const CSS=`:host{display:block;color-scheme:light;--bg:#fbfbfa;--card:#fff;--ink:#1d1f24;--sub:#5d616b;--line:#dfe0e3;--dark:#4b4e57;--mid:#92959e;--soft:#dadce0;--key:#c9400a;--blue:46,98,160;--heat0:.1;--hov:#f1f1ef}
:host([data-theme=dark]){color-scheme:dark;--bg:#111214;--card:#18191c;--ink:#f1f1f2;--sub:#a9acb5;--line:#303237;--dark:#c3c5cc;--mid:#7d818b;--soft:#3b3e45;--key:#f0743c;--blue:96,156,226;--heat0:.12;--hov:#212327}
*{box-sizing:border-box}.wrap{container-type:inline-size;border-radius:12px;overflow:clip;background:var(--bg);color:var(--ink);font:15px/1.55 "Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;font-variant-numeric:tabular-nums}
button,select,input{font:inherit;color:inherit}:focus-visible{outline:2px solid var(--key);outline-offset:2px}
.bar{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line)}.bar>div{max-width:1240px;margin:auto;padding:10px 24px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}.bar .r{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
.b{border:1px solid var(--line);background:var(--card);border-radius:5px;padding:5px 12px;cursor:pointer;font-size:14px;white-space:nowrap}.b:hover{border-color:var(--dark)}.b[aria-pressed=true]{background:var(--dark);border-color:var(--dark);color:var(--bg)}#chs .b[aria-pressed=true]{background:var(--key);border-color:var(--key);color:var(--bg)}
.sg{display:inline-flex}.sg .b{border-radius:0;margin-left:-1px}.sg .b:first-child{border-radius:5px 0 0 5px}.sg .b:last-child{border-radius:0 5px 5px 0}
main{max-width:1240px;margin:auto;padding:26px 24px 60px}
h1{font-size:29px;line-height:1.35;margin:4px 0 16px;letter-spacing:-.015em;text-wrap:balance}h2{font-size:19px;line-height:1.4;margin:0;text-wrap:balance}h3{font-size:14px;font-weight:600;color:var(--sub);margin:56px 0 16px;padding-top:12px;border-top:2px solid var(--ink)}
.p{margin:2px 0 12px;color:var(--sub);font-size:14px}.meta{color:var(--sub);font-size:14px;margin:0}
.sum{margin:0;border-top:1px solid var(--mid)}.sum div{display:grid;grid-template-columns:190px 1fr;gap:16px;padding:9px 0;border-bottom:1px solid var(--line)}.sum dt{font-weight:700}.sum dd{margin:0;color:var(--sub)}
.kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:22px}.kc{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:15px 17px 12px}.kc>span{font-size:14px;color:var(--sub);display:block}.kc>b{font-size:32px;line-height:1.25;letter-spacing:-.02em;white-space:nowrap}.kc>b small{font-size:16px;letter-spacing:0;margin-left:2px}.kc p{margin:0 0 8px;font-size:14px;min-height:3.1em}.kc svg{display:block;width:100%}
.g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:46px 44px}svg{display:block;overflow:visible}svg text{fill:var(--ink);font-size:13px}svg .s{fill:var(--sub)}svg .k{fill:var(--key);font-weight:700}svg .w{font-weight:700}
.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th{font-weight:500;color:var(--sub);text-align:right;padding:6px 8px;white-space:nowrap}td{text-align:right;padding:7px 8px;border-top:1px solid var(--line);white-space:nowrap}th:first-child,td:first-child{text-align:left;padding-left:0}td.l,th.l{text-align:left}
.pace td{height:46px;padding-top:0;padding-bottom:0}.pace td.bc{width:44%;padding:0;position:relative}.pace td.bc i{position:absolute;top:0;bottom:0;width:0;border-left:2px dashed var(--ink)}.pace td.bc i.t{border-left:2px dotted var(--mid)}.pace td.bc div{height:24px;border-radius:0 3px 3px 0;background:var(--mid);position:relative}.pace td.bc span{z-index:1;position:absolute;left:100%;top:0;line-height:24px;padding-left:8px;font-weight:700;background:var(--bg);margin-left:3px;padding:0 4px}.pace tr.on td{font-weight:700}.pace tr.on td.bc div{background:var(--key)}.pace tr[data-ch]{cursor:pointer}.pace tr[data-ch]:hover td{background:var(--hov)}.pace th.bh{position:relative;text-align:left}.pace th.bh em{position:absolute;bottom:4px;transform:translateX(-50%);font-style:normal;color:var(--ink);font-weight:600}.pace th.bh em.t{color:var(--sub);font-weight:400}
.lg{display:flex;flex-wrap:wrap;gap:3px 16px;font-size:13px;color:var(--sub);margin:0 0 6px}.lg i{display:inline-block;width:12px;height:12px;margin-right:5px;vertical-align:-1px;border-radius:2px}
.hd{display:flex;justify-content:space-between;gap:10px;align-items:start}.ck{border:1px solid var(--mid);border-radius:4px;font-size:13px;padding:1px 7px;white-space:nowrap}
.hm{display:grid;grid-template-columns:44px repeat(7,1fr);gap:2px;font-size:14px;text-align:center}.hm div{height:42px;display:grid;place-items:center}.hm .h{height:26px;color:var(--sub)}.hm .c{border-radius:2px}.hm .mx{outline:3px solid var(--key);outline-offset:-3px;font-weight:700}
details{margin-top:12px;font-size:14px}summary{cursor:pointer;color:var(--sub)}.hit{cursor:pointer}
.td{list-style:none;margin:0;padding:0;border-top:1px solid var(--mid)}.td li{display:grid;grid-template-columns:22px 84px 1fr;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}.td input{width:18px;height:18px;margin:3px 0 0;accent-color:var(--key)}.td b{display:block}.td p{margin:0;color:var(--sub);font-size:14px}.td .on b{text-decoration:line-through;color:var(--sub)}
.set{display:flex;flex-wrap:wrap;gap:12px 18px;margin:12px 0}.set input{display:block;width:112px;padding:5px 8px;border:1px solid var(--line);border-radius:5px;background:var(--card)}.fn{color:var(--sub);font-size:13.5px;margin-top:30px}
#tip{position:fixed;z-index:9;pointer-events:none;background:var(--card);color:var(--ink);border:1px solid var(--mid);box-shadow:0 4px 14px rgb(0 0 0/.14);padding:8px 12px;border-radius:5px;font-size:14px;white-space:pre-line;opacity:0;left:0;top:0;max-width:290px}#tip::first-line{font-weight:700}
.sumv .det,.nocfg .cfg{display:none!important}.nocfg .kpi{grid-template-columns:repeat(3,minmax(0,1fr))}
@container(max-width:900px){.g2{grid-template-columns:minmax(0,1fr)}.kpi{grid-template-columns:1fr 1fr}.bar .r{margin-left:0}main,.bar>div{padding-left:16px;padding-right:16px}.pace .o{display:none}h1{font-size:24px}}
@container(max-width:560px){.bar{position:static}.sum div{grid-template-columns:1fr;gap:0}.pace td.bc{width:52%}.pace .o2,.pace th.bh em.t,.pace .o3{display:none}.pace th.bh em{font-size:12px}.pace{font-size:13px}.pace td,.pace th{padding-left:4px;padding-right:4px}.kc{padding:12px}.kc>b{font-size:25px}.td li{grid-template-columns:22px 1fr}.td li>span{grid-column:2}.td li>div{grid-column:2}.hm{grid-template-columns:34px repeat(7,1fr);font-size:13px}}
@media print{.bar,details,#tip{display:none!important}main{padding:0}.g2>div,.kc,.sec,.td li{break-inside:avoid}h3{break-after:avoid}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}@page{size:A4;margin:11mm}}
`;
const HTML=`<div class="wrap"><div class="bar"><div><select id="mon" class="b" aria-label="월 선택"></select><span id="chs" style="display:contents"></span><div class="r"><span class="sg"><button class="b" id="v0">요약 보기</button><button class="b" id="v1">상세 보기</button></span><span class="sg"><button class="b" id="t0">라이트</button><button class="b" id="t1">다크</button></span><button class="b" id="pdf">PDF 인쇄</button><button class="b" id="again">새로고침</button></div></div></div>
<p id="empty" hidden style="padding:60px 24px;text-align:center">아직 보여 줄 매출 자료가 없습니다. ERP에 로그인한 뒤 새로고침을 눌러 주세요.</p>
<main id="main">
<p class="meta" id="asof"></p><h1 id="lead"></h1><dl class="sum" id="sum"></dl><div class="kpi" id="kpi"></div>
<h3 id="hg"></h3>
<div class="sec cfg"><h2 id="h1"></h2><p class="p" id="p1"></p><div class="tw" id="c1"></div></div>
<div class="sec" style="margin-top:40px"><h2 id="h2"></h2><p class="p" id="p2"></p><div class="tw" id="c2"></div></div>
<h3>언제, 무엇이 바뀌었나</h3>
<div class="g2"><div><div class="hd"><h2 id="h3"></h2><span class="sg" id="span"></span></div><p class="p" id="p3"></p><div id="c3"></div></div>
<div><h2 id="h4"></h2><p class="p" id="p4"></p><div id="c4"></div></div></div>
<div class="det" style="margin-top:44px"><h2 id="h5"></h2><p class="p" id="p5"></p><div class="lg" id="l5"></div><div id="c5"></div><details><summary>향별·제품군별 숫자 표</summary><div class="tw" id="t5"></div></details></div>
<h3 class="cfg">돈이 어디로 가고, 왜 달라졌나</h3>
<div class="g2 cfg"><div><div class="hd"><h2 id="h6"></h2><span class="ck" id="ck"></span></div><p class="p" id="p6"></p><div id="c6"></div></div>
<div><h2 id="h7"></h2><p class="p" id="p7"></p><div class="lg" id="l7"></div><div id="c7"></div><details><summary>계산 내역 표</summary><div class="tw" id="t7"></div></details></div></div>
<h3>언제 몰리고, 재고는 맞나</h3>
<div class="g2"><div><h2 id="h8"></h2><p class="p" id="p8"></p><div class="lg" id="l8"></div><div id="c8"></div></div>
<div><h2 id="h9"></h2><p class="p" id="p9"></p><div id="c9"></div></div></div>
<div class="g2 det" style="margin-top:44px"><div><h2 id="h10"></h2><p class="p" id="p10"></p><div id="c10"></div></div><div class="tw" id="t10"></div></div>
<h3>이번 주 할 일</h3><p class="p" id="ptd"></p><ul class="td" id="todo"></ul>
<details><summary>목표와 계산 조건 바꾸기</summary><div class="set" id="set"></div><p class="p" id="shmsg" role="status"></p></details><p class="fn" id="fn"></p>
</main></div><div id="tip" role="status"></div>`;
// ERP 백업(JSON)과 같은 구조의 DB → 화면용 최소 데이터. 고객 이름·연락처·주문번호는 담지 않는다.
const STORE=402;
const CH=[['store','인사동 매장'],['kakao','카카오 선물하기'],['wc','W컨셉'],['nss','스마트스토어'],['mall','자사몰'],['etc','기타·채널 미지정']];
const CHN=Object.fromEntries(CH);
const chOf=id=>(id=Number(id))===402?'store':id===405?'kakao':id===406?'wc':id===407?'nss':id===401?'mall':'etc';
function compact(db){
  const P=db.master.M_PRODUCT.map(p=>({id:p.productId,n:p.name,c:Number(p.stdCost)||0}));
  const key=new Map(P.map(p=>[String(p.id),p.id])),ids={has:v=>key.has(String(v))};
  const S=db.txn.T_SALE.filter(s=>/^\d{4}-\d{2}-\d{2}/.test(s.date||'')).map(s=>{const t=s.note||'';let k=0;
    if(!ids.has(s.productId))k=/클래스/.test(t)?1:/판매등록/.test(t)||!t.includes(' / ')?2:3;
    return [s.date.slice(0,10),chOf(s.customerId),ids.has(s.productId)?key.get(String(s.productId)):0,Number(s.qty)||0,Number(s.amount)||0,k,/월매출\]/.test(t)?1:0];});
  const L=(db.stock.FGT_LOT||[]).filter(l=>Number(l.remaining)>0).map(l=>[key.get(String(l.productId)),l.location||'미지정',l.status,Number(l.remaining),Number(l.unitCost)||0]);
  const T=[...new Set((db.stock.FGT_LOT||[]).map(l=>key.get(String(l.productId))))]; // 품절됐어도 재고를 관리하는 제품
  return {T,asof:(db.meta&&db.meta.updatedAt||'').slice(0,10),P,S,L};
}

let D=null,root=null;
const $=q=>root.getElementById(q),won=n=>Math.round(n).toLocaleString('ko-KR')+'원',man=n=>{const a=Math.abs(n)/1e4;return (n<0?'−':'')+(a>=100?Math.round(a).toLocaleString('ko-KR'):a.toFixed(a<10&&a%1?1:0))+'만'},pc=n=>(n*100).toFixed(n<.1?1:0)+'%';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ls={get(k,d){try{return JSON.parse(localStorage.getItem('shiftiViz_'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('shiftiViz_'+k,JSON.stringify(v))}catch{}}};
const KEYS=['goalStore','goalOn','share','feeStore','feeKakao','ship','cost','fixed'],DEF={}; // 회사 숫자는 공개 저장소에 두지 않는다. ERP에 저장된 값을 모든 기기가 같이 쓴다
const good=x=>!!x&&KEYS.every(k=>Number.isFinite(x[k])&&x[k]>=0)&&x.goalStore>0&&x.goalOn>0&&['share','feeStore','feeKakao','cost'].every(k=>x[k]<=100),ready=()=>good(B);
let B={...DEF,...ls.get('base',{})};
let sent=false;
function pull(){ // ERP에 저장된 값이 있으면 이 기기의 값보다 먼저 쓴다
 const x=window.db&&window.db.meta&&window.db.meta.visualBoard;if(!good(x)){if(ready()&&!sent){sent=true;push()}return} // 이미 넣은 기기가 있으면 그 값을 한 번 올린다
 KEYS.forEach(k=>B[k]=x[k]);ls.set('base',B);$('set').querySelectorAll('input').forEach(e=>e.value=B[e.dataset.b])}
async function push(){ // 매출·재고는 건드리지 않고 값 8개만 ERP 저장 기능으로 보낸다
 ls.set('base',B);const say=t=>$('shmsg').textContent=t;if(!ready()){say('8칸을 모두 맞게 채우면 목표 달성률과 남는 돈도 나옵니다.');return}
 const d=window.db,rt=window.ERPRuntime;
 if(!d||!d.meta||!rt||!rt.state.ready||typeof window.saveDB!=='function'){say('이 기기에만 저장했습니다. ERP에 로그인한 뒤 다시 바꿔 주세요.');return}
 d.meta.visualBoard=Object.fromEntries(KEYS.map(k=>[k,B[k]]));say('ERP에 저장하는 중입니다.');
 let r;try{r=await window.saveDB()}catch(e){r=null}
 say(r&&r.ok?'ERP에 저장했습니다. 다른 기기에도 그대로 나옵니다.':'아직 ERP에 저장되지 않았습니다. 위쪽 저장 상태를 확인해 주세요.')}
const st={m:null,ch:'all',scent:null,weeks:8,full:ls.get('full',false)};
const GN=['30ml','50ml','10ml','룸스프레이·소품','클래스','공예품','제품 미지정'];
let PM,months,last;
const scentOf=n=>{const m=n.match(/^(.*?)[ -](10|30|50)ml$/);if(!m||/클래스/.test(n))return null;return m[1]==='WHOAMI'?'Who am I':m[1]};
const pname=n=>n==='WHOAMI-50ml'?'Who am I 50ml':n;
const grp=s=>{const p=PM[s[2]];if(!p)return s[5]===1?4:s[5]===3?5:6;if(/클래스/.test(p.n))return 4;const m=p.n.match(/(10|30|50)ml$/);return m?{30:0,50:1,10:2}[m[1]]:3};
const isOn=c=>['kakao','wc','nss','mall'].includes(c),sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const prev=m=>{let[y,k]=m.split('-').map(Number);k--;if(!k){k=12;y--}return y+'-'+String(k).padStart(2,'0')};
const dim=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate(),ml=m=>+m.slice(5)+'월';
const inCh=s=>st.ch==='all'||s[1]===st.ch;
function init(){PM=Object.fromEntries(D.P.map(p=>[p.id,p]));last=D.S.reduce((a,s)=>s[0]>a?s[0]:a,'');months=[...new Set(D.S.map(s=>s[0].slice(0,7)))].sort();if(!months.includes(st.m))st.m=months.at(-1);
 $('mon').innerHTML=months.slice().reverse().map(m=>`<option value="${m}" ${m===st.m?'selected':''}>${m.replace('-','년 ').replace(' 0',' ')}월</option>`).join('')}
function money(rows,days,of){ // 매출 → 남는 돈
 const g=sum(rows,s=>s[4]),vat=g/11,store=sum(rows.filter(s=>s[1]==='store'),s=>s[4]),kr=rows.filter(s=>s[1]==='kakao'),k=sum(kr,s=>s[4]);
 const fee=store*B.feeStore/100+k*B.feeKakao/100,ship=kr.length*B.ship;
 const cost=sum(rows,s=>{const p=PM[s[2]];return p&&p.c?p.c*s[3]:s[4]*B.cost/100});
 const fx=st.ch==='all'?B.fixed*1e4*days/of:0;return{g,vat,fee,ship,cost,fx,left:g-vat-fee-ship-cost-fx}}
function tipOn(el){el.querySelectorAll('[data-t]').forEach(e=>{const show=(x,y)=>{const t=$('tip');t.textContent=e.dataset.t;t.style.opacity=1;const r=t.getBoundingClientRect();t.style.left=Math.max(6,Math.min(x+14,innerWidth-r.width-8))+'px';t.style.top=(y+18+r.height>innerHeight?y-r.height-10:y+16)+'px'};
 e.onmousemove=v=>show(v.clientX,v.clientY);e.onmouseleave=e.onblur=()=>$('tip').style.opacity=0;e.onfocus=()=>{const r=e.getBoundingClientRect();show(r.left+r.width/2,r.top+r.height/2)};
 if(e.dataset.ch||e.dataset.sc){e.tabIndex=0;e.setAttribute('role','button');e.setAttribute('aria-label',e.dataset.t);e.classList.add('hit');e.onclick=()=>{if(e.dataset.ch)st.ch=st.ch===e.dataset.ch?'all':e.dataset.ch;else st.scent=e.dataset.sc;$('tip').style.opacity=0;draw()};e.onkeydown=v=>{if(v.key==='Enter'||v.key===' '){v.preventDefault();e.onclick()}}}})}
function stock(){const demFrom=new Date(last);demFrom.setDate(demFrom.getDate()-55);const f=demFrom.toLocaleDateString('sv-SE'),dq={},ds={};D.S.forEach(s=>{if(s[0]>=f&&s[2]){dq[s[2]]=(dq[s[2]]||0)+s[3];if(s[1]==='store')ds[s[2]]=(ds[s[2]]||0)+s[3]}});
 return D.P.filter(p=>!/클래스/.test(p.n)).map(p=>{const L=D.L.filter(l=>l[0]===p.id&&l[2]==='OK'),q=sum(L,l=>l[3]);return{n:pname(p.n),q,wk:(dq[p.id]||0)/8,sw:(ds[p.id]||0)/8,store:sum(L.filter(l=>l[1]==='매장'),l=>l[3]),fac:sum(L.filter(l=>l[1]==='공장'),l=>l[3]),uc:q?sum(L,l=>l[3]*l[4])/q:0,has:D.T.includes(p.id),hold:!q&&D.L.some(l=>l[0]===p.id&&l[2]==='HOLD')}}).filter(p=>p.has&&!p.hold&&(p.q||p.wk)).map(p=>({...p,gap:Math.round(p.q-p.wk*st.weeks)}))}

const manw=n=>man(n)+'원',sg=n=>(n>0?'+':n<0?'−':'')+man(Math.abs(n)),up=(a,b)=>b?(a/b-1):null,pct1=r=>r==null?'비교 없음':(r>=0?'+':'−')+(Math.abs(r)*100).toFixed(1)+'%';
const josa=(w,a,b)=>{const c=w.charCodeAt(w.length-1);return w+(c>=0xAC00&&c<=0xD7A3?((c-0xAC00)%28?a:b):!/ml$/.test(w)&&/(ng|[lmn]|Jane|AnnE)$/i.test(w)?a:b)};
const vs=(x,y,A,B)=>x/y>=3?`${(x/y).toFixed(x/y<10?1:0)}배로 ${B==='고'?'늘었고':'늘었습니다'}`:`${pc(Math.abs(x/y-1))} ${x<y?'적':'많'}${B==='고'?(x<y?'고':'고'):'습니다'}`;
const short=c=>CHN[c].replace(' 선물하기','').replace('·채널 미지정',''),nm=c=>c==='all'?'전체':CHN[c],T=(e,t)=>`data-t="${esc(t)}"`;
const spark=(v,w=96,h=26)=>{const mx=Math.max(...v,1),mn=Math.min(...v,0),X=i=>3+i*(w-8)/Math.max(1,v.length-1),Y=x=>h-4-(x-mn)/(mx-mn||1)*(h-8);return `<svg width="${w}" height="${h}" style="display:inline-block;vertical-align:middle" aria-hidden="true"><path d="M${v.map((x,i)=>X(i)+' '+Y(x)).join('L')}" fill="none" stroke="var(--mid)" stroke-width="1.8"/><circle cx="${X(v.length-1)}" cy="${Y(v.at(-1))}" r="3" fill="var(--ink)"/></svg>`};
const dodge=(a,gap,lo,hi)=>{a.sort((x,y)=>x.y-y.y);a.forEach((o,i)=>o.ly=Math.max(o.y,i?a[i-1].ly+gap:lo));let over=a.length?a.at(-1).ly-hi:0;if(over>0)for(let i=a.length-1,l=hi;i>=0;i--){a[i].ly=Math.min(a[i].ly,l);l=a[i].ly-gap}return a};
const draws=(id,h,f)=>{const el=$(id),w=Math.max(300,el.clientWidth);el.innerHTML=`<svg width="${w}" height="${h}" role="img">${f(w)}</svg>`};
// 매장 고정비(인건비·임차·시향지)는 매장 몫으로 본다
function mny(rows,ch,days,of){const s=st.ch;st.ch='all';const a=money(rows,days,of);st.ch=s;if(ch!=='all'&&ch!=='store'){a.left+=a.fx;a.fx=0}return a}
st.n=3;
function draw(){ // 목표와 비용이 없으면 임시값으로 그린 뒤 그 값이 쓰인 부분을 비운다
 const keep=B,cf=ready();root.querySelector('.wrap').classList.toggle('nocfg',!cf);
 if(!cf)B={goalStore:1,goalOn:1,share:0,feeStore:0,feeKakao:0,ship:0,cost:0,fixed:0};
 try{paint(cf)}finally{B=keep}
 $('hg').textContent=cf?'목표를 달성했나':'채널별로 얼마나 팔았나';
 if(!cf)['h1','p1','c1','h6','p6','c6','ck','h7','p7','l7','c7','t7'].forEach(i=>$(i).innerHTML='');
}
function paint(cf){
 const part=st.m===last.slice(0,7),day=part?+last.slice(8):dim(st.m),pm=prev(st.m),of=dim(st.m),hasP=months.includes(pm),pd=part?Math.min(day,dim(pm)):dim(pm),ch=st.ch,all=ch==='all',PL=part?`${ml(pm)} 같은 기간`:ml(pm);
 const cur=D.S.filter(s=>s[0].startsWith(st.m)),pre=hasP?D.S.filter(s=>s[0].startsWith(pm)&&+s[0].slice(8)<=pd):[],by=(r,c)=>c==='all'?r:r.filter(s=>s[1]===c),amt=r=>sum(r,s=>s[4]),C=by(cur,ch),Q=by(pre,ch),g=amt(C),pg=amt(Q),on=amt(cur.filter(s=>isOn(s[1]))),pon=amt(pre.filter(s=>isOn(s[1]))),sto=amt(by(cur,'store')),tot=amt(cur),ptot=amt(pre);
 const M6=months.filter(m=>m<=st.m).slice(-6),mo=(c,m)=>amt(by(D.S.filter(s=>s[0].startsWith(m)),c)),a=mny(C,ch,day,of),b=mny(Q,ch,pd,dim(pm)),K=stock(),lack=K.filter(p=>p.gap<0).sort((x,y)=>x.gap-y.gap),over=K.filter(p=>p.gap>0).sort((x,y)=>y.gap*y.uc-x.gap*x.uc),pace=day/of,gS=B.goalStore*1e4,gO=B.goalOn*1e4;
 $('chs').innerHTML=[['all','전체'],...CH.slice(0,5)].map(([k,n])=>`<button class="b" data-c="${k}" aria-pressed="${ch===k}">${n}</button>`).join('');$('chs').querySelectorAll('button').forEach(e=>e.onclick=()=>pick(e.dataset.c));
 // 향별 집계
 const sc=r=>{const o={};r.forEach(s=>{const p=PM[s[2]],c=p&&scentOf(p.n);if(c){const x=o[c]=o[c]||{a:0,q:0,z:{}};x.a+=s[4];x.q+=s[3];const z=p.n.match(/(10|30|50)ml$/)[0];x.z[z]=(x.z[z]||0)+s[3]}});return o},sN=sc(C),sP=sc(Q),names=[...new Set([...Object.keys(sN),...Object.keys(sP)])],dl=names.map(n=>({n,a:sP[n]?.a||0,b:sN[n]?.a||0})).filter(o=>o.a||o.b).map(o=>({...o,d:o.b-o.a})).sort((x,y)=>x.d-y.d);
 const why=n=>{const zs=['10ml','30ml','50ml'].map(z=>[z,(sN[n]?.z[z]||0)-(sP[n]?.z[z]||0)]).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]))[0];return zs&&zs[1]?`${zs[0]} ${zs[1]>0?'+':'−'}${Math.abs(zs[1])}병이 가장 큰 변화`:'판매량 변화 없음'};
 const big=(hasP&&pg&&g&&dl.length)?(g<pg?dl[0]:dl.at(-1)):null,r=hasP?up(g,pg):null,less=r!=null&&r<0,rt=r==null?'':g/pg>=3?`${PL}의 ${vs(g,pg,'','고')}`:`${PL}보다 ${vs(g,pg,'','고')}`;
 // 결론과 요약 3줄
 $('asof').textContent=`메디센츠 ${st.m.replace('-','년 ').replace(' 0',' ')}월 경영 보고 · 매출 ${last}까지 · 재고는 ERP에 마지막으로 저장된 ${D.asof} 기준`;
 $('lead').textContent=!g?`${nm(ch)}의 ${ml(st.m)} 매출이 없습니다`:all&&cf?`${ml(st.m)} 매출은 ${r==null?manw(g)+'이고':rt}, 온라인은 목표의 ${pc(on/gO)}입니다`:`${all?'':nm(ch)+' '}${ml(st.m)} 매출은 ${manw(g)}${r==null?'입니다':`으로 ${PL}${g/pg>=3?'의':'보다'} ${vs(g,pg,'','다')}`}`;
 $('sum').innerHTML=[!cf?[`매장 ${manw(sto)} · 온라인 ${manw(on)}`,'목표와 비용이 정해지지 않아 목표 달성률과 남는 돈은 뺐습니다. 나머지는 ERP 기록에서 자동으로 계산합니다.']:[`매장 ${pc(sto/gS)} · 온라인 ${pc(on/gO)}`,`목표 대비 달성률입니다. ${part?`${of}일 중 ${day}일이 지나 ${pc(pace)}가 제 속도입니다. 온라인은 제 속도보다 ${on<gO*pace?manw(gO*pace-on)+' 모자랍니다.':manw(on-gO*pace)+' 앞섭니다.'}`:`온라인은 목표보다 ${on<gO?manw(gO-on)+' 모자랐습니다.':manw(on-gO)+' 많았습니다.'}`}`],
  big&&big.d?[`${big.n} ${sg(big.d)}원`,`향수 중 매출이 가장 크게 ${big.d<0?'줄어든':'늘어난'} 향입니다. ${PL} ${manw(big.a)}에서 ${manw(big.b)}이 됐고, ${why(big.n)}입니다.`]:['비교 자료',hasP?'향별로 비교할 매출이 없습니다.':'지난달 자료가 없어 비교하지 않았습니다.'],
  ['다음 조치',lack.length?`${lack.slice(0,3).map(p=>`${p.n} ${-p.gap}개`).join(', ')}를 먼저 만들고, ${over[0]?.n||''} 등 남는 재고 ${manw(sum(over,p=>p.gap*p.uc))}(원가)을 줄입니다.`:'8주 안에 모자라는 제품이 없습니다.']].map(x=>`<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('');
 // KPI
 const big1=(n,u)=>`<b>${n}<small>${u}</small></b>`,mm=n=>man(n).replace('만',''),kv=(v,l,rg)=>{const mx=Math.max(...v,1),n=v.length,X=i=>4+i*232/Math.max(1,n-1);return `<svg viewBox="0 0 240 66"><path d="M${v.map((x,i)=>X(i)+' '+(44-x/mx*36)).join('L')}" fill="none" stroke="var(--mid)" stroke-width="2"/><circle cx="${X(n-1)}" cy="${44-v.at(-1)/mx*36}" r="4" fill="var(--ink)"/><text class="s" x="0" y="63">${l}</text><text class="s" x="240" y="63" text-anchor="end">${rg}</text></svg>`},two=(x,y,lx,ly)=>{const mx=Math.max(Math.abs(x),Math.abs(y),1);return `<svg viewBox="0 0 240 66">${[[x,lx,'var(--soft)'],[y,ly,'var(--dark)']].map(([v,l,c],i)=>`<text class="s" x="0" y="${17+i*28}">${l}</text><rect x="44" y="${6+i*28}" width="${Math.max(2,Math.abs(v)/mx*122)}" height="15" fill="${v<0?'var(--key)':c}"/><text x="${50+Math.abs(v)/mx*122}" y="${18+i*28}">${man(v)}</text>`).join('')}</svg>`};
 const V=M6.map(m=>mo(ch,m)),sh=M6.map(m=>{const t=mo('all',m);return t?(all?['kakao','wc','nss','mall'].reduce((q,c)=>q+mo(c,m),0):mo(ch,m))/t:0}),okN=K.length-lack.length,shN=all?on/tot:g/tot;
 $('kpi').innerHTML=[[all?'총매출':nm(ch)+' 매출',big1(mm(g),'만원'),r==null?'비교할 지난달 자료가 없습니다':`${PL} ${manw(pg)}보다 ${manw(Math.abs(g-pg))} ${less?'적음':'많음'}`,kv(V,`${ml(M6[0])} ${man(V[0])}`,`${ml(st.m)} ${man(V.at(-1))}`),`${ml(st.m)} 매출\n${won(g)}\n${PL} ${won(pg)} (${pct1(r)})`],
  [ch==='all'||ch==='store'?'남는 돈 (추정)':'수수료와 원가를 뺀 돈 (추정)',big1(mm(a.left),'만원'),g?`매출의 ${pc(a.left/g)}${hasP?`, ${PL}은 ${pg?pc(b.left/pg):'0%'}`:''}`:'매출 없음',hasP?two(b.left,a.left,ml(pm),ml(st.m)):'',`남는 돈 (추정)\n${ml(st.m)} ${won(a.left)}${hasP?`\n${PL} ${won(b.left)}`:''}`],
  [all?'온라인 비중':'전체 매출에서 차지하는 비중',big1(tot?(shN*100).toFixed(1):'0','%'),all&&!cf?`온라인 ${manw(on)}, 전체 ${manw(tot)}`:all?`목표 ${B.share}%보다 ${(B.share-shN*100).toFixed(1)}%p 낮음`.replace(/(-[\d.]+)%p 낮음/,(m,x)=>Math.abs(x)+'%p 높음'):`${ml(st.m)} 전체 ${manw(tot)} 중 ${manw(g)}`,kv(sh,`${ml(M6[0])} ${pc(sh[0])}`,`${ml(st.m)} ${pc(sh.at(-1))}`),`비중 추이\n${M6.map((m,i)=>ml(m)+' '+pc(sh[i])).join('\n')}`],
  ['8주 버티는 제품',big1(okN,`/${K.length}종`),`${lack.length}종은 8주 안에 떨어집니다 (전체 재고 기준)`,`<svg viewBox="0 0 240 66">${K.map((_,i)=>{const n=Math.ceil(K.length/2);return `<rect x="${i%n*(240/n)}" y="${8+(i>=n?21:0)}" width="${240/n-2.5}" height="17" fill="${i<okN?'var(--mid)':'var(--key)'}"/>`}).join('')}</svg>`,`8주 안에 모자라는 제품\n${lack.map(p=>p.n+' '+p.gap+'개').join('\n')}`]].filter((_,i)=>cf||i!==1).map(k=>`<div class="kc" tabindex="0" ${T(0,k[4])}><span>${k[0]}</span>${k[1]}<p>${k[2]}</p>${k[3]}</div>`).join('');
 // 목표선 막대 + 실적표
 const paceT=(id,rows,ln,heads,tl)=>{const mx=Math.min(220,Math.max(104,...rows.map(x=>x.r*100)))*($(id).clientWidth<560?1.55:1.17),L=100/mx*100;$(id).innerHTML=`<table class="pace"><tr><th></th><th class="bh" style="height:30px"><em style="left:${L}%">${ln.replace(' 100%','<span class="o3"> 100%</span>')}</em>${tl?`<em class="t" style="left:${tl*L}%">${day}일 속도</em>`:''}</th>${heads.map((h,i)=>`<th class="${['','o2','','o'][i]}">${h}</th>`).join('')}</tr>${rows.map(x=>`<tr class="${x.on?'on':''}" ${x.c?`data-ch="${x.c}" tabindex="0" role="button"`:''} ${T(0,x.t)}><td>${x.n}</td><td class="bc"><div style="width:${Math.min(x.r*100,220)/mx*100}%"><span>${x.lb||(x.r*100).toFixed(1)+'%'}</span></div><i style="left:${L}%"></i>${tl?`<i class="t" style="left:${tl*L}%"></i>`:''}</td><td>${manw(x.a)}</td><td class="o2">${x.b==null?'–':manw(x.b)}</td><td>${x.b==null?'–':sg(x.a-x.b)+'원'}</td><td class="o">${spark(x.s)}</td></tr>`).join('')}</table>`;$(id).querySelectorAll('tr[data-ch]').forEach(e=>{e.onclick=()=>pick(ch===e.dataset.ch?'all':e.dataset.ch);e.onkeydown=v=>{if(v.key==='Enter')e.onclick()}})};
 const online=m=>['kakao','wc','nss','mall'].reduce((q,c)=>q+mo(c,m),0),G=[['매장·온라인 합계',sto+on,gS+gO,M6.map(m=>mo('store',m)+online(m))],['인사동 매장',sto,gS,M6.map(m=>mo('store',m)),'store'],['온라인 4개 채널',on,gO,M6.map(online)]].map(x=>({n:x[0],a:x[1],b:x[2],r:x[1]/x[2],s:x[3],c:x[4],t:`${x[0]} ${(x[1]/x[2]*100).toFixed(1)}%\n실적 ${won(x[1])}\n목표 ${won(x[2])}\n${x[1]<x[2]?won(x[2]-x[1])+' 부족':won(x[1]-x[2])+' 초과'}`})),wi=G[1].r<G[2].r?1:2;(all?G[wi]:ch==='store'?G[1]:G[2]).on=1;
 const go1=G.find(x=>x.on);$('h1').textContent=all&&G.slice(1).every(x=>x.r>=1)?'매장과 온라인 모두 목표를 넘겼습니다':`${josa(go1.n.replace(' 4개 채널',''),'은','는')} 목표의 ${pc(go1.r)}로 ${go1.r>=1?'목표를 넘겼습니다':part?(go1.r>=pace-.01?'제 속도로 가고 있습니다':`제 속도보다 ${((pace-go1.r)*100).toFixed(0)}%p 뒤처져 있습니다`):'목표에 못 미쳤습니다'}`;$('p1').textContent=`굵은 점선이 월 목표 100%입니다.${part?` 옅은 점선은 ${day}일까지 왔어야 할 위치(${pc(pace)})입니다.`:''}`;
 paceT('c1',G,'목표 100%',['실적','목표','차이','최근 6개월'],part?pace:0);
 const cr=CH.slice(0,5).map(([c,n])=>{const x=amt(by(cur,c)),y=amt(by(pre,c));return{n,c,a:x,b:hasP?y:null,r:y?x/y:0,lb:y?null:hasP?(x?'새로 판매':'판매 없음'):'비교 없음',s:M6.map(m=>mo(c,m)),t:`${n}\n${ml(st.m)} ${won(x)}\n${PL} ${won(y)}\n${pct1(up(x,y))}`}}),cw=cr.filter(x=>x.b).sort((x,y)=>(x.a-x.b)-(y.a-y.b)),cx=all?cw[0]:cr.find(x=>x.c===ch);if(cx)cx.on=1;
 $('h2').textContent=!hasP?'채널별 매출':all?(cw[0]&&cw[0].a<cw[0].b?`${short(cw[0].c)} 매출이 ${manw(cw[0].b-cw[0].a)} 줄어 감소 폭이 가장 큽니다`:'모든 채널이 지난달보다 늘었습니다'):cx.b?`${short(ch)} 매출은 ${PL}의 ${cx.r>=3?cx.r.toFixed(1)+'배':pc(cx.r)}입니다`:`${short(ch)}은 ${PL}에 매출이 없었습니다`.replace('스토어은','스토어는').replace('카카오은','카카오는');$('p2').textContent=`채널별 목표가 따로 없어 ${PL} 매출을 100%로 놓았습니다. 줄을 누르면 화면 전체가 그 채널로 바뀝니다.`;
 paceT('c2',cr,`${PL} 100%`,[ml(st.m),PL,'차이','최근 6개월'],0);
 // 슬로프 1: 향 순위
 $('span').innerHTML=[3,6].map(n=>`<button class="b" data-n="${n}" aria-pressed="${st.n===n}">${n}개월</button>`).join('');$('span').querySelectorAll('button').forEach(e=>e.onclick=()=>{st.n=+e.dataset.n;draw()});
 const MS=months.filter(m=>m<=st.m).slice(-st.n),SM=MS.map(m=>sc(by(D.S.filter(s=>s[0].startsWith(m)),ch))),RK=SM.map(o=>Object.keys(o).filter(n=>o[n].a>0).sort((x,y)=>o[y].a-o[x].a)),sn=[...new Set(RK.flat())],rk=(i,n)=>{const k=RK[i].indexOf(n);return k<0?null:k+1},E=MS.length-1,mv=sn.map(n=>({n,d:E&&rk(0,n)&&rk(E,n)?rk(0,n)-rk(E,n):0,n0:rk(E,n)||99})).sort((x,y)=>(x.n0>8)-(y.n0>8)||Math.abs(y.d)-Math.abs(x.d)||x.n0-y.n0),pickS=st.scent&&sn.includes(st.scent)?st.scent:null,hi=pickS||mv[0]?.n;
 if(hi&&sn.length){let e0=0;while(e0<E&&!rk(e0,hi))e0++;const i0=e0<E?rk(e0,hi):null,i1=rk(E,hi);let ps=-1,pb=-1;for(let i=0;i<E;i++){const p=rk(i,hi),q=rk(i+1,hi);if(p&&q&&Math.abs(p-q)>=pb){pb=Math.abs(p-q);ps=i}}$('h3').textContent=i0&&i1?(i0===i1?`${josa(hi,'은','는')} ${ml(MS[e0])}과 같은 ${i1}위입니다`:`${josa(hi,'이','가')} ${ml(MS[e0])} ${i0}위에서 ${ml(st.m)} ${i1}위로 ${i0>i1?'올랐습니다':'내려갔습니다'}`):i1?`${josa(hi,'은','는')} ${ml(st.m)} ${i1}위입니다`:`${josa(hi,'은','는')} ${ml(st.m)} 판매가 없습니다`;
  $('p3').textContent=`향별 월매출 순위입니다. 향 이름을 누르면 강조가 바뀝니다.${part?` ${ml(st.m)}은 ${day}일까지입니다.`:''}`;
  const N=Math.max(...RK.map(x=>x.length)),rh=30,top=74,H=top+N*rh+20;
  draws('c3',H,w=>{const x0=w<460?104:134,x1=w-(w<460?118:150),X=i=>E?x0+(x1-x0)*i/E:x1,Y=k=>top+(k-1)*rh+8;let o=MS.map((m,i)=>`<path d="M${X(i)} ${top-6}V${H-24}" stroke="var(--line)"/><text class="s" x="${X(i)}" y="${H-4}" text-anchor="middle">${ml(m)}</text>`).join('');
   const line=(n,k)=>{const col=k?'var(--key)':'var(--mid)';let s='';for(let i=0;i<E;i++){const p=rk(i,n),q=rk(i+1,n);if(p&&q)s+=`<path d="M${X(i)} ${Y(p)}L${X(i+1)} ${Y(q)}" stroke="${col}" stroke-width="${k?3.5:1.4}" opacity="${k?1:.75}"/>`}MS.forEach((m,i)=>{const p=rk(i,n);if(p)s+=`<circle cx="${X(i)}" cy="${Y(p)}" r="${k?5.5:4}" fill="${col}"/>`});
    const l=rk(0,n),e=rk(E,n),cl=k?'k':'';if(l&&E)s+=`<text class="${cl}" x="${x0-11}" y="${Y(l)+4.5}" text-anchor="end">${l}위 ${esc(n)}</text>`;if(e)s+=`<text class="${cl}" x="${x1+11}" y="${Y(e)+4.5}">${e}위 ${esc(n)}</text>`;
    return `<g class="hit" data-sc="${esc(n)}" data-t="${esc(n)}\n${MS.map((m,i)=>`${ml(m)} ${rk(i,n)?rk(i,n)+'위 · '+manw(SM[i][n].a)+' · '+SM[i][n].q+'병':'판매 없음'}`).join('\n')}">${s}</g>`};
   o+=sn.filter(n=>n!==hi).map(n=>line(n,0)).join('')+line(hi,1);
   if(ps>=0){const mx=(X(ps)+X(ps+1))/2,my=(Y(rk(ps,hi))+Y(rk(ps+1,hi)))/2,A=SM[ps][hi],Z=SM[ps+1][hi],dy=m=>m===last.slice(0,7)?+last.slice(8):dim(m),zs=['10ml','30ml','50ml'].map(z=>[z,(Z.z[z]||0)/dy(MS[ps+1])*30-(A.z[z]||0)/dy(MS[ps])*30]).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]))[0],t1=`하루 평균 ${man(A.a/dy(MS[ps]))} → ${man(Z.a/dy(MS[ps+1]))}원`,t2=Math.abs(zs[1])>=.5?`${zs[0]}가 30일에 ${Math.abs(zs[1]).toFixed(0)}병 ${zs[1]>0?'더':'덜'} 팔림`:'판매량은 비슷함',bw=196,bx=Math.min(Math.max(mx-bw/2,0),w-bw);o+=`<path d="M${mx} 52V${my}" stroke="var(--ink)"/><rect x="${bx}" y="4" width="${bw}" height="48" rx="4" fill="var(--card)" stroke="var(--ink)"/><text class="w" x="${bx+bw/2}" y="24" text-anchor="middle">${t1}</text><text class="s" x="${bx+bw/2}" y="42" text-anchor="middle">${t2}</text><circle cx="${mx}" cy="${my}" r="5" fill="var(--card)" stroke="var(--ink)" stroke-width="2"/>`}return o})}
 else{$('h3').textContent='향별 순위를 매길 매출이 없습니다';$('p3').textContent='이 기간의 매출에는 향 이름이 기록돼 있지 않습니다.';$('c3').innerHTML=''}
 // 슬로프 2: 같은 기간 매출액
 const hv=st.scent&&names.includes(st.scent)?st.scent:big?.n;
 if(hv&&hasP&&pg&&g){const o=dl.find(x=>x.n===hv);$('h4').textContent=!o.a?`${PL}에 안 팔린 ${josa(hv,'이','가')} ${manw(o.b)} 팔렸습니다`:!o.b?`${PL}에 ${manw(o.a)} 팔린 ${josa(hv,'이','가')} ${ml(st.m)}에는 안 팔렸습니다`:`${hv} 매출은 ${manw(o.a)}에서 ${josa(man(o.b)+'원','으로','로')} ${o.d<0?'줄었습니다':o.d>0?'늘었습니다':'같습니다'}`;const dn=dl.filter(x=>x.d<0).length;$('p4').textContent=`${josa(PL,'과','와')} 비교한 향별 매출액입니다. ${names.length}개 향 중 ${dn}개가 줄었습니다.`;
  const H=74+Math.max(names.length*30,260)+20;draws('c4',H,w=>{const x0=w<460?132:168,x1=w-(w<460?132:168),mx=Math.max(...dl.flatMap(x=>[x.a,x.b]),1),mnv=Math.max(1e4,Math.min(...dl.flatMap(x=>[x.a,x.b]).filter(v=>v>0))),LG=Math.log(mx/mnv)||1,Y=v=>v>=mnv?H-90-Math.log(v/mnv)/LG*(H-134):H-40;const L=dodge(dl.map(x=>({n:x.n,y:Y(x.a)})),19,40,H-32),Rr=dodge(dl.map(x=>({n:x.n,y:Y(x.b)})),19,40,H-32),ly=(A,n)=>A.find(x=>x.n===n).ly;
   const row=(x,k)=>{const col=k?'var(--key)':x.d<0?'var(--dark)':'var(--mid)',l=ly(L,x.n),q=ly(Rr,x.n);return `<g class="hit" data-sc="${esc(x.n)}" data-t="${esc(x.n)}\n${PL} ${won(x.a)}\n${ml(st.m)} ${won(x.b)}\n${sg(x.d)}원 (${pct1(up(x.b,x.a))})\n${why(x.n)}"><path d="M${x0-7} ${l}L${x0} ${Y(x.a)}L${x1} ${Y(x.b)}L${x1+7} ${q}" fill="none" stroke="${col}" stroke-width="${k?3.5:1.4}" ${x.d>=0&&!k?'stroke-dasharray="5 3"':''}/><circle cx="${x0}" cy="${Y(x.a)}" r="${k?5.5:3.5}" fill="${col}"/><circle cx="${x1}" cy="${Y(x.b)}" r="${k?5.5:3.5}" fill="${col}"/><text class="${k?'k':''}" x="${x0-12}" y="${l+4.5}" text-anchor="end">${esc(x.n)} ${man(x.a)}</text><text class="${k?'k':''}" x="${x1+12}" y="${q+4.5}">${man(x.b)} ${esc(x.n)}</text></g>`};
   return `<text class="s" x="${x0}" y="16" text-anchor="middle">${PL}</text><text class="s" x="${x1}" y="16" text-anchor="middle">${ml(st.m)}${part?` (${day}일까지)`:''}</text><path d="M${x0} 26V${H-24}M${x1} 26V${H-24}" stroke="var(--line)"/>`+dl.filter(x=>x.n!==hv).map(x=>row(x,0)).join('')+row(o,1)+`<text class="s" x="${w/2}" y="${H-2}" text-anchor="middle">실선은 줄어든 향, 점선은 늘어난 향. 선이 가파를수록 증감률이 큽니다</text>`})}
 else{$('h4').textContent=hasP&&!pg?`${PL}에 매출이 없어 비교하지 않았습니다`:'비교할 향별 매출이 없습니다';$('p4').textContent='';$('c4').innerHTML=''}
 // 겹친 막대: 제품군
 const gp=GN.map((n,i)=>({n,a:amt(Q.filter(s=>grp(s)===i)),b:amt(C.filter(s=>grp(s)===i))})).filter(x=>x.a||x.b),gw=gp.slice().sort((x,y)=>g<pg?(x.b-x.a)-(y.b-y.a):(y.b-y.a)-(x.b-x.a))[0];
 $('h5').textContent=hasP&&gw?`${gw.n} 매출이 ${manw(Math.abs(gw.b-gw.a))} ${gw.b<gw.a?'줄어':'늘어'} 전체 변화에 가장 크게 작용했습니다`:'제품군별 매출';$('p5').textContent=`제품군별 매출을 ${josa(PL,'과','와')} 겹쳐 봅니다.`;$('l5').innerHTML=`<span><i style="background:var(--soft)"></i>${PL}</span><span><i style="background:var(--dark)"></i>${ml(st.m)}</span><span>막대 위는 ${ml(st.m)} 매출, 아래는 증감률</span>`;
 draws('c5',250,w=>{const mx=Math.max(1,...gp.flatMap(x=>[x.a,x.b])),bw=w/Math.max(gp.length,1),Y=v=>200-v/mx*170;return `<path d="M0 200H${w}" stroke="var(--mid)"/>`+gp.map((x,i)=>{const c=bw*(i+.5),W=Math.min(84,bw*.7),k=x===gw&&hasP;return `<g ${T(0,`${x.n}\n${ml(st.m)} ${won(x.b)}\n${PL} ${won(x.a)}\n${pct1(up(x.b,x.a))}`)}><rect x="${c-W/2}" y="${Y(x.a)}" width="${W}" height="${200-Y(x.a)}" fill="var(--soft)"/><rect x="${c-W/4}" y="${Y(x.b)}" width="${W/2}" height="${200-Y(x.b)}" fill="var(--${k?'key':'dark'})"/><text class="w" x="${c}" y="${Y(x.b)-6}" text-anchor="middle">${man(x.b)}</text><text x="${c}" y="220" text-anchor="middle">${w<520?x.n.replace('룸스프레이·','').replace('제품 ',''):x.n}</text><text class="${k?'k':'w'}" x="${c}" y="239" text-anchor="middle">${x.a?pct1(up(x.b,x.a)):hasP?'새로 판매':''}</text></g>`}).join('')});
 $('t5').innerHTML=`<table><tr><th>향</th><th>${PL}</th><th>${ml(st.m)}</th><th>차이</th><th>병 수</th></tr>${dl.slice().sort((x,y)=>y.b-x.b).map(x=>`<tr><td>${esc(x.n)}</td><td>${won(x.a)}</td><td>${won(x.b)}</td><td>${sg(x.d)}원</td><td>${sP[x.n]?.q||0} → ${sN[x.n]?.q||0}</td></tr>`).join('')}${gp.map(x=>`<tr><td>${x.n}</td><td>${won(x.a)}</td><td>${won(x.b)}</td><td>${sg(x.b-x.a)}원</td><td>–</td></tr>`).join('')}</table>`;
 // 3단 생키
 const cs=(all?CH.map(c=>c[0]):[ch]).map(c=>({c,m:mny(by(cur,c),c,day,of)})).filter(x=>x.m.g>0),KP=[['cost','제품 원가'],['fee','판매 수수료'],['fx','매장 고정비'],['vat','부가세'],['ship','배송비'],['left','남는 돈']],loss=cs.filter(x=>x.m.left<0);
 const dv=KP.map(([k,n])=>({k,n,v:sum(cs,x=>Math.max(0,x.m[k]))})).filter(x=>x.v>0),tc=sum(dv,x=>x.v),bigc=dv.filter(x=>x.k!=='left').sort((x,y)=>y.v-x.v)[0],okS=Math.abs(sum(cs,x=>x.m.g)-g)<1&&(loss.length||Math.abs(tc-g)<1);
 $('ck').textContent=okS?'합계 100% 일치':loss.length?'비용이 매출보다 큼':'합계 확인 필요';$('h6').textContent=g?`매출 ${manw(g)} 중 ${bigc.n}로 ${manw(bigc.v)}이 나갔습니다`:'이 기간에는 매출이 없습니다';$('p6').textContent=all?'매출이 채널을 거쳐 비용과 남는 돈으로 나뉜 흐름입니다. 채널을 누르면 그 채널만 봅니다.':`${nm(ch)} 매출이 비용과 남는 돈으로 나뉜 흐름입니다.${ch==='wc'||ch==='nss'||ch==='mall'?' 이 채널의 수수료와 배송비는 자료가 없어 빠졌습니다.':''}`;
 if(g>0)draws('c6',400,w=>{const SH=400,bar=12,lx=all?62:w<460?92:112,rx=w-(w<460?118:138),mxx=all?lx+(rx-lx)*.45:lx,pad=20,s=Math.min((SH-pad*(dv.length-1)-10)/tc,(SH-pad*(cs.length-1)-10)/g);const lay=(A,f,p)=>{const h=sum(A,x=>f(x)*s)+p*(A.length-1);let y=(SH-h)/2;A.forEach(x=>{x.y=y;x.h=f(x)*s;x.o=0;y+=x.h+p})};lay(cs,x=>x.m.g,pad+(cs.length>1?6:0));lay(dv,x=>x.v,pad);
  const rib=(xa,ya,xb,yb,h,k,t)=>{const q=(xa+xb)/2;return `<path d="M${xa} ${ya}C${q} ${ya} ${q} ${yb} ${xb} ${yb}v${Math.max(h,.8)}C${q} ${yb+h} ${q} ${ya+h} ${xa} ${ya+h}z" fill="var(--${k?'key':'mid'})" opacity="${k?.5:.27}" ${T(0,t)}/>`};let o='';
  if(all){let y=(SH-g*s)/2;o+=`<rect x="${lx-bar}" y="${y}" width="${bar}" height="${g*s}" fill="var(--dark)"/><text class="w" x="0" y="${SH/2-3}">총매출</text><text x="0" y="${SH/2+15}">${man(g)}</text>`;cs.forEach(x=>{o+=rib(lx,y,mxx,x.y,x.h,0,`총매출 → ${CHN[x.c]}\n${won(x.m.g)}\n매출의 ${pc(x.m.g/g)}`);y+=x.h})}
  cs.forEach(x=>{const X0=all?mxx+bar:mxx;dv.forEach(d=>{const v=Math.max(0,x.m[d.k]);if(!v)return;const h=v*s;o+=rib(X0,x.y+x.o,rx,d.y+d.o,h,d===bigc,`${CHN[x.c]} → ${d.n}\n${won(v)}\n${short(x.c)} 매출의 ${pc(v/x.m.g)}`);x.o+=h;d.o+=h});o+=`<g ${all&&x.c!=='etc'?`class="hit" data-ch="${x.c}"`:''} ${T(0,`${CHN[x.c]}\n${won(x.m.g)}`)}><rect x="${all?mxx:mxx-bar}" y="${x.y}" width="${bar}" height="${Math.max(x.h,1.5)}" fill="var(--dark)"/>`+(all?`<text x="${mxx-6}" y="${x.y+x.h/2+4.5}" text-anchor="end" stroke="var(--bg)" stroke-width="3" paint-order="stroke">${x.c==='etc'?'기타':short(x.c).replace('인사동 ','')} ${man(x.m.g)}</text>`:`<text class="w" x="0" y="${SH/2-3}">${short(x.c)}</text><text x="0" y="${SH/2+15}">${man(x.m.g)}</text>`)+'</g>'});
  return o+dv.map(d=>`<g ${T(0,`${d.n}\n${won(d.v)}\n매출의 ${pc(d.v/g)}`)}><rect x="${rx}" y="${d.y}" width="${bar}" height="${Math.max(d.h,1.5)}" fill="var(--${d===bigc?'key':'dark'})"/><text class="${d===bigc?'k':d.k==='left'?'w':''}" x="${rx+bar+7}" y="${d.y+d.h/2+4.5}">${d.n} ${man(d.v)}</text></g>`).join('')});else $('c6').innerHTML='';
 // 워터폴: 남는 돈이 왜 달라졌나
 let W;const cmp=hasP&&pg>0&&g>0;if(cmp){const ds=all?[['매장 매출',sto-amt(by(pre,'store'))],['온라인 매출',on-pon],['기타 매출',(tot-sto-on)-(ptot-amt(by(pre,'store'))-pon)]]:[['매출',g-pg]];W=[[PL.replace(' 같은 기간','')+' 남는 돈',b.left,1],...ds,['부가세',b.vat-a.vat],['수수료',b.fee-a.fee],['배송비',b.ship-a.ship],['제품 원가',b.cost-a.cost],['고정비',b.fx-a.fx],[ml(st.m)+' 남는 돈',a.left,1]].filter(x=>x[2]||Math.abs(x[1])>=500)}else W=[['매출',a.g,1],['부가세',-a.vat],['수수료',-a.fee],['배송비',-a.ship],['제품 원가',-a.cost],['고정비',-a.fx],['남는 돈',a.left,1]].filter(x=>x[2]||x[1]);
 const wm=W.filter(x=>!x[2]).sort((x,y)=>a.left<b.left||!cmp?x[1]-y[1]:y[1]-x[1])[0];
 $('h7').textContent=cmp&&!wm?`남는 돈이 ${josa(PL,'과','와')} 거의 같습니다`:cmp?`${wm[0]} ${wm[1]<0?'감소가':'변화가'} 남는 돈을 ${manw(Math.abs(wm[1]))} ${wm[1]<0?'줄였습니다':'늘렸습니다'}`.replace(/(부가세|수수료|배송비|제품 원가|고정비) 감소가/,'$1 증가가').replace('매출 변화가','매출 증가가').replace(/(부가세|수수료|배송비|제품 원가|고정비) 변화가/,'$1 감소가'):g?a.left<0?`비용이 매출보다 ${manw(-a.left)} 많습니다`:`비용을 모두 빼면 ${manw(a.left)}이 남습니다`:'이 기간에는 매출이 없습니다';
 $('p7').textContent=cmp?`${PL} ${manw(b.left)}에서 ${ml(st.m)} ${manw(a.left)}으로 달라진 까닭입니다. 비용이 줄면 막대가 올라갑니다.`:'매출에서 비용을 차례로 뺀 결과입니다.';$('l7').innerHTML=`<span><i style="background:var(--dark)"></i>기준과 결과</span><span><i style="background:var(--soft);border:1px solid var(--mid)"></i>늘린 요인</span><span><i style="background:var(--mid)"></i>줄인 요인</span><span><i style="background:var(--key)"></i>가장 큰 요인</span><span>단위 만원, 추정</span>`;
 if(g>0)draws('c7',340,w=>{let c=0;const bs=W.map(([n,v,e])=>{const x=e?[0,v]:[c,c+v];c=x[1];return{n,v,e,lo:Math.min(...x),hi:Math.max(...x),c}}),mx=Math.max(...bs.map(x=>x.hi),0),mn=Math.min(...bs.map(x=>x.lo),0),Y=v=>26+(mx-v)/(mx-mn||1)*250,bw=w/bs.length;return `<path d="M0 ${Y(0)}H${w}" stroke="var(--mid)"/>`+bs.map((x,i)=>{const k=x.n===wm?.[0]&&!x.e,X=bw*i+bw*.14,Wd=bw*.72,ls=x.n.split(' ');return `<g ${T(0,`${x.n}\n${x.e?won(x.v):(x.v>0?'+':'−')+won(Math.abs(x.v))}`)}><rect x="${X}" y="${Y(x.hi)}" width="${Wd}" height="${Math.max(1.5,Y(x.lo)-Y(x.hi))}" fill="var(--${k?'key':x.e?'dark':x.v>0?'soft':'mid'})" ${!x.e&&x.v>0?'stroke="var(--mid)"':''}/>${i<bs.length-1?`<path d="M${X+Wd} ${Y(x.c)}h${bw*.28}" stroke="var(--mid)"/>`:''}<text class="${k?'k':'w'}" x="${X+Wd/2}" y="${Y(x.hi)-6}" text-anchor="middle">${x.e?mm(x.v):(x.v>0?'+':'−')+mm(Math.abs(x.v))}</text>${ls.length>2?[ls[0],ls.slice(1).join(' ')].map((t,j)=>`<text class="w" x="${X+Wd/2}" y="${302+j*17}" text-anchor="middle">${t}</text>`).join(''):ls.map((t,j)=>`<text class="${k?'k':'s'}" x="${X+Wd/2}" y="${302+j*17}" text-anchor="middle">${t}</text>`).join('')}</g>`}).join('')});else $('c7').innerHTML='';
 $('t7').innerHTML=`<table><tr><th>항목</th>${hasP?`<th>${PL}</th>`:''}<th>${ml(st.m)}</th><th>매출 대비</th></tr>${[['g','매출'],['vat','부가세'],['fee','판매 수수료'],['ship','배송비'],['cost','제품 원가'],['fx','매장 고정비'],['left','남는 돈']].map(([k,n])=>`<tr><td>${n}</td>${hasP?`<td>${won(b[k])}</td>`:''}<td>${won(a[k])}</td><td>${g?pc(a[k]/g):'–'}</td></tr>`).join('')}</table>`;
 // 히트맵
 const HM=months.filter(m=>m<=st.m).slice(-5),wd=(m,k)=>(new Date(+m.slice(0,4),+m.slice(5)-1,k).getDay()+6)%7,hm=HM.map(m=>{const e=m===last.slice(0,7)?+last.slice(8):dim(m),o=Array.from({length:7},()=>({v:0,n:0}));for(let k=1;k<=e;k++)o[wd(m,k)].n++;by(D.S,ch).forEach(s=>{if(s[0].startsWith(m)&&!s[6])o[wd(m,+s[0].slice(8))].v+=s[4]});return o}),av=o=>o.n?o.v/o.n:0,hx=Math.max(1,...hm.flat().map(av)),WD=[...'월화수목금토일'],wt=WD.map((_,i)=>sum(hm,r=>r[i].v)/Math.max(1,sum(hm,r=>r[i].n))),bi=wt.indexOf(Math.max(...wt)),li=wt.indexOf(Math.min(...wt)),ov=sum(hm.flat(),x=>x.v)/Math.max(1,sum(hm.flat(),x=>x.n));
 $('h8').textContent=ov?`${all?'':short(ch)+' '}매출은 ${WD[bi]}요일에 가장 많이 몰립니다`:'요일을 알 수 있는 매출이 없습니다';$('p8').textContent=ov?`최근 ${HM.length}개월 ${WD[bi]}요일은 하루 평균 ${manw(wt[bi])}으로 전체 평균의 ${(wt[bi]/ov).toFixed(1)}배입니다. 가장 적은 날은 ${WD[li]}요일 ${manw(wt[li])}입니다.`:'';$('l8').innerHTML=`<span>0 <i style="width:80px;background:linear-gradient(90deg,rgba(var(--blue),var(--heat0)),rgb(var(--blue)))"></i> ${man(hx)}</span><span><i style="border:3px solid var(--key)"></i>가장 많은 칸</span><span>하루 평균, 단위 만원</span>`;
 $('c8').innerHTML='<div class="hm"><div class="h"></div>'+WD.map(x=>`<div class="h">${x}</div>`).join('')+HM.map((m,i)=>`<div>${ml(m)}</div>`+hm[i].map((o,j)=>{const v=av(o),t=v/hx,dk=root.host.dataset.theme==='dark';return `<div class="c ${v===hx?'mx':''}" style="background:rgba(var(--blue),${+(dk?.12:.1)+t*.88});color:${t>.7?(dk?'#0b1420':'#fff'):'var(--ink)'}" ${T(0,`${ml(m)} ${WD[j]}요일\n하루 평균 ${won(v)}\n${o.n}일 합계 ${won(o.v)}`)}>${v?mm(v):'·'}</div>`}).join('')).join('')+'</div>';
 // 재고 비교 막대
 const lk=lack.slice(0,8),ov2=over.slice(0,6).sort((x,y)=>y.gap-x.gap),rows=[...lk,...ov2];$('h9').textContent=lack.length?`${lack[0].n}이 ${-lack[0].gap}개로 가장 많이 모자랍니다`.replace('ml이','ml가'):'8주 안에 모자라는 제품이 없습니다';$('p9').textContent=`지금 재고에서 8주 판매량을 뺀 수입니다. 왼쪽은 모자라는 ${lack.length}종 중 ${lk.length}종, 오른쪽은 많이 남는 ${ov2.length}종입니다.`;
 draws('c9',rows.length*27+30,w=>{const lw=w<460?132:158,mn=Math.max(1,...lk.map(p=>-p.gap)),mx=Math.max(1,...ov2.map(p=>p.gap)),sp=w-lw-96,sc2=sp/(mn+mx),z=lw+46+mn*sc2;return `<text class="k" x="${z-8}" y="14" text-anchor="end">모자람</text><text class="w" x="${z+8}" y="14" style="fill:rgb(var(--blue))">남음</text><path d="M${z} 20V${rows.length*27+26}" stroke="var(--ink)"/>`+rows.map((p,i)=>{const y=26+i*27,l=Math.max(2,Math.abs(p.gap)*sc2),n=p.gap<0;return `<g ${T(0,`${p.n}\n재고 ${p.q}개 (매장 ${p.store} · 공장 ${p.fac})\n일주일에 ${p.wk.toFixed(1)}개 판매\n${p.wk?(p.q/p.wk).toFixed(1)+'주 버팀':'최근 8주 판매 없음'}`)}><rect x="0" y="${y-3}" width="${w}" height="26" fill="transparent"/><text class="${i===0&&n?'k':''}" x="0" y="${y+14}">${esc(p.n)}</text><rect x="${n?z-l:z}" y="${y}" width="${l}" height="19" fill="${n?'var(--key)':'rgb(var(--blue))'}" opacity="${n&&i?.6:1}"/><text class="w" x="${n?z-l-5:z+l+5}" y="${y+14}" text-anchor="${n?'end':'start'}">${n?'−':'+'}${Math.abs(p.gap)}</text></g>`}).join('')});
 // 4사분면
 const act=K.filter(p=>p.wk>0||p.q>0),med=2,qd=p=>{const w8=p.wk?p.q/p.wk:99;return w8<8?(p.wk>=med?'생산 먼저':'소량 보충'):w8>26&&p.gap>20?'소진 필요':'적정'},cap=40;const f1=act.filter(p=>qd(p)==='생산 먼저').length;$('h10').textContent=f1?`잘 팔리는데 재고가 짧은 제품은 ${f1}종입니다`:'잘 팔리면서 재고가 짧은 제품은 없습니다';$('p10').textContent=`가로는 일주일 판매량, 세로는 버티는 기간입니다. 오른쪽 아래가 먼저 만들 제품입니다. ${cap}주 이상은 맨 위에 모았습니다.`;
 draws('c10',340,w=>{const mx=Math.max(4,...act.map(p=>p.wk)),X=v=>38+Math.sqrt(v/mx)*(w-70),Y=v=>300-Math.sqrt(Math.min(v,cap)/cap)*276;let o=`<rect x="${X(med)}" y="${Y(8)}" width="${w-X(med)}" height="${300-Y(8)}" fill="var(--key)" opacity=".09"/><path d="M38 ${Y(8)}H${w}M${X(med)} 14V300" stroke="var(--mid)" stroke-dasharray="5 4"/><path d="M38 14V300H${w}" fill="none" stroke="var(--mid)"/><text class="s" x="32" y="${Y(8)+4}" text-anchor="end">8주</text><text class="s" x="32" y="${Y(cap)+4}" text-anchor="end">${cap}주</text><text class="s" x="${w}" y="330" text-anchor="end">일주일 판매 ${mx.toFixed(0)}개</text><text class="s" x="${X(med)}" y="318" text-anchor="middle">${med}개</text><text class="k" x="${w-4}" y="${Y(8)+17}" text-anchor="end">생산 먼저</text><text class="s" x="${X(med)-8}" y="52" text-anchor="end">소진 필요</text>`;const used=[[w-70,Y(8)+4,70,18],[X(med)-70,38,70,18]],P=act.map(p=>({p,x:X(p.wk),y:Y(p.wk?p.q/p.wk:cap),q:qd(p)})).sort((x,y)=>(y.q==='생산 먼저')-(x.q==='생산 먼저')||y.p.wk-x.p.wk);
  P.forEach(d=>{used.push([d.x-5,d.y-5,10,10]);o+=`<circle cx="${d.x}" cy="${d.y}" r="${d.q==='생산 먼저'?6.5:5}" fill="var(--${d.q==='생산 먼저'?'key':'mid'})" stroke="var(--bg)" stroke-width="1.5" ${T(0,`${d.p.n}\n일주일 ${d.p.wk.toFixed(1)}개 · 재고 ${d.p.q}개\n${d.p.wk?(d.p.q/d.p.wk).toFixed(1)+'주 버팀':'최근 판매 없음'}\n${d.q}`)}/>`});P.filter(d=>d.q==='생산 먼저'||(d.q==='소진 필요'&&over.indexOf(d.p)<4)).forEach(d=>{const tw=d.p.n.length*7.2;for(const [dx,dy,an] of [[10,4,'start'],[-10,4,'end'],[8,-9,'start'],[-8,-9,'end'],[8,19,'start'],[-8,19,'end'],[0,-24,'start'],[0,33,'start']]){const bx=an==='start'?d.x+dx:d.x+dx-tw,by=d.y+dy-12;if(bx<40||bx+tw>w||by<14||by+15>299||used.some(u=>bx<u[0]+u[2]&&bx+tw>u[0]&&by<u[1]+u[3]&&by+15>u[1]))continue;used.push([bx,by,tw,15]);o+=`<text class="${d.q==='생산 먼저'?'w':'s'}" x="${d.x+dx}" y="${d.y+dy}" text-anchor="${an}">${esc(d.p.n)}</text>`;break}});return o});
 const tb=[...lack.slice(0,6),...over.slice(0,4)];$('t10').innerHTML=`<table><tr><th>제품</th><th>주당 판매</th><th>매장</th><th>공장</th><th>버티는 기간</th><th>판단</th></tr>${tb.map(p=>`<tr><td>${esc(p.n)}</td><td>${p.wk.toFixed(1)}</td><td>${p.store}</td><td>${p.fac}</td><td>${p.wk?(p.q/p.wk).toFixed(1)+'주':'–'}</td><td>${qd(p)==='생산 먼저'?'<b style="color:var(--key)">생산 먼저</b>':qd(p)}</td></tr>`).join('')}</table>`;
 // 할 일
 const mvs=K.filter(p=>p.sw>0&&p.store<p.sw*2&&p.fac>0).map(p=>({n:p.n,v:Math.min(p.fac,Math.ceil(p.sw*2-p.store))})).sort((x,y)=>y.v-x.v).slice(0,4),ld=dim(last.slice(0,7))-+last.slice(8),lo=amt(D.S.filter(s=>s[0].startsWith(last.slice(0,7))&&isOn(s[1]))),out=lack.filter(p=>!p.q),td=[];
 if(lack.length)td.push(['생산',`${lack.slice(0,3).map(p=>`${p.n} ${-p.gap}개`).join(', ')} 생산 계획을 잡습니다`,`8주 판매량을 채우는 수량입니다.${out.length?` 이미 품절된 제품은 ${out.map(p=>p.n).join(', ')}입니다.`:''}`]);
 if(mvs.length)td.push(['재고 이동',`공장에서 매장으로 ${mvs.map(p=>`${p.n} ${p.v}개`).join(', ')}를 보냅니다`,'매장 재고가 2주 판매량보다 적고 공장에 재고가 있는 제품입니다.']);
 if(over.length)td.push(['영업',`${over.slice(0,3).map(p=>p.n).join(', ')} 소진 방법을 정합니다`,`세 제품에서 남는 ${sum(over.slice(0,3),p=>p.gap).toLocaleString()}개는 원가로 ${manw(sum(over.slice(0,3),p=>p.gap*p.uc))}입니다.`]);
 if(cf&&lo<gO&&ld>0)td.push(['온라인',`${+last.slice(5,7)}월 온라인 목표를 지킬지 다시 정할지 결정합니다`,`${manw(gO-lo)}이 남아 ${ld}일 동안 하루 ${manw((gO-lo)/ld)}씩 팔아야 합니다.`]);
 const dn=ls.get('v3do',{}),key=x=>last+x[0];const cnt=()=>$('ptd').textContent=`${td.length}개 중 ${td.filter(x=>dn[key(x)]).length}개를 마쳤습니다. 최신 재고와 매출로 뽑았고, 체크는 이 브라우저에 저장됩니다.`;$('todo').innerHTML=td.map((x,i)=>`<li class="${dn[key(x)]?'on':''}"><input type="checkbox" id="td${i}" ${dn[key(x)]?'checked':''}><span>${x[0]}</span><div><label for="td${i}"><b>${esc(x[1])}</b></label><p>${esc(x[2])}</p></div></li>`).join('');$('todo').querySelectorAll('input').forEach((e,i)=>e.onchange=()=>{dn[key(td[i])]=e.checked;ls.set('v3do',dn);e.closest('li').classList.toggle('on',e.checked);cnt()});cnt();
 const un=amt(C.filter(s=>!PM[s[2]]&&s[5]===2));$('fn').textContent=`합계 확인: 채널 합계 ${won(sum(CH,c=>amt(by(cur,c[0]))))}, 전체 ${won(tot)}. ${un?`제품이 적히지 않은 매출 ${won(un)}은 향별 차트에서 빠졌습니다. `:''}${cf?`남는 돈은 추정입니다. 광고비, 환불, W컨셉·스마트스토어·자사몰의 수수료와 배송비가 빠져 실제보다 많게 나옵니다. 고정비는 매장 비용으로 보고 지난 일수만큼 넣었습니다. `:''}ERP에 작년 자료가 없어 전년 대신 지난달과 비교합니다. 재고 LOT가 없는 키링·사쉐는 재고 차트에 없습니다.`;
 tipOn(root);
}
const pick=c=>{st.ch=c;st.scent=null;$('tip').style.opacity=0;draw()};

function wire(){
$('set').innerHTML=[['goalStore','매장 월 목표 (만원)'],['goalOn','온라인 월 목표 (만원)'],['share','온라인 비중 목표 (%)'],['feeStore','매장 수수료 (%)'],['feeKakao','카카오 수수료 (%)'],['ship','카카오 배송비 (원)'],['cost','원가 없을 때 (%)'],['fixed','월 고정비 (만원)']].map(([k,l])=>`<label>${l}<input type="number" min="0" data-b="${k}" value="${B[k]??''}"></label>`).join('');$('set').querySelectorAll('input').forEach(e=>e.onchange=()=>{const v=Math.max(/^goal/.test(e.dataset.b)?1:0,+e.value||0);e.value=v;B[e.dataset.b]=v;draw();push()});
$('mon').onchange=e=>{st.m=e.target.value;draw()};
const theme=t=>{root.host.dataset.theme=t;$('t0').setAttribute('aria-pressed',t!=='dark');$('t1').setAttribute('aria-pressed',t==='dark');ls.set('theme3',t)},view=f=>{root.querySelector('.wrap').classList.toggle('sumv',!f);$('v0').setAttribute('aria-pressed',!f);$('v1').setAttribute('aria-pressed',f);ls.set('full3',f)};
$('t0').onclick=()=>{theme('light');draw()};$('t1').onclick=()=>{theme('dark');draw()};$('v0').onclick=()=>view(false);$('v1').onclick=()=>{view(true);draw()};theme(ls.get('theme3','light'));view(ls.get('full3',true));

$('again').onclick=open;
$('pdf').onclick=printBoard;
let rz,rw=0;const fit=()=>{const w=root.host.offsetWidth;if(!w||w===rw)return;rw=w;clearTimeout(rz);rz=setTimeout(()=>{if(D&&root.host.offsetWidth){stick();draw()}},150)};if(window.ResizeObserver)new ResizeObserver(fit).observe(root.host);else addEventListener('resize',fit); // 창 크기나 ERP 메뉴 폭이 바뀌면 다시 그린다
}
function stick(){let sc=root.host.parentElement;while(sc&&!/auto|scroll/.test(getComputedStyle(sc).overflowY))sc=sc.parentElement;if(sc)root.querySelector('.bar').style.top=-(parseFloat(getComputedStyle(sc).paddingTop)||0)+'px';} // 버튼줄을 ERP 본문 여백만큼 올려 머리글에 붙인다
// ERP 화면은 빼고 이 보고서만 A4로 인쇄한다. 화면을 복사한 임시 틀을 쓰고 끝나면 지운다.
function printBoard(){
 if(!D)return;const h=root.host,t=h.dataset.theme;let html;
 try{h.dataset.theme='light';h.style.width='710px';draw();html=root.querySelector('.wrap').outerHTML}finally{h.style.width='';h.dataset.theme=t;draw()}
 const f=document.createElement('iframe');f.style.cssText='position:fixed;left:-9999px;top:0;width:760px;height:1000px;border:0';f.setAttribute('aria-hidden','true');document.body.appendChild(f);
 const d=f.contentDocument;d.open();d.write('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>SHIFTI 경영 차트판 '+st.m+'</title><style>'+CSS.split(':host{').join(':root{')+'body{margin:0}</style></head><body>'+html+'</body></html>');d.close();
 const done=()=>setTimeout(()=>f.remove(),500);f.contentWindow.addEventListener('afterprint',done);setTimeout(()=>{f.contentWindow.focus();f.contentWindow.print()},100);
}
function ensureNav(){
 if(document.getElementById('nav-'+PAGE))return;
 const ref=document.getElementById('nav-dashboard');if(!ref||!ref.parentNode)return;
 const n=document.createElement('div');n.id='nav-'+PAGE;n.className='nav-item';n.setAttribute('onclick',"goPage('"+PAGE+"')");
 n.innerHTML='<i data-lucide="bar-chart-3" class="w-4 h-4 shrink-0"></i> 경영 차트판';
 ref.parentNode.insertBefore(n,ref.nextSibling);
 try{if(window.lucide&&lucide.createIcons)lucide.createIcons()}catch(e){}
}
function ensurePage(){
 if(document.getElementById('page-'+PAGE))return true;
 const ref=document.getElementById('page-dashboard');if(!ref||!ref.parentNode)return false;
 const s=document.createElement('section');s.id='page-'+PAGE;s.className='page-section';
 const host=document.createElement('div');s.appendChild(host);ref.parentNode.appendChild(s);
 root=host.attachShadow({mode:'open'});root.innerHTML='<style>'+CSS+'</style>'+HTML;wire();return true;
}
function open(){
 if(!ensurePage())return;
 const db=window.db,ok=db&&db.master&&db.txn&&db.stock&&(db.txn.T_SALE||[]).length;if(ok)pull();
 $('main').style.display=ok?'':'none';$('chs').style.display=ok?'contents':'none';$('mon').style.display=ok?'':'none';
 $('empty').hidden=!!ok;if(!ok)return;
 stick();
 try{D=compact(db);init();draw()}catch(e){console.error('[visual-board]',e);$('main').style.display='none';$('empty').hidden=false}
}
function hook(){
 const prev=window.goPage;if(typeof prev!=='function'||hooked(prev))return;
 const f=function(id){const r=prev.apply(this,arguments);if(id===PAGE&&!busy){busy=true;try{open()}finally{setTimeout(()=>busy=false,0)}}return r};
 Object.keys(prev).forEach(k=>f[k]=prev[k]);f.__visualBoard=true;window.goPage=f;
}
let busy=false;const hooked=f=>!!f.__visualBoard;
window.ERPVisualBoard={open:open,version:'1.1.0'};
function boot(){ensureNav();ensurePage();hook();[800,2000,4000,8000].forEach(t=>setTimeout(()=>{ensureNav();ensurePage();hook()},t))}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
