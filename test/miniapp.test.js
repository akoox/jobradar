import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {Store} from '../src/store.js';
import {verifyInitData} from '../src/miniapp-auth.js';
import {createMiniAppServer} from '../src/miniapp-server.js';
import {descriptionPages,JobBot} from '../src/bot.js';
import {classify,DEFAULT_FILTERS} from '../src/domain.js';

const token='123456:fixture-only';
function sign(user=123,age=0,extras={}) {
  const params=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)-age),user:JSON.stringify({id:user,first_name:'Alex'}),...extras});
  const check=[...params].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');
  const secret=createHmac('sha256','WebAppData').update(token).digest();
  params.set('hash',createHmac('sha256',secret).update(check).digest('hex'));return params.toString();
}
const desc='We are looking for a motivated engineer to join our team. You must have experience with Python and PyTorch. Applicants should be enrolled in a degree in computer science. You will build machine learning models and collaborate with engineers. Strong communication skills and knowledge of SQL are required.\n'+('Full original requirements and benefits without truncation.\n'.repeat(800));
function fixtureJob(url='https://example.com/jobs/1',title='Machine Learning Intern') {return classify({title,company:'Example AI',description:desc,location:'Paris, France',url});}
async function harness({allowed=[],asyncStorage=false}={}) {
  const store=new Store(':memory:');const jobs=[fixtureJob(),fixtureJob('https://example.com/jobs/2','Senior Software Engineer')];
  const collector={jobs,status:[],refresh:async()=>{}};
  const io=asyncStorage?new Proxy(store,{get(target,key){const value=target[key];return typeof value==='function'?async(...args)=>value.apply(target,args):value;}}):store;
  const server=createMiniAppServer({store:io,collector,token,allowed});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const get=(path,auth='',options={})=>fetch(base+path,{...options,headers:{...(auth?{Authorization:`tma ${auth}`} : {}),...(options.body?{'Content-Type':'application/json'}:{})}});
  const close=async()=>{await new Promise(resolve=>server.close(resolve));store.close();};
  return {store,collector,get,close,jobs};
}
test('local Mini App serves profile modules and saves verified private career profiles',async()=>{
 const h=await harness({asyncStorage:true});try{
  for(const path of ['/career-profile.js','/profile-view.js'])assert.equal((await h.get(path)).status,200);
  assert.equal((await h.get('/api/profile')).status,401);
  const profile={displayName:'Alex',skills:['Python'],primarySkill:'Python',experience:'zero',hoursPerWeek:5};
  assert.equal((await h.get('/api/profile',sign(123),{method:'POST',body:JSON.stringify({profile})})).status,200);
  assert.equal((await(await h.get('/api/profile',sign(123))).json()).profile.displayName,'Alex');
  assert.equal((await(await h.get('/api/profile',sign(456))).json()).profile,null);
  assert.equal((await(await h.get('/api/bootstrap',sign(123))).json()).careerProfile.hoursPerWeek,5);
 }finally{await h.close();}
});

test('Telegram identity validates HMAC, signature field, freshness and tamper resistance',()=>{
  assert.deepEqual(verifyInitData(sign(),token),{id:'123',firstName:'Alex'});
  assert.ok(verifyInitData(sign(123,0,{signature:'opaque-ed25519-signature'}),token));
  assert.equal(verifyInitData(sign().replace('Alex','Mallory'),token),null);
  assert.equal(verifyInitData(sign(123,90000),token),null);
  assert.equal(verifyInitData(sign(123,-120),token),null);
  assert.equal(verifyInitData(sign()+'&user=invalid',token),null);
  assert.equal(verifyInitData(sign(),'wrong-token'),null);
});

