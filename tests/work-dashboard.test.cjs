const {test}=require('node:test'),assert=require('node:assert/strict');const {app,fixture}=require('./harness.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),writes=s=>s.requests.filter(r=>r.method!=='GET').length;
const KEY=Buffer.alloc(32,7).toString('base64');
const page=a=>{a.w.goPage('work-dashboard');return a.w.document.getElementById('page-work-dashboard')};
// 브라우저가 기본으로 주는 복호화 도구를 시험 창에 붙인다(jsdom 에는 없다)
const polyfill=w=>{Object.defineProperty(w,'crypto',{value:globalThis.crypto,configurable:true});w.DecompressionStream=DecompressionStream;w.TextDecoder=TextDecoder;w.Blob=Blob};

test('메뉴와 화면이 생기고, 키가 없으면 저장 없이 안내만 한다',async()=>{
 const a=await app({data:fixture()});try{
  const w=a.w;polyfill(w);
  const nav=w.document.getElementById('nav-work-dashboard');assert.ok(nav,'메뉴 있음');
  assert.equal(nav.previousElementSibling.id,'nav-visual-board','경영 차트판 바로 아래');
  const s=page(a);assert.ok(s.classList.contains('active'));
  await wait(800);
  assert.match(s.querySelector('#wd-status').textContent,/키가 없습니다/);
  assert.equal(s.querySelector('#wd-frame').getAttribute('srcdoc'),null);
  assert.equal(writes(a.server),0,'ERP 에 쓰지 않는다');
 }finally{a.close()}
});

test('키가 있으면 내려받아 풀어서 iframe 에 그리고 로컬 링크는 막는다',async()=>{
 const {encryptHtml}=await import('file:///E:/메디센츠/.claude/scripts/20261229_대시보드_웹게시.mjs');
 const html='<!DOCTYPE html><html><head><title>t</title></head><body><script>const D={"generated":"2026-12-29 18:33"}</script><a href="../../x.md">로컬</a><a href="library.html">lib</a><a href="https://mail.google.com/">메일</a><iframe id="ofr" title="사무실" data-src="../ai-office/index.html?embed=1"></iframe></body></html>';
 const pack=encryptHtml(Buffer.from(html,'utf8'),KEY);
 const data=fixture();data.meta.workDashboard={key:KEY,url:'https://pages.test/dashboard.enc.json'};
 const a=await app({data});try{
  const w=a.w;polyfill(w);
  const prevFetch=w.fetch;w.fetch=async(u,o)=>String(u).startsWith('https://pages.test/')?new Response(JSON.stringify(pack),{status:200,headers:{'content-type':'application/json'}}):prevFetch(u,o);
  const s=page(a);
  for(let i=0;i<40&&!s.querySelector('#wd-frame').getAttribute('srcdoc');i++)await wait(100);
  const doc=s.querySelector('#wd-frame').getAttribute('srcdoc');
  assert.ok(doc,'iframe 에 내용이 들어갔다 — 상태: '+s.querySelector('#wd-status').textContent);
  assert.match(doc,/<base target="_blank">/);
  assert.match(doc,/href="#" data-local="\.\.\/\.\.\/x\.md"/);
  assert.match(doc,/href="#" data-local="library\.html"/);
  assert.match(doc,/href="https:\/\/mail\.google\.com\/"/);
  assert.match(doc,/<iframe id="ofr" title="사무실" data-src="about:blank" srcdoc="[^"]*사무실 PC 에서만/);
  assert.doesNotMatch(doc,/data-src="\.\.\//);
  assert.match(s.querySelector('#wd-status').textContent,/2026-12-29 18:33/);
  assert.equal(writes(a.server),0);
  // 다른 키면 열지 않고 안내한다
  w.db.meta.workDashboard.key=Buffer.alloc(32,9).toString('base64');
  await w.ERPWorkDashboard.load(true);
  assert.match(s.querySelector('#wd-status').textContent,/키가 맞지 않습니다/);
 }finally{a.close()}
});
