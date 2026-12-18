import {verifyInitData} from '../src/miniapp-auth.js';
import {extractCriteria} from '../src/criteria.js';
import {hydrateJob} from '../src/enterprise-providers.js';
import {fetchJSON} from '../src/providers.js';
import {DEFAULT_FILTERS,FILTER_OPTIONS,searchJobs,deduplicate} from '../src/domain.js';
import {cleanFilters,COUNTRIES} from '../src/miniapp-filters.js';
import {FreeTranslator} from '../src/translation.js';
import {profileAPI} from '../src/profile-api.js';

export class CachedCollector{
  constructor(store,sources){this.store=store;this.sources=sources;this.jobs=[];this.status=[];}
  async refresh({summary=true,query='',id=null}={}){
    const activeLimit=48*3600000,staleLimit=7*86400000;
    this.queryFiltered=summary&&typeof this.store.catalogRows==='function';
    const rows=this.queryFiltered?await this.store.catalogRows({query,id}):await this.store.all('jobradar_cache',{select:'source,timestamp,jobs',order:'source.asc'});
    this.status=this.sources.map(source=>{const row=rows.find(r=>r.source===source.key);const age=Date.now()-Number(row?.timestamp||0);return {key:source.key,count:age<staleLimit?Number(row?.total_count??row?.jobs.length??0):0,timestamp:Number(row?.timestamp)||null,refreshHours:(source.ttl||6*3600000)/3600000,state:age<(source.ttl||6*3600000)?'cached':age<activeLimit?'stale (refresh pending)':age<staleLimit?'stale (verify listing before applying)':'unavailable'};});
    // Ingestion already classifies roles and skills. Re-scanning thousands of full
    // descriptions here exceeds the Edge CPU budget as the catalog grows.
    this.jobs=deduplicate(rows.filter(row=>Date.now()-Number(row.timestamp)<staleLimit).flatMap(row=>row.jobs));return this.jobs;
  }
  async search(filters){await this.refresh({query:filters.query});return searchJobs(this.jobs,this.queryFiltered?{...filters,query:''}:filters);}
  async fullJob(job){
    const full=job.description!==undefined?job:await this.store.catalogJob(job.id)||{...job,description:'',requirements:[]};
    if(full.detail){try{return await hydrateJob(full,fetchJSON)||full;}catch{}}
    return full;
  }
}

export async function catalogAPI(req,{store,collector,token,botUsername='euworkfinderbot',path}){
  const respond=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  try{
    const url=new URL(req.url);const route=path||url.pathname;
    const auth=req.headers.get('Authorization')||'';
    const user=auth.startsWith('tma ')?verifyInitData(auth.slice(4),token):null;
    if(auth&&!user)return respond(401,{error:'Reopen the Mini App from Telegram to refresh your session.'});
    if(!route.startsWith('/api/'))return respond(404,{error:'Not found'});
    if(route==='/api/profile')return profileAPI(req,{store,user});
    if(!user&&(req.method!=='GET'||url.searchParams.get('saved')==='1'))return respond(401,{error:'Open this app inside Telegram to use your account.'});
    const detailId=route.match(/^\/api\/jobs\/([a-f0-9]{20})(?:\/translation)?$/)?.[1]||null;
    const listFilters=route==='/api/jobs'?cleanFilters(Object.fromEntries(url.searchParams)):null;
    await collector.refresh({summary:true,query:listFilters?.query||'',id:detailId});
    const profile=user?await store.user(user.id):null;
    const saved=user?await store.saved(user.id):[];
    if(req.method==='GET'&&route==='/api/bootstrap')return respond(200,{user,careerProfile:user?(await store.careerProfile(user.id))?.profile||null:null,botUsername,storage:'supabase',filters:profile?.filters||DEFAULT_FILTERS,alerts:profile?.alerts||false,savedIds:saved.map(j=>j.id),total:collector.jobs.length,internships:collector.jobs.filter(j=>j.type==='internship').length,options:{...FILTER_OPTIONS,country:['all',...COUNTRIES]},sources:collector.status});
    if(req.method==='GET'&&route==='/api/jobs'){
      const filters=listFilters;const onlySaved=url.searchParams.get('saved')==='1';
      const found=searchJobs(onlySaved?saved:collector.jobs,collector.queryFiltered&&!onlySaved?{...filters,query:''}:filters);
      const offset=Math.max(0,Math.min(20000,parseInt(url.searchParams.get('offset')||'0')||0));
      const jobs=found.slice(offset,offset+24).map(({description,requirements,difficultyReason,detail,...job})=>({...job,saved:saved.some(s=>s.id===job.id)}));
      return respond(200,{jobs,total:found.length,nextOffset:offset+jobs.length<found.length?offset+jobs.length:null});
    }
    const translationRoute=route.match(/^\/api\/jobs\/([a-f0-9]{20})\/translation$/);
    if(req.method==='GET'&&translationRoute){
      const job=collector.jobs.find(j=>j.id===translationRoute[1])||saved.find(j=>j.id===translationRoute[1]);
      if(!job)return respond(404,{error:'Job not found'});
      if(!await store.claimTask('translate:'+job.id,60000))return respond(429,{error:'Translation is busy. Please try again shortly.'});
      try{return respond(200,{translation:await new FreeTranslator(store).translateJob(job,extractCriteria(job.description))});}
      finally{await store.request('jobradar_leases',{method:'DELETE',query:{key:'eq.task:translate:'+job.id}});}
    }
    const match=route.match(/^\/api\/jobs\/([a-f0-9]{20})$/);
    if(req.method==='GET'&&match){const listed=collector.jobs.find(j=>j.id===match[1])||saved.find(j=>j.id===match[1]);if(!listed)return respond(404,{error:'This listing is no longer in the current catalog.'});const full=collector.fullJob?await collector.fullJob(listed):listed;const {detail,...job}=full;return respond(200,{job:{...job,criteria:extractCriteria(job.description),saved:saved.some(j=>j.id===job.id)},isSnapshot:!collector.jobs.some(j=>j.id===job.id)});}
    if(req.method==='POST'){
      const text=await req.text();if(text.length>20000)return respond(413,{error:'Request too large'});const input=JSON.parse(text||'{}');
      if(route==='/api/saved'){const job=typeof store.catalogJob==='function'?await store.catalogJob(input.jobId)||saved.find(j=>j.id===input.jobId):collector.jobs.find(j=>j.id===input.jobId)||saved.find(j=>j.id===input.jobId);if(!job)return respond(404,{error:'Job not found'});if(typeof input.saved!=='boolean')return respond(400,{error:'A saved boolean is required.'});await store.setSaved(user.id,job,input.saved);return respond(200,{saved:input.saved,savedIds:(await store.saved(user.id)).map(j=>j.id)});}
      if(route==='/api/preferences'){const filters=input.filters?cleanFilters(input.filters):profile.filters;if(input.alerts!==undefined&&typeof input.alerts!=='boolean')return respond(400,{error:'An alerts boolean is required.'});if(input.alerts===true&&!profile.alerts)await store.markSeen(user.id,collector.jobs);await store.setFilters(user.id,filters);if(input.alerts!==undefined)await store.setAlerts(user.id,input.alerts);return respond(200,{filters,alerts:(await store.user(user.id)).alerts});}
    }
    if(req.method==='DELETE'&&route==='/api/account'){await store.deleteUser(user.id);return respond(200,{deleted:true});}
    return respond(404,{error:'Not found'});
  }catch(error){console.error('Catalog request failed',error.name,error.message);return respond(400,{error:['Invalid filter','Invalid country'].includes(error.message)?error.message:'Request could not be processed.'});}
}
