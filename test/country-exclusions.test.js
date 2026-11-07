import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,DEFAULT_FILTERS,searchJobs} from '../src/domain.js';
import {cleanFilters} from '../src/miniapp-filters.js';
import {catalogAPI} from '../cloud/api.js';
import {Store} from '../src/store.js';
import {createHmac} from 'node:crypto';
const description='Requirements\nStrong Python skills and experience building software applications. You should be able to communicate clearly in English and work with a team to develop reliable systems.\nResponsibilities\nBuild and maintain backend applications, write automated tests and collaborate with engineers.';
const rows=[['us','United States',false],['de','Germany',false],['mixed','Germany, United States',true],['world','Worldwide',true],['il','Israel',false]].map(([id,location,remote])=>({...classify({title:'Python Software Engineer',company:'Example',description,location,remote,url:'https://example.com/'+id}),id}));
test('country exclusions validate, deduplicate and canonicalize without changing old defaults',()=>{
 assert.equal(cleanFilters({}).excludeCountries,'');assert.equal(cleanFilters({excludeCountries:' us,DE,US '}).excludeCountries,'DE,US');
 for(const value of ['ZZ','US,','all','US,,DE',Array(2).fill('US'),null,123,'US'.repeat(201)])assert.throws(()=>cleanFilters({excludeCountries:value}),/Invalid country/);
});
test('exclusions hide named countries including multi-location listings, retaining worldwide and other locations',()=>{
 const f=cleanFilters({excludeCountries:'US'});
 assert.deepEqual(searchJobs(rows,f).map(r=>r.id).sort(),['de','il','world']);
 assert.deepEqual(searchJobs(rows,{...f,country:'DE'}).map(r=>r.id).sort(),['de','world']);
 assert.deepEqual(searchJobs(rows,{...f,excludeCountries:'DE,US'}).map(r=>r.id).sort(),['il','world']);
 assert.deepEqual(searchJobs(rows,DEFAULT_FILTERS).map(r=>r.id).sort(),['de','il','mixed','us','world']);
});
const token='123:country_test';
function auth(id){const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,first_name:'Test'})});const check=[...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');const key=createHmac('sha256','WebAppData').update(token).digest();p.set('hash',createHmac('sha256',key).update(check).digest('hex'));return 'tma '+p;}
test('public API excludes before pagination, preferences persist for alerts, saved search honors exclusions',async()=>{
 const store=new Store(':memory:'),collector={jobs:rows,status:[],async refresh(){}};
 const call=(path,id,body)=>catalogAPI(new Request('https://example.com'+path,{method:body?'POST':'GET',headers:id?{Authorization:auth(id)}:{},...(body?{body:JSON.stringify(body)}:{})}),{store,collector,token});
 try{
  const result=await(await call('/api/jobs?excludeCountries=US')).json();assert.equal(result.total,3);assert.ok(result.jobs.every(j=>!j.countries.includes('US')));
  assert.equal((await call('/api/jobs?excludeCountries=ZZ')).status,400);
  assert.equal((await call('/api/preferences',11,{filters:cleanFilters({excludeCountries:'US,IL'})})).status,200);
  assert.equal(store.user(11).filters.excludeCountries,'IL,US');
  assert.equal((await(await call('/api/bootstrap',11)).json()).filters.excludeCountries,'IL,US');
  store.setSaved(11,rows[0],true);store.setSaved(11,rows[1],true);
  const saved=await(await call('/api/jobs?saved=1&excludeCountries=US',11)).json();assert.equal(saved.total,1);assert.equal(saved.jobs[0].id,'de');
 }finally{store.close();}
});
