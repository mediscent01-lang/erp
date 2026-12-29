const {test}=require('node:test'),assert=require('node:assert/strict');const {app,fixture}=require('./harness.cjs');
const data=()=>{const d=fixture(),p=d.master.M_PRODUCT[0];
 d.master.M_PRODUCT=[{...p,code:'AA-10'},{...p,productId:91,code:'aa-50',name:'에이 50'},{...p,productId:92,code:'ZZ-100',name:'미등록품'}];
 d.master.M_FULLCOMP=[{id:'AA',codePrefix:'AA',name:'시험 오드퍼퓸',fragrance:'F<1>',report:{date:'2026-12-29'},items:[
  {name:'에탄올',pct:80},{name:'정제수',pct:4},{name:'향료',pct:20},{name:'편백목부오일',pct:null},{name:'리모넨',pct:5.9862,allergen:true}]}];return d};
test('전성분관리를 열면 고르지 않아도 전체 목록과 미등록 제품이 나온다',async()=>{
 const a=await app({data:data()});try{
  const w=a.w,q=i=>w.document.getElementById(i);w.goPage('dev-fullcomp');
  const t=q('fcx-list').textContent;
  assert.match(t,/에탄올, 향료, 리모넨, 정제수, 편백목부오일/);assert.match(t,/AA-10/);assert.match(t,/aa-50/);
  assert.match(t,/미등록 제품 1개/);assert.match(t,/미등록품/);assert.match(t,/F<1>/);
  w.goPage('dev-fullcomp');assert.equal(w.document.querySelectorAll('#fcx-list').length,1);
  q('fc-product').value='91';w.renderFullComp();assert.equal(q('tbl-fullcomp').children.length,5);assert.match(q('tbl-fullcomp').textContent,/5\.9862%/);
  q('fc-product').value='92';w.renderFullComp();assert.doesNotMatch(q('tbl-fullcomp').textContent,/리모넨/);
 }finally{a.close()}
});
test('전성분 데이터가 없어도 화면이 깨지지 않는다',async()=>{
 const a=await app({data:fixture()});try{a.w.goPage('dev-fullcomp');assert.match(a.w.document.getElementById('fcx-list').textContent,/등록된 전성분이 없습니다/)}finally{a.close()}
});
