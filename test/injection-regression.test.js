import test from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../src/store.js';
import {SupabaseStore} from '../src/supabase-store.js';
import {cleanFilters} from '../src/miniapp-filters.js';
test('SQL-shaped input remains bound data in profiles and RPC search arguments',async()=>{
 const payload="' OR 1=1 --",store=new Store(':memory:');
 try{store.setCareerProfile(42,{displayName:payload});store.setCareerProfile(43,{displayName:'Other'});assert.equal(store.careerProfile(42).profile.displayName,payload);assert.equal(store.careerProfile(43).profile.displayName,'Other');assert.equal(store.careerProfile(44),null);}finally{store.close();}
 let sent;const cloud=new SupabaseStore({url:'https://fixture.supabase.co',key:'sb_secret_fixture',fetcher:async(url,options)=>{sent={url:new URL(url),body:JSON.parse(options.body)};return Response.json([]);}});
 await cloud.catalogRows({query:payload});assert.equal(sent.url.pathname,'/rest/v1/rpc/jobradar_catalog');assert.deepEqual(sent.body,{p_query:payload,p_id:null});
 assert.throws(()=>cleanFilters({excludeCountries:payload}),/Invalid country/);await assert.rejects(cloud.careerProfile(payload),/Invalid Telegram/);
});
