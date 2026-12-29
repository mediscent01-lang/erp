const {test}=require('node:test'),assert=require('node:assert/strict');const {app,fixture}=require('./harness.cjs');
test('알레르겐 문구는 국내 표시 성분과 EU 확대 성분을 나눠 보여 준다',async()=>{
 const d=fixture(),raw=d.master.M_RAW[0],p=d.master.M_PRODUCT[0];
 p.fillWeight=0;p.bom=[{type:'RAW',itemId:raw.rawId,qty:100}];
 raw.allergenProfile={'127-51-5':2};raw.allergenExtraProfile={'115-95-7':{name:'Linalyl Acetate',pct:3}};raw.isAllergen=true;
 const a=await app({data:d});try{
  const w=a.w,doc=w.document;w.goPage('allergen-report');
  let s=doc.getElementById('allergen-product2'),r=doc.getElementById('allergen-result2');
  if(!s){s=doc.createElement('select');s.id='allergen-product2';doc.body.append(s)}if(!r){r=doc.createElement('div');r.id='allergen-result2';doc.body.append(r)}
  s.innerHTML=`<option value="${p.productId}">x</option>`;s.value=String(p.productId);w.renderAllergen2();
  assert.match(r.textContent,/문구\(국내\): 알파-아이소메틸아이오논EU 수출/);assert.match(r.textContent,/2023\/1545\): Linalyl Acetate/);
 }finally{a.close()}
});
