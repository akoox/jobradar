import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { verifyInitData } from './miniapp-auth.js';
import { extractCriteria } from './criteria.js';
import { DEFAULT_FILTERS, FILTER_OPTIONS, searchJobs } from './domain.js';
import {profileAPI} from './profile-api.js';

const staticFiles = {'/country-exclusions.js':['country-exclusions.js','text/javascript; charset=utf-8'],'/career-profile.js':['../src/career-profile.js','text/javascript; charset=utf-8'],'/profile-view.js':['profile-view.js','text/javascript; charset=utf-8'],'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/i18n.js':['i18n.js','text/javascript; charset=utf-8'],'/readiness.js':['../src/readiness.js','text/javascript; charset=utf-8'],'/criteria.js':['../src/criteria.js','text/javascript; charset=utf-8'],'/technology-icons.js':['technology-icons.js','text/javascript; charset=utf-8'],'/styles.css':['styles.css','text/css; charset=utf-8']};
import {cleanFilters,COUNTRIES} from './miniapp-filters.js';
export {cleanFilters} from './miniapp-filters.js';
async function body(req) {
  let buffer='';
  for await (const chunk of req) {buffer+=chunk;if(buffer.length>20000) throw new Error('Request too large');}
  return JSON.parse(buffer || '{}');
}
export function createMiniAppServer({store,collector,token,allowed=[],botUsername='euworkfinderbot'}) {
  const allowlist=new Set(allowed.map(String));
  return createServer(async (req,res)=>{
    const respond=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    // No frame restrictions: Telegram embeds this app. Source text is rendered with textContent.
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://telegram.org; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'");
    try {
      const url=new URL(req.url,'http://localhost');
      const auth=req.headers.authorization || '';
      const user=auth.startsWith('tma ') ? verifyInitData(auth.slice(4),token) : null;
      const requireUser=()=>{if(!user){respond(401,{error:'Open this app inside Telegram to use your account.'});return false;}return true;};
      if (req.method==='GET' && staticFiles[url.pathname]) {
        const [name,type]=staticFiles[url.pathname];
        const file=readFileSync(new URL(`../miniapp/${name}`,import.meta.url));
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});return res.end(file);
      }
      if (auth && !user) return respond(401,{error:'Reopen the Mini App from Telegram to refresh your session.'});
      if (allowlist.size && (!user || !allowlist.has(user.id))) return respond(403,{error:'This Mini App is private.'});
      if (url.pathname==='/health' && req.method==='GET') return respond(200,{ok:true,jobs:collector.jobs.length});
      if (!url.pathname.startsWith('/api/')) return respond(404,{error:'Not found'});
      if(url.pathname==='/api/profile'){const result=await profileAPI(new Request('http://localhost/api/profile',{method:req.method, ...(req.method==='POST'?{body:JSON.stringify(await body(req))}:{})}),{store,user});return respond(result.status,await result.json());}
      await collector.refresh();
      const profile=user ? await store.user(user.id) : null;
      const saved=user ? await store.saved(user.id) : [];
      if(req.method==='GET' && url.pathname==='/api/bootstrap') return respond(200,{
        user,careerProfile:user?(await store.careerProfile(user.id))?.profile||null:null,botUsername,storage:store.kind || 'local',filters:profile?.filters || DEFAULT_FILTERS,alerts:profile?.alerts || false,
        savedIds:saved.map(j=>j.id),total:collector.jobs.length,internships:collector.jobs.filter(j=>j.type==='internship').length,
        options:{...FILTER_OPTIONS,country:['all',...COUNTRIES]},sources:collector.status,
      });
      if(req.method==='GET' && url.pathname==='/api/jobs') {
        const filters=cleanFilters(Object.fromEntries(url.searchParams));
        const onlySaved=url.searchParams.get('saved')==='1';
        if(onlySaved && !requireUser()) return;
        const found=searchJobs(onlySaved ? saved : collector.jobs,filters);
        const offset=Math.max(0,Math.min(20000,parseInt(url.searchParams.get('offset') || '0') || 0));
        const jobs=found.slice(offset,offset+24).map(({description,requirements,difficultyReason,...job})=>({...job,saved:saved.some(s=>s.id===job.id)}));
        return respond(200,{jobs,total:found.length,nextOffset:offset+jobs.length<found.length ? offset+jobs.length : null});
      }
      const jobRoute=url.pathname.match(/^\/api\/jobs\/([a-f0-9]{20})$/);
      if(req.method==='GET' && jobRoute) {
        const job=collector.jobs.find(j=>j.id===jobRoute[1]) || saved.find(j=>j.id===jobRoute[1]);
        if(!job) return respond(404,{error:'This listing is no longer in the current catalog.'});
        return respond(200,{job:{...job,criteria:extractCriteria(job.description),saved:!!user && await store.isSaved(user.id,job.id)},isSnapshot:!collector.jobs.some(j=>j.id===job.id)});
      }
      if(req.method==='POST' && url.pathname==='/api/saved') {
        if(!requireUser()) return;
        const input=await body(req);
        const job=collector.jobs.find(j=>j.id===input.jobId) || saved.find(j=>j.id===input.jobId);
        if(!job) return respond(404,{error:'Job not found'});
        const desired=input.saved;
        if(typeof desired!=='boolean') return respond(400,{error:'A saved boolean is required.'});
        await store.setSaved(user.id,job,desired);
        return respond(200,{saved:desired,savedIds:(await store.saved(user.id)).map(j=>j.id)});
      }
      if(req.method==='POST' && url.pathname==='/api/preferences') {
        if(!requireUser()) return;
        const input=await body(req);
        const filters=input.filters ? cleanFilters(input.filters) : profile.filters;
        if(input.alerts!==undefined && typeof input.alerts!=='boolean') return respond(400,{error:'An alerts boolean is required.'});
        if(input.alerts===true && !profile.alerts) await store.markSeen(user.id,collector.jobs);
        await store.setFilters(user.id,filters);
        if(input.alerts!==undefined) await store.setAlerts(user.id,input.alerts);
        return respond(200,{filters,alerts:(await store.user(user.id)).alerts});
      }
      if(req.method==='DELETE' && url.pathname==='/api/account') {
        if(!requireUser()) return;await store.deleteUser(user.id);return respond(200,{deleted:true});
      }
      return respond(404,{error:'Not found'});
    } catch(error) {return respond(400,{error:['Invalid filter','Invalid country','Request too large'].includes(error.message) ? error.message : 'Request could not be processed.'});}
  });
}
