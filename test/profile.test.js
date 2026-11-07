import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {emptyCareerProfile,cleanCareerProfile} from '../src/career-profile.js';
import {Store} from '../src/store.js';
import {SupabaseStore} from '../src/supabase-store.js';
import {catalogAPI} from '../cloud/api.js';
const opts={roles:['all','software'],countries:['DE'],skills:['Python','SQL']};
test('career profile validates values and cannot accept ownership or arbitrary fields',()=>{
 const p=cleanCareerProfile({...emptyCareerProfile(),displayName:'  Alex\n ',skills:['Python','Python','SQL'],primarySkill:'Python'},opts);
 assert.equal(p.displayName,'Alex');assert.deepEqual(p.skills,['Python','SQL']);
 for(const patch of [{user_id:'1'},{skills:['unknown']},{hoursPerWeek:'10'},{hoursPerWeek:40},{country:'ZZ'},{role:'invalid'},{displayName:'a'.repeat(61)},{headline:'a'.repeat(121)},{skills:Array(17).fill('Python')},{primarySkill:'SQL'},{skills:'Python'}])assert.throws(()=>cleanCareerProfile({...emptyCareerProfile(),...patch},opts),/Invalid profile/);
 assert.throws(()=>cleanCareerProfile(null,opts));assert.throws(()=>cleanCareerProfile([],opts));
});
const token='123:profile_test';
function auth(id){const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,first_name:'Test'})});const check=[...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');const key=createHmac('sha256','WebAppData').update(token).digest();p.set('hash',createHmac('sha256',key).update(check).digest('hex'));return 'tma '+p;}
test('cloud profiles require verified Telegram, isolate owners, replace fields and delete with account',async()=>{
 const store=new Store(':memory:');const collector={async refresh(){throw Error('Profile must not load the catalog');}};
 const call=(method,id,body)=>catalogAPI(new Request('https://example.com/api/profile',{method,headers:id?{Authorization:auth(id)}:{},...(body!==undefined?{body:JSON.stringify(body)}:{})}),{token,store,collector});
 try{
  assert.equal((await call('GET')).status,401);assert.equal((await call('POST',null,{profile:{}})).status,401);
  const profile={...emptyCareerProfile(),displayName:'Alex',role:'software',skills:['Python','SQL'],primarySkill:'Python',experience:'zero',hoursPerWeek:5};
  assert.equal((await call('POST',101,{profile})).status,200);
  assert.deepEqual((await(await call('GET',101)).json()).profile,profile);
  assert.equal((await(await call('GET',202)).json()).profile,null);
  assert.equal((await call('POST',101,{profile,user_id:202})).status,400);
  assert.equal((await call('POST',101,{profile:{...profile,user_id:202}})).status,400);
  assert.equal((await call('POST',101,{profile:{displayName:'New'}})).status,200);
  assert.deepEqual((await(await call('GET',101)).json()).profile,{...emptyCareerProfile(),displayName:'New'});
  const tampered=new Request('https://example.com/api/profile',{headers:{Authorization:auth(101).replace('Test','Spoof')}});
  assert.equal((await catalogAPI(tampered,{token,store,collector})).status,401);
  store.deleteUser(101);assert.equal(store.careerProfile(101),null);
 }finally{store.close();}
});
test('Supabase profile requests always include the verified owner and keep data server-side',async()=>{
 const requests=[];const store=new SupabaseStore({url:'https://fixture.supabase.co',key:'sb_secret_fixture',fetcher:async(url,options)=>{
  requests.push({url:new URL(url),options});
  if(new URL(url).pathname.endsWith('/jobradar_users'))return Response.json([{id:'42',filters:{},alerts:false}]);
  return options.method==='GET'?Response.json([{data:{displayName:'Alex'},updated_at:'now'}]):new Response(null,{status:201});
 }});
 assert.equal((await store.careerProfile('42')).profile.displayName,'Alex');await store.setCareerProfile('42',emptyCareerProfile());
 const reads=requests.filter(r=>r.url.pathname.endsWith('/jobradar_profiles'));
 assert.equal(reads[0].url.searchParams.get('user_id'),'eq.42');assert.equal(JSON.parse(reads[1].options.body).user_id,'42');
 await assert.rejects(store.careerProfile('42,43'),/Invalid Telegram/);
});
