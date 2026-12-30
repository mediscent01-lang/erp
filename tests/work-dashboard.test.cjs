const {test}=require('node:test'),assert=require('node:assert/strict');const {app,fixture}=require('./harness.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),writes=s=>s.requests.filter(r=>r.method!=='GET').length;
const KEY=Buffer.alloc(32,7).toString('base64');
const page=a=>{a.w.goPage('work-dashboard');return a.w.document.getElementById('page-work-dashboard')};
// 브라우저가 기본으로 주는 복호화 도구를 시험 창에 붙인다(jsdom 에는 없다)
const polyfill=w=>{Object.defineProperty(w,'crypto',{value:globalThis.crypto,configurable:true});w.DecompressionStream=DecompressionStream;w.TextDecoder=TextDecoder;w.Blob=Blob};
const srcdoc=s=>s.querySelector('#wd-frame').getAttribute('srcdoc');
const until=async(f,n=50)=>{for(let i=0;i<n&&!f();i++)await wait(100);return f()};

test('메뉴와 화면이 생기고, 키가 없으면 저장 없이 안내만 한다',async()=>{
 const a=await app({data:fixture()});try{
  const w=a.w;polyfill(w);
  const nav=w.document.getElementById('nav-work-dashboard');assert.ok(nav,'메뉴 있음');
  assert.equal(nav.previousElementSibling.id,'nav-visual-board','경영 차트판 바로 아래');
  const s=page(a);assert.ok(s.classList.contains('active'));
  await wait(800);
  assert.match(s.querySelector('#wd-status').textContent,/키가 없습니다/);
  assert.equal(srcdoc(s),null);
  assert.equal(s.querySelectorAll('#wd-tabs button[data-doc]').length,2,'대시보드·라이브러리 탭');
  assert.equal(writes(a.server),0,'ERP 에 쓰지 않는다');
 }finally{a.close()}
});

test('키가 있으면 내려받아 풀어서 iframe 에 그리고, 로컬 링크는 막고, 라이브러리 탭으로 오간다',async()=>{
 const {encryptHtml}=await import('file:///E:/메디센츠/.claude/scripts/20261229_대시보드_웹게시.mjs');
 const dash='<!DOCTYPE html><html><head><title>t</title></head><body><script>const D={"generated":"2026-12-29 18:33"}</script><a href="../../x.md">로컬</a><a href="library.html">lib</a><a href="https://mail.google.com/">메일</a><iframe id="ofr" title="사무실" data-src="../ai-office/index.html?embed=1"></iframe></body></html>';
 const lib='<!DOCTYPE html><html><head><title>lib</title></head><body><script>const L={"generated":"2026-12-30 08:36"}</script><a href="index.html">← 대시보드</a><div id="gr"></div></body></html>';
 const packs={'dashboard.enc.json':encryptHtml(Buffer.from(dash,'utf8'),KEY),'library.enc.json':encryptHtml(Buffer.from(lib,'utf8'),KEY)};
 const data=fixture();data.meta.workDashboard={key:KEY,url:'https://pages.test/dashboard.enc.json'};
 const a=await app({data});try{
  const w=a.w;polyfill(w);
  const fetched=[];const prevFetch=w.fetch;
  w.fetch=async(u,o)=>{const m=/^https:\/\/pages\.test\/([a-z]+\.enc\.json)/.exec(String(u));if(!m)return prevFetch(u,o);fetched.push(m[1]);return new Response(JSON.stringify(packs[m[1]]),{status:200,headers:{'content-type':'application/json'}})};
  const s=page(a);
  assert.ok(await until(()=>srcdoc(s)),'iframe 에 내용이 들어갔다 — 상태: '+s.querySelector('#wd-status').textContent);
  const doc=srcdoc(s);
  assert.match(doc,/<base target="_blank">/);
  assert.match(doc,/href="#" data-local="\.\.\/\.\.\/x\.md"/);
  assert.match(doc,/href="#" data-local="library\.html"/);
  assert.match(doc,/href="https:\/\/mail\.google\.com\/"/);
  assert.match(doc,/<iframe id="ofr" title="사무실" data-src="about:blank" srcdoc="[^"]*사무실 PC 에서만/);
  assert.doesNotMatch(doc,/data-src="\.\.\//);
  assert.match(doc,/parent\.postMessage\(\{shiftiDoc:"library"\}/,'라이브러리 링크는 탭 전환 메시지');
  assert.match(s.querySelector('#wd-status').textContent,/업무 대시보드 · 생성 2026-12-29 18:33/);
  assert.deepEqual(fetched,['dashboard.enc.json'],'라이브러리는 누르기 전엔 내려받지 않는다');
  // 라이브러리 탭
  s.querySelector('#wd-tabs button[data-doc="library"]').click();
  assert.ok(await until(()=>/<title>lib<\/title>/.test(srcdoc(s)||'')),'라이브러리가 iframe 에 들어갔다 — 상태: '+s.querySelector('#wd-status').textContent);
  assert.deepEqual(fetched,['dashboard.enc.json','library.enc.json']);
  assert.match(srcdoc(s),/href="#" data-local="index\.html"/);
  assert.match(s.querySelector('#wd-status').textContent,/자료 라이브러리 · 생성 2026-12-30 08:36/);
  assert.equal(s.querySelector('#wd-tabs button[data-doc="library"]').getAttribute('aria-selected'),'true');
  // 다시 대시보드 탭: 캐시에서 바로
  s.querySelector('#wd-tabs button[data-doc="dashboard"]').click();
  await wait(50);
  assert.match(srcdoc(s),/<title>t<\/title>/);
  assert.equal(fetched.length,2,'캐시 사용');
  assert.equal(writes(a.server),0);
  // 다른 키면 열지 않고 안내한다
  w.db.meta.workDashboard.key=Buffer.alloc(32,9).toString('base64');
  await w.ERPWorkDashboard.load('dashboard',true);
  assert.match(s.querySelector('#wd-status').textContent,/키가 맞지 않습니다/);
 }finally{a.close()}
});
