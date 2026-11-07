import test from 'node:test';
import assert from 'node:assert/strict';
import {SupabaseStore} from '../src/supabase-store.js';

test('modern server secret is sent only in apikey and every personal lookup includes its signed owner',async()=>{
  const requests=[];
  const store=new SupabaseStore({url:'https://fixture.supabase.co',key:'sb_secret_fixture',fetcher:async(url,options)=>{requests.push({url:new URL(url),options});return Response.json([]);}});
  assert.equal(await store.isSaved('123','abc'),false);await store.saved('123');await store.deliveredIds('123');
  for(const {url,options} of requests){assert.equal(options.headers.apikey,'sb_secret_fixture');assert.equal(options.headers.Authorization,undefined);assert.equal(url.searchParams.get('user_id'),'eq.123');}
  await assert.rejects(store.saved('123,456'),/Invalid Telegram/);
  assert.equal(requests.length,3);
});
test('source leases are atomic RPC requests and large histories are paginated',async()=>{
  const requests=[];
  const store=new SupabaseStore({url:'https://fixture.supabase.co',key:'sb_secret_fixture',fetcher:async(url,options)=>{
    requests.push({url:new URL(url),options});
    if(new URL(url).pathname.includes('/rpc/'))return Response.json(true);
    return Response.json(new URL(url).searchParams.get('offset')==='0'?Array.from({length:1000},(_,i)=>({job_id:String(i)})):[{job_id:'1000'}]);
  }});
  assert.equal(await store.claimSource('Remotive',21600000),true);
  assert.deepEqual(JSON.parse(requests[0].options.body),{p_key:'source:Remotive',p_ttl_ms:21600000});
  const seen=await store.deliveredIds('123');assert.equal(seen.size,1001);assert.ok(seen.has('1000'));
});
test('upstream errors never expose response bodies or secret keys',async()=>{
  const store=new SupabaseStore({url:'https://fixture.supabase.co',key:'sb_secret_fixture',fetcher:async()=>new Response('sensitive upstream data',{status:503})});
  await assert.rejects(store.saved('123'),error=>error.message==='Supabase storage request failed (503).');
});
