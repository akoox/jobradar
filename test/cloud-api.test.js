import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {Store} from '../src/store.js';
import {catalogAPI,CachedCollector} from '../cloud/api.js';
import {classify,DEFAULT_FILTERS} from '../src/domain.js';
const token='12345:cloud_test';
const job=classify({title:'Machine Learning Intern',company:'Example',location:'London, UK',description:'Requirements\nYou must know Python and machine learning. You should be studying computer science or a related field and have experience building projects. Strong written English and good communication skills are required.\nResponsibilities\nBuild and evaluate machine learning models, collaborate with engineers and document your experiments.',type:'internship',url:'https://example.com/jobs/1',source:'Example'});
function auth(id){const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,first_name:'Test'})});const check=[...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');const key=createHmac('sha256','WebAppData').update(token).digest();p.set('hash',createHmac('sha256',key).update(check).digest('hex'));return 'tma '+p;}
test('cloud catalog preserves full requirements and isolates signed favorites',async()=>{
  const store=new Store(':memory:');const collector={jobs:[job],status:[],async refresh(){}};
  const call=async(path,id,body,method=body?'POST':'GET')=>catalogAPI(new Request('https://example.com'+path,{method,headers:{...(id?{Authorization:auth(id)}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),{store,collector,token});
  assert.equal((await call('/api/saved',null,{jobId:job.id,saved:true})).status,401);
  const detail=await(await call('/api/jobs/'+job.id)).json();assert.equal(detail.job.description,job.description);assert.ok(detail.job.criteria.groups.length);
  const signed=await call('/api/saved',1,{jobId:job.id,saved:true});assert.equal(signed.status,200);
  assert.equal((await(await call('/api/jobs?saved=1',1)).json()).total,1);
  assert.equal((await(await call('/api/jobs?saved=1',2)).json()).total,0);
  assert.equal((await call('/api/jobs?country=US')).status,200);assert.equal((await call('/api/jobs?country=ZZ')).status,400);
  await call('/api/account',1,null,'DELETE');assert.equal(store.saved(1).length,0);store.close();
});
test('cloud reads keep a short stale cache visible for up to seven days',async()=>{
  const store={async all(){return [{source:'active',timestamp:Date.now()-1000,jobs:[job]},{source:'expired',timestamp:Date.now()-49*3600000,jobs:[{...job,id:'expired',title:'Legacy Engineer',url:'https://example.com/jobs/expired'}]}];}};
  const collector=new CachedCollector(store,[{key:'active'},{key:'expired'},{key:'missing'}]);await collector.refresh();
  assert.equal(collector.jobs.length,2);assert.equal(collector.status.find(s=>s.key==='expired').count,1);assert.match(collector.status.find(s=>s.key==='expired').state,/verify listing/);assert.equal(collector.status.find(s=>s.key==='missing').state,'unavailable');
});

test('compact cloud lists query in storage and hydrate full descriptions for saved snapshots and chat',async()=>{
  const summary={...job};delete summary.description;delete summary.requirements;
  const calls=[];const store={async catalogRows(input){calls.push(input);return [{source:'active',timestamp:Date.now(),jobs:[input.id?job:summary],total_count:8}];},async catalogJob(id){assert.equal(id,job.id);return job;}};
  const collector=new CachedCollector(store,[{key:'active'}]);
  const found=await collector.search({...DEFAULT_FILTERS,query:'computer science'});
  assert.equal(found.length,1);assert.equal(calls[0].query,'computer science');
  assert.equal(collector.status[0].count,8);assert.equal(found[0].description,undefined);
  assert.equal((await collector.fullJob(found[0])).description,job.description);
  await collector.refresh({id:job.id});assert.equal(collector.jobs[0].description,job.description);
});
