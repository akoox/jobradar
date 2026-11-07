import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, geography, matches, searchJobs, deduplicate, DEFAULT_FILTERS, card, plain, safeURL } from '../src/domain.js';
import { Store } from '../src/store.js';
import { Collector, greenhouseRows, leverRows, ashbyRows, remotiveRows, arbeitnowRows } from '../src/providers.js';
import { JobBot } from '../src/bot.js';
import { Telegram, TelegramError } from '../src/telegram.js';

const DESCRIPTION=`We are looking for a motivated engineer to join our research team. You must have experience with Python and PyTorch. Applicants should be enrolled in a bachelor's or master's degree in computer science. You will build machine learning models and collaborate with our engineers. Strong communication skills and knowledge of SQL are required.`;
const raw=(overrides={})=>({title:'Machine Learning Intern',company:'Example AI',description:DESCRIPTION,location:'London, United Kingdom',remote:false,url:'https://example.com/jobs/1',source:'Test',...overrides});
const job=(overrides={})=>classify(raw(overrides));
const f=(overrides={})=>({...DEFAULT_FILTERS,...overrides});
const message=(text,id=42)=>({message:{text,from:{id},chat:{id,type:'private'}}});
function harness() {
  const store=new Store(':memory:'); const sent=[];
  const telegram={send:async(id,text,keyboard)=>{sent.push({id,text,keyboard});},call:async()=>({})};
  const collector={jobs:[job(),job({title:'Senior Software Engineer',url:'https://example.com/jobs/2'})],status:[],refresh:async()=>{}};
  return {store,sent,telegram,collector,bot:new JobBot(telegram,store,collector)};
}

