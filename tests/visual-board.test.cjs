const {test}=require('node:test'),assert=require('node:assert/strict');const {app,fixture,copy}=require('./harness.cjs');
const CFG={goalStore:100,goalOn:50,share:30,feeStore:10,feeKakao:5,ship:1000,cost:20,fixed:40}; // 시험용 숫자
const wait=ms=>new Promise(r=>setTimeout(r,ms)),writes=s=>s.requests.filter(r=>r.method!=='GET').length;
const sale=()=>{const d=fixture();d.txn.T_SALE=[['2026-11-01',402],['2026-12-01',402],['2026-12-02',405]].map(([date,customerId],i)=>({id:i+1,date,customerId,productId:1,qty:1,amount:90000,note:''}));return d};
const board=a=>{a.w.goPage('visual-board');return a.w.document.querySelector('#page-visual-board>div').shadowRoot};
const clean=s=>assert.doesNotMatch(s.getElementById('main').innerHTML,/NaN|undefined|Infinity/);
test('숫자를 넣지 않아도 차트판이 바로 열리고 추측한 목표를 보이지 않는다',async()=>{
 const a=await app({data:sale()});try{
  const s=board(a),q=i=>s.getElementById(i);
  assert.equal(q('setup'),null);assert.equal(q('main').style.display,'');assert.equal(q('empty').hidden,true);
  assert.match(q('lead').textContent,/12월 매출은 18만원/);assert.equal(q('kpi').children.length,3);
  for(const b of [...s.querySelectorAll('#chs button')].map(x=>x.dataset.c)){s.querySelector(`#chs [data-c=${b}]`).click();clean(s);assert.equal(q('c1').innerHTML+q('c6').innerHTML+q('t7').innerHTML,'')}
  s.querySelector('#chs [data-c=all]').click();
  const text=['lead','sum','kpi','todo','fn'].map(i=>q(i).textContent).join(' ');assert.doesNotMatch(text,/목표의|남는 돈은 추정/);
  await wait(1300);assert.equal(writes(a.server),0);
 }finally{a.close()}
});
test('이미 값이 있는 기기가 한 번 올리면 다른 기기는 입력 없이 전부 본다',async()=>{
 const data=sale(),backend={data:copy(data),stamp:data.meta.updatedAt,requests:[]};const a=await app({backend});let b;
 try{
  const s=board(a),before=copy(a.w.db);Object.entries(CFG).forEach(([k,v])=>{const e=s.querySelector(`[data-b=${k}]`);e.value=v;e.onchange()});
  await wait(1500);assert.deepEqual(copy(backend.data.meta.visualBoard),CFG);
  assert.deepEqual(copy(backend.data.txn.T_SALE),before.txn.T_SALE);assert.deepEqual(copy(backend.data.stock),before.stock);
  assert.equal(s.getElementById('kpi').children.length,4);clean(s);
  delete backend.data.meta.visualBoard;delete a.w.db.meta.visualBoard;board(a);await wait(1500);
  assert.deepEqual(copy(backend.data.meta.visualBoard),CFG,'기기에 남은 값을 자동으로 올린다');
  b=await app({backend});const n=writes(backend),t=board(b);clean(t);
  assert.match(t.getElementById('lead').textContent,/목표의/);assert.notEqual(t.getElementById('t7').innerHTML,'');await wait(1300);assert.equal(writes(backend),n);
 }finally{a.close();if(b)b.close()}
});
test('잘못된 비율은 올리지 않고 저장 실패는 저장됐다고 하지 않는다',async()=>{
 const a=await app({data:sale(),fail:true});try{
  const s=board(a),put=o=>Object.entries(o).forEach(([k,v])=>{const e=s.querySelector(`[data-b=${k}]`);e.value=v;e.onchange()});
  put({...CFG,share:3000});await wait(1300);assert.equal(writes(a.server),0);
  put({share:30});await wait(1500);assert.match(s.getElementById('shmsg').textContent,/아직/);assert.equal(a.server.data.meta.visualBoard,undefined);
 }finally{a.close()}
});
