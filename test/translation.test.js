import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeTranslator,translationChunks} from '../src/translation.js';
function fixture(limit=5000){const cache=new Map();let spent=0,calls=0;const meta=new Map();return {store:{async request(table,{method,body,query}={}){if(table==='jobradar_translations'){if(method==='POST'){cache.set(body.hash,body.text);return;}return [...cache].map(([hash,text])=>({hash,text}));}if(table==='rpc/jobradar_translation_budget'){if(spent+body.p_characters>limit)return false;spent+=body.p_characters;return true;}throw new Error('Unexpected table');},async meta(key){return meta.get(key);},async setMeta(key,value){meta.set(key,value);}},fetcher:async url=>{calls++;const text=new URL(url).searchParams.get('q');return Response.json({responseStatus:200,responseData:{translatedText:'Перевод '+text}});},get calls(){return calls;}};}
const job={title:'ML Intern',description:'About the role\nPython skills required.\nBenefits and company information.'};
const criteria={mode:'sections',groups:[{kind:'required',title:'Requirements',items:['Python skills required.']}],responsibilities:[]};
test('translation chunking preserves every character and respects provider byte limits',()=>{
  const text=('A long requirement with Python and emoji 🧠.\n').repeat(90);const chunks=translationChunks(text);assert.equal(chunks.join(''),text);assert.ok(chunks.every(x=>new TextEncoder().encode(x).length<=450));assert.ok(chunks.every(x=>!/[\uD800-\uDBFF]$/.test(x)));
});
test('complete translation is cached and retains qualification kinds and full description',async()=>{
  const f=fixture();const service=new FreeTranslator(f.store,{fetcher:f.fetcher});const result=await service.translateJob(job,criteria);assert.equal(result.complete,true);assert.equal(result.criteria.groups[0].kind,'required');assert.match(result.description,/Перевод Benefits/);const calls=f.calls;await service.translateJob(job,criteria);assert.equal(f.calls,calls);assert.equal(job.description,'About the role\nPython skills required.\nBenefits and company information.');
});
test('quota and upstream failure preserve untranslated text and never claim a complete translation',async()=>{
  const f=fixture(10);const result=await new FreeTranslator(f.store,{fetcher:f.fetcher}).translateJob(job,criteria);assert.equal(result.complete,false);assert.equal(result.reason,'quota');assert.ok(result.description.includes('Benefits and company information.'));
  const other=fixture();const failed=await new FreeTranslator(other.store,{fetcher:async()=>Response.json({responseStatus:429,quotaFinished:true})}).translateJob(job,criteria);assert.equal(failed.complete,false);assert.equal(failed.reason,'quota');assert.equal(failed.description,job.description);
});
