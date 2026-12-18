import {SupabaseStore} from '../src/supabase-store.js';
import {JobBot} from '../src/bot.js';
import {Telegram} from '../src/telegram.js';
import {sourceDefinitions,fetchJSON,COMPANIES} from '../src/providers.js';
import {classify,isTechCandidate} from '../src/domain.js';
import {hydrateJobs} from '../src/enterprise-providers.js';
import {CachedCollector,catalogAPI} from './api.js';
import {timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';

const projectURL=Deno.env.get('SUPABASE_URL');
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const store=new SupabaseStore({url:projectURL,key});
const sources=sourceDefinitions('');
const origin=Deno.env.get('MINI_APP_ORIGIN')||'https://jobradar-europe.agatt0.chatgpt.site';
if(!origin||new URL(origin).protocol!=='https:'||new URL(origin).origin!==origin)throw new Error('Set MINI_APP_ORIGIN to the HTTPS origin of your Mini App, without a trailing slash.');
const internalURL=projectURL+'/functions/v1/jobradar';
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||!a||a.length!==b.length)return false;return timingSafeEqual(Buffer.from(a),Buffer.from(b));};
async function configuration(){return store.request('rpc/jobradar_config',{method:'POST',body:{}});}
async function internal(path,body,config){const r=await fetch(internalURL+path,{method:'POST',headers:{'Content-Type':'application/json','X-Jobradar-Secret':config.jobradar_cron},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});if(!r.ok)throw new Error('Internal cloud task failed');return r;}
function response(status,data){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});}
export async function handler(req){
  const url=new URL(req.url);const path=url.pathname.replace(/^(?:\/functions\/v1)?\/jobradar/,'')||'/';
  const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Vary':'Origin'};
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  try{
    if(path==='/health')return response(200,{ok:true,storage:'supabase'});
    const config=await configuration();
    let result;
    if(path.startsWith('/api/'))result=await catalogAPI(req,{store,collector:new CachedCollector(store,sources),token:config.jobradar_token,path});
    else if(path==='/webhook'&&req.method==='POST'){
      if(!equal(req.headers.get('X-Telegram-Bot-Api-Secret-Token'),config.jobradar_webhook))return response(403,{error:'Forbidden'});
      const text=await req.text();if(text.length>100000)return response(413,{error:'Request too large'});
      const update=JSON.parse(text);if(!Number.isSafeInteger(update.update_id)||update.update_id<0)return response(400,{error:'Invalid update'});
      await store.request('jobradar_updates',{method:'POST',body:{update_id:update.update_id,payload:update},prefer:'resolution=ignore-duplicates,return=minimal'});
      // The minute scheduler retries the durable queue if this immediate call fails.
      EdgeRuntime.waitUntil(internal('/process',{updateId:update.update_id},config).catch(()=>{}));
      return response(200,{ok:true});
    }else{
      if(req.method!=='POST'||!equal(req.headers.get('X-Jobradar-Secret'),config.jobradar_cron))return response(403,{error:'Forbidden'});
      const text=await req.text();if(text.length>2000000)return response(413,{error:'Request too large'});const input=JSON.parse(text||'{}');
      if(path==='/refresh'){
        const source=sources[input.source];if(!source)return response(400,{error:'Invalid source'});
        if(!await store.claimSource(source.key,source.ttl||6*3600000))return response(200,{ok:true,state:'cooldown'});
        try{
          const raw=(await source.load(fetchJSON)).filter(isTechCandidate);const now=Date.now(),run=crypto.randomUUID();
          if(!raw.length)await store.setCache(source.key,[],now);
          for(let offset=0;offset<raw.length;offset+=20)await store.request('jobradar_imports',{method:'POST',body:{run_id:run,source:source.key,offset_index:offset,timestamp:now,total_batches:Math.ceil(raw.length/20),raw_jobs:raw.slice(offset,offset+20)}});
          await store.setMeta('source-state:'+source.key,'queued');return response(200,{ok:true,source:source.key,queued:raw.length});
        }catch{await store.setMeta('source-state:'+source.key,'unavailable');return response(200,{ok:false,state:'source unavailable; existing cache retained'});}
      }
      if(path==='/ingest'){
        if(!/^[a-f0-9-]{36}$/.test(input.batchId||''))return response(400,{error:'Invalid batch'});
        if(!await store.claimTask('batch:'+input.batchId,90000))return response(200,{ok:true,state:'busy'});
        const row=(await store.request('jobradar_imports',{query:{id:'eq.'+input.batchId,processed_jobs:'is.null',limit:1}}))[0];
        if(!row)return response(200,{ok:true,state:'complete'});
        const hydrated=await hydrateJobs(row.raw_jobs,fetchJSON);
        const jobs=hydrated.map(job=>classify({...job,prestige:COMPANIES.find(c=>c.company.toLowerCase()===String(job.company).toLowerCase())?.prestige||job.prestige})).filter(Boolean);
        await store.request('jobradar_imports',{method:'PATCH',query:{id:'eq.'+row.id},body:{processed_jobs:jobs}});
        const complete=await store.request('rpc/jobradar_finish_import',{method:'POST',body:{p_run:row.run_id,p_source:row.source}});
        if(complete)await store.setMeta('source-state:'+row.source,'fresh');
        return response(200,{ok:true,processed:row.raw_jobs.length,matches:jobs.length,complete});
      }
      if(path==='/process'){
        if(!Number.isSafeInteger(input.updateId)||input.updateId<0)return response(400,{error:'Invalid update'});
        const row=(await store.request('jobradar_updates',{query:{update_id:'eq.'+input.updateId,completed:'eq.false',limit:1}}))[0];
        if(!row)return response(200,{ok:true,state:'complete'});
        const chat=row.payload.callback_query?.message?.chat?.id||row.payload.message?.chat?.id;
        if(!await store.claimTask('update:'+row.update_id,90000))return response(200,{ok:true,state:'busy'});
        if(chat&&!await store.claimTask('chat:'+chat,120000))return response(202,{ok:true,state:'queued'});
        try{
          const collector=new CachedCollector(store,sources);await collector.refresh();
          const bot=new JobBot(new Telegram(config.jobradar_token),store,collector,{miniAppURL:origin});
          await bot.handle(row.payload);await store.request('jobradar_updates',{method:'PATCH',query:{update_id:'eq.'+row.update_id},body:{completed:true,payload:{update_id:row.update_id}}});
        }finally{if(chat)await store.request('jobradar_leases',{method:'DELETE',query:{key:'eq.task:chat:'+chat}});}
        return response(200,{ok:true});
      }
      if(path==='/alerts'){
        if(!/^\d{1,20}$/.test(input.userId||''))return response(400,{error:'Invalid user'});
        if(!await store.claimTask('alerts:'+input.userId,60000))return response(200,{ok:true,state:'busy'});
        const scopedStore=new Proxy(store,{get(target,property){if(property==='subscribers')return async()=>{const user=await target.user(input.userId);return user.alerts?[user]:[];};const value=target[property];return typeof value==='function'?value.bind(target):value;}});
        await new JobBot(new Telegram(config.jobradar_token),scopedStore,new CachedCollector(store,sources),{miniAppURL:origin}).alertTick();
        return response(200,{ok:true});
      }
      if(path==='/seed'){
        // Used only for the one-time transfer of this bot's existing local records.
        const tables=['jobradar_cache','jobradar_users','jobradar_saved','jobradar_delivered'];
        if(!tables.includes(input.table)||!Array.isArray(input.rows)||input.rows.length>500)return response(400,{error:'Invalid import'});
        if(await store.meta('seed-complete'))return response(409,{error:'Transfer already completed'});
        if(input.rows.length){try{await store.request(input.table,{method:'POST',body:input.rows,prefer:'resolution=ignore-duplicates,return=minimal'});}catch(error){return response(500,{error:error.message});}}
        return response(200,{ok:true,rows:input.rows.length});
      }
      return response(404,{error:'Not found'});
    }
    for(const [header,value] of Object.entries(cors))result.headers.set(header,value);return result;
  }catch(error){console.error('Job Radar request failed:',error.name,error.message?.startsWith('Supabase storage request failed')?error.message:'');const result=response(500,{error:'Cloud request could not be processed.'});for(const [header,value]of Object.entries(cors))result.headers.set(header,value);return result;}
}
Deno.serve(handler);