test('realistic English internship retains requirements, skills and unknown salary',()=>{
  const j=job();assert.ok(j);assert.equal(j.type,'internship');assert.equal(j.role,'ml-ai');assert.equal(j.difficulty,'entry');assert.deepEqual(j.countries,['UK']);assert.equal(j.salary,'Not disclosed');assert.ok(j.skills.includes('PyTorch'));assert.ok(j.requirements.some(s=>s.includes('enrolled')));
});
test('English title cannot admit a non-English description',()=>{
  assert.equal(job({description:'Wir suchen einen erfahrenen Entwickler für unser Team. Sie haben Kenntnisse in Python und maschinellem Lernen. Sie entwickeln neue Anwendungen und arbeiten mit unseren Kunden zusammen. Wir bieten eine spannende Tätigkeit und flexible Arbeitszeiten.'}),null);
  assert.equal(job({language:'de'}),null);
});
test('European scope respects remote country restrictions and country boundaries',()=>{
  const us=job({location:'United States only',remote:true});assert.deepEqual(us.countries,['US']);assert.equal(matches(us,f({country:'DE'})),false);
  assert.ok(job({location:'Worldwide',remote:true}));assert.equal(job({location:'Worldwide',remote:false}),null);
  assert.equal(geography('New York, USA',true).europe,false);
  assert.equal(geography('Cambridge, MA, United States',false).europe,false);
  assert.equal(geography('London, Ontario, Canada',false).europe,false);
  assert.equal(geography('Paris, Texas',false).europe,false);
  assert.equal(geography('Berlin, New Hampshire, United States',false).europe,false);
  assert.equal(geography('Anywhere in the USA',true).europe,false);
  assert.equal(geography('Cambridge, MA, United States; London, UK',false).europe,true);
  assert.equal(geography('Community manager, USA',true).europe,false);
  assert.equal(geography('GB',false,'GB').europe,true);
  assert.equal(matches(job({location:'Remote — Europe',remote:true}),f({country:'DE'})),false);
  assert.equal(matches(job({location:'Worldwide',remote:true}),f({country:'DE'})),true);
});
test('Ashby excludes unlisted jobs and uses all published locations and compensation',()=>{
  const rows=ashbyRows({jobs:[{title:'ML Intern',isListed:true,location:'Paris',workplaceType:'Hybrid',descriptionPlain:DESCRIPTION,employmentType:'Intern',jobUrl:'https://example.com/mistral',publishedAt:'2026-10-01',compensation:{scrapeableCompensationSalarySummary:'EUR 2,000/month'}},{isListed:false,title:'Hidden'}]},{company:'Example AI',prestige:'top'});
  assert.equal(rows.length,1);assert.equal(classify(rows[0]).salary,'EUR 2,000/month');assert.equal(classify(rows[0]).type,'internship');assert.equal(classify(rows[0]).workplace,'hybrid');
});
test('recruiters with AI buzzwords are excluded; technical teams allow generic interns',()=>{
  assert.equal(job({title:'Recruiter',description:DESCRIPTION}),null);
  assert.equal(job({title:'Summer Intern',tags:['Machine Learning']} ).role,'ml-ai');
});
test('difficulty preserves unknown experience; advanced evidence overrides internship title',()=>{
  assert.equal(job({title:'Software Engineer'}).difficulty,'unknown');
  assert.equal(job({description:DESCRIPTION+' A PhD in machine learning is preferred.'}).difficulty,'advanced');
  assert.equal(job({title:'Software Engineer',description:DESCRIPTION+' You need 5+ years of professional experience.'}).difficulty,'advanced');
});
test('default sorting promotes internships; date and skill filters work together',()=>{
  const a=job({date:'2026-09-28'}), b=job({title:'Senior Software Engineer',date:'2026-10-06',url:'https://example.com/2'});
  assert.equal(searchJobs([b,a],f())[0].id,a.id);
  assert.equal(searchJobs([b,a],f({sort:'newest'}))[0].id,b.id);
  assert.equal(searchJobs([a,b],f({days:7,query:'Python Example'}),Date.parse('2026-10-07')).length,1);
  assert.equal(matches(job(),f({days:30})),false);
});
test('dedup prefers rated company record; URL and HTML are safe',()=>{
  const a=job(), b={...a,id:'different',prestige:'top'};
  assert.equal(deduplicate([a,b]).length,1);assert.equal(deduplicate([a,b])[0].id,'different');
  assert.equal(safeURL('javascript:alert(1)'),null);assert.equal(safeURL('https://user:secret@example.com'),null);
  assert.equal(plain('&lt;p&gt;Python &amp;amp; SQL&lt;/p&gt;'),'Python & SQL');
  assert.ok(card({...a,title:'<script>bad</script>'}).includes('&lt;script&gt;'));
});
test('provider adapters honor dates, countries, complete requirements and API schemas',()=>{
  assert.throws(()=>remotiveRows({}),/missing/);assert.throws(()=>arbeitnowRows({},'Test'),/missing/);
  const c={company:'Test',prestige:'top'};
  const gh=greenhouseRows({jobs:[{title:'ML Intern',content:DESCRIPTION,location:{name:'London'},offices:[],absolute_url:'https://example.com/1',updated_at:'2026-10-01',language:'en'}]},c)[0];
  assert.equal(gh.dateKind,'Updated');assert.ok(classify(gh));
  const lv=leverRows([{text:'Software Intern',descriptionPlain:DESCRIPTION,categories:{location:'London',commitment:'Intern',allLocations:['Paris']},lists:[{text:'Requirements',content:'<li>Knowledge of Kubernetes required.</li>'}],hostedUrl:'https://example.com/2',country:'gb',workplaceType:'hybrid',salaryRange:{min:30000,max:40000,currency:'GBP',interval:'year'}}],c)[0];
  assert.equal(lv.workplace,'hybrid');assert.ok(classify(lv).skills.includes('Kubernetes'));assert.equal(classify(lv).salary,'30000–40000 GBP / year');
});
test('persistent users, favorites and alert delivery IDs; deletion removes all user data',()=>{
  const s=new Store(':memory:');s.setFilters(42,f({role:'ml-ai'}));s.setAlerts(42,true);s.toggleSaved(42,job());s.markSeen(42,[job()]);
  assert.equal(s.user(42).filters.role,'ml-ai');assert.equal(s.subscribers().length,1);assert.equal(s.saved(42).length,1);assert.ok(s.seen(42,job().id));
  s.deleteUser(42);assert.equal(s.saved(42).length,0);assert.equal(s.subscribers().length,0);assert.equal(s.seen(42,job().id),false);s.close();
});
test('collector caches across instances, retries after TTL and accepts authoritative empty feed',async()=>{
  const s=new Store(':memory:');let now=1000000000;let calls=0;
  const sources=[{key:'Test',load:async()=>{calls++;return calls===1 ? [raw()] : [];}}];
  const c=new Collector(s,{sources,now:()=>now});await c.refresh();assert.equal(c.jobs.length,1);
  const restart=new Collector(s,{sources,now:()=>now});await restart.refresh();assert.equal(calls,1);
  now+=7*3600000;await c.refresh();assert.equal(c.jobs.length,0);assert.equal(calls,2);s.close();
});
test('source outage retains bounded stale cache and does not hammer the API',async()=>{
  const s=new Store(':memory:');let now=1000000000;let calls=0;
  s.setCache('Test',[job()],now-7*3600000);
  const c=new Collector(s,{now:()=>now,sources:[{key:'Test',load:async()=>{calls++;throw new Error('HTTP 503');}}]});
  await c.refresh();assert.equal(c.jobs.length,1);assert.match(c.status[0].state,/stale/);
  await c.refresh();assert.equal(calls,1);
  now+=49*3600000;await c.refresh();assert.equal(c.jobs.length,0);s.close();
});
test('chat flow searches, selects filters, saves result and rejects expired pagination',async()=>{
  const h=harness();await h.bot.handle(message('/search Python'));assert.equal(h.store.user(42).filters.query,'Python');assert.match(h.sent.at(-1).text,/Results 1 \/ 2/);
  const session=h.bot.sessions.get('42');await h.bot.callback('42',`save:${session.key}:0`);assert.equal(h.store.saved(42).length,1);
  await h.bot.callback('42','set:role:ml-ai');assert.equal(h.store.user(42).filters.role,'ml-ai');
  await h.bot.callback('42','page:expired:0');assert.match(h.sent.at(-1).text,/expired/);
  await h.bot.handle(message('/internships'));assert.match(h.sent.at(-1).text,/Results 1 \/ 1/);h.store.close();
});
test('alerts require opt-in, baseline existing jobs and send each new job once',async()=>{
  const h=harness();await h.bot.alertTick();assert.equal(h.sent.length,0);
  await h.bot.handle(message('/alerts on'));await h.bot.alertTick();assert.equal(h.sent.filter(s=>s.text.includes('New matching job')).length,0);
  h.collector.jobs.push(job({url:'https://example.com/jobs/3',title:'Data Science Intern'}));
  await h.bot.alertTick();await h.bot.alertTick();assert.equal(h.sent.filter(s=>s.text.includes('New matching job')).length,1);
  await h.bot.handle(message('/alerts off'));assert.equal(h.store.subscribers().length,0);h.store.close();
});
test('forbidden user and group messages cannot read or mutate profiles',async()=>{
  const h=harness();const bot=new JobBot(h.telegram,h.store,h.collector,{allowed:['99']});
  await bot.handle(message('/alerts on'));assert.equal(h.store.subscribers().length,0);assert.match(h.sent[0].text,/private/);
  const group=message('/jobs');group.message.chat.type='group';await bot.handle(group);assert.equal(h.sent.length,1);h.store.close();
});
test('blocked Telegram users are unsubscribed without marking an undelivered alert',async()=>{
  const h=harness();h.store.setAlerts(42,true);h.telegram.send=async()=>{throw new TelegramError(403,'Forbidden');};
  await h.bot.alertTick();assert.equal(h.store.subscribers().length,0);assert.equal(h.store.seen(42,job().id),false);h.store.close();
});
test('Telegram retries 429 and redacts token from fetch exceptions',async()=>{
  let calls=0;const waits=[];
  const tg=new Telegram('123:secret',{pause:async ms=>waits.push(ms),fetcher:async()=>({json:async()=> ++calls===1 ? {ok:false,error_code:429,parameters:{retry_after:1}} : {ok:true,result:{id:1}}})});
  assert.deepEqual(await tg.call('getMe'),{id:1});assert.deepEqual(waits,[1000]);
  const failing=new Telegram('123:secret',{fetcher:async()=>{throw new Error('https://api.telegram.org/bot123:secret/getMe');}});
  await assert.rejects(failing.call('getMe'),e=>!e.message.includes('secret') && e.code===0);
});