test('asynchronous cloud storage preserves personal writes and concurrent saves are idempotent',async()=>{
  const h=await harness({asyncStorage:true});try {
    const auth=sign(123),other=sign(456),options={method:'POST',body:JSON.stringify({jobId:h.jobs[0].id,saved:true})};
    const replies=await Promise.all([h.get('/api/saved',auth,options),h.get('/api/saved',auth,options)]);
    assert.ok(replies.every(r=>r.status===200));assert.equal(h.store.saved(123).length,1);
    assert.equal((await (await h.get('/api/jobs?saved=1',other)).json()).total,0);
    await h.get('/api/preferences',auth,{method:'POST',body:JSON.stringify({alerts:true,filters:{...DEFAULT_FILTERS,type:'internship'}})});
    const profile=await (await h.get('/api/bootstrap',auth)).json();assert.equal(profile.alerts,true);assert.equal(profile.filters.type,'internship');assert.deepEqual(profile.savedIds,[h.jobs[0].id]);
  }finally{await h.close();}
});
test('public catalog is readable, personal writes require Telegram and full descriptions stay intact',async()=>{
  const h=await harness();try {
    const bootstrap=await (await h.get('/api/bootstrap')).json();assert.equal(bootstrap.user,null);assert.equal(bootstrap.total,2);
    const data=await (await h.get('/api/jobs?type=internship')).json();assert.equal(data.jobs.length,1);assert.equal(data.jobs[0].description,undefined);
    const full=await (await h.get('/api/jobs/'+h.jobs[0].id)).json();assert.equal(full.job.description,h.jobs[0].description);assert.ok(full.job.description.length>40000);
    assert.equal((await h.get('/api/saved','',{method:'POST',body:JSON.stringify({jobId:h.jobs[0].id,saved:true})})).status,401);
    assert.equal((await h.get('/api/jobs?saved=1')).status,401);
  }finally{await h.close();}
});
test('favorites are idempotent and scoped to signed identities',async()=>{
  const h=await harness();try {
    const auth=sign(123),other=sign(456);const options={method:'POST',body:JSON.stringify({jobId:h.jobs[0].id,saved:true})};
    await h.get('/api/saved',auth,options);await h.get('/api/saved',auth,options);
    assert.equal(h.store.saved(123).length,1);assert.equal(h.store.saved(456).length,0);
    const first=await (await h.get('/api/jobs?saved=1',auth)).json(),second=await (await h.get('/api/jobs?saved=1',other)).json();
    assert.equal(first.total,1);assert.equal(second.total,0);
  }finally{await h.close();}
});
test('Mini App alert preferences synchronize with the bot and baseline existing jobs',async()=>{
  const h=await harness();try {
    const response=await h.get('/api/preferences',sign(),{method:'POST',body:JSON.stringify({alerts:true,filters:{...DEFAULT_FILTERS,type:'internship'}})});
    assert.equal(response.status,200);assert.equal(h.store.user(123).alerts,true);assert.equal(h.store.user(123).filters.type,'internship');assert.ok(h.store.seen(123,h.jobs[0].id));
    await h.get('/api/account',sign(),{method:'DELETE'});assert.equal(h.store.subscribers().length,0);assert.equal(h.store.saved(123).length,0);
  }finally{await h.close();}
});
test('private app serves its shell but restricts API data and forged identities',async()=>{
  const h=await harness({allowed:['123']});try {
    assert.equal((await h.get('/')).status,200);assert.equal((await h.get('/api/jobs')).status,403);
    assert.equal((await h.get('/api/jobs',sign(456))).status,403);assert.equal((await h.get('/api/jobs',sign(123))).status,200);
    assert.equal((await h.get('/api/jobs','forged')).status,401);assert.equal((await h.get('/api/jobs?role=bogus',sign(123))).status,400);
  }finally{await h.close();}
});
test('chat description pagination preserves all characters and never sends readers away',async()=>{
  const h=await harness();try {
    const text='😀'.repeat(1900)+'\n'+desc;const chunks=descriptionPages(text);
    assert.equal(chunks.join(''),text);assert.ok(chunks.every(p=>p.length<=3000));
    const sent=[];const telegram={send:async(id,text,keyboard)=>sent.push({text,keyboard}),call:async()=>({})};
    const bot=new JobBot(telegram,h.store,h.collector,{miniAppURL:'https://example.com'});
    await bot.browse('123');const s=bot.sessions.get('123');await bot.callback('123',`details:${s.key}:0`);
    assert.match(sent.at(-1).text,/Full description/);assert.ok(sent.at(-1).keyboard.flat().some(b=>b.text.includes('Continue reading')));
    assert.ok(!sent.at(-1).keyboard.flat().some(b=>b.url));
  }finally{await h.close();}
});
