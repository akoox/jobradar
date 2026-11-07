import companies from '../config/companies.json' with {type:'json'};
import { classify, deduplicate, plain, safeURL, enrichJob } from './domain.js';
import {loadEnterprise,hydrateJobs} from './enterprise-providers.js';

export const COMPANIES = companies;
const TTL = 6 * 3600000;
const STALE_LIMIT = 48 * 3600000;
export async function fetchJSON(url,options={}) {
  const response = await fetch(url, { ...options,headers:{'Accept':'application/json','User-Agent':'TechJobRadar/1.1',...options.headers}, signal:AbortSignal.timeout(25000) });
  if (!response.ok){const error=new Error(`HTTP ${response.status}`);error.status=response.status;throw error;}
  return response.json();
}
export function remotiveRows(data) {
  if (!Array.isArray(data.jobs)) throw new Error('Unexpected response: jobs missing');
  return data.jobs.map(j => ({title:j.title,company:j.company_name,description:j.description,location:j.candidate_required_location,
    remote:true,type:j.job_type,tags:j.tags || [],date:j.publication_date,salary:j.salary,url:j.url,source:'Remotive'}));
}
export function arbeitnowRows(data, source) {
  if (!Array.isArray(data.data)) throw new Error('Unexpected response: data missing');
  return data.data.map(j => ({title:j.title,company:j.company_name,description:j.description,location:j.location,remote:j.remote,
    type:(j.job_types || []).join(' '),tags:j.tags || [],date:j.created_at ? new Date(j.created_at * 1000).toISOString() : null,url:j.url,source}));
}
export function greenhouseRows(data, company) {
  if (!Array.isArray(data.jobs)) throw new Error('Unexpected response: jobs missing');
  return data.jobs.filter(j => j.internal_job_id !== null).map(j => ({title:j.title,company:company.company,prestige:company.prestige,
    description:j.content,location:[j.location?.name,...(j.offices || []).map(o => o.location)].filter(Boolean).join('; '),
    tags:(j.departments || []).map(d => d.name),language:j.language,date:j.updated_at,dateKind:'Updated',url:j.absolute_url,source:`Greenhouse · ${company.company}`}));
}
export function leverRows(data, company) {
  if (!Array.isArray(data)) throw new Error('Unexpected response: list missing');
  return data.map(j => ({title:j.text,company:company.company,prestige:company.prestige,
    description:[j.descriptionPlain || j.description,...(j.lists || []).map(l => `${l.text}\n${plain(l.content)}`),j.additionalPlain || j.additional].filter(Boolean).join('\n'),
    location:[j.categories?.location,...(j.categories?.allLocations || [])].filter(Boolean).join('; '),country:j.country?.toUpperCase(),
    workplace:j.workplaceType,type:j.categories?.commitment,tags:[j.categories?.team,j.categories?.department].filter(Boolean),
    salary:j.salaryRange ? `${j.salaryRange.min ?? '?'}–${j.salaryRange.max ?? '?'} ${j.salaryRange.currency || ''} / ${j.salaryRange.interval || ''}` : plain(j.salaryDescriptionPlain),
    url:j.hostedUrl,source:`Lever · ${company.company}`}));
}
export function feedRows(data) {
  if (!Array.isArray(data.jobs)) throw new Error('Feed must contain a jobs array');
  return data.jobs.map(j => ({...j, prestige:undefined, source:j.source || 'Imported feed'}));
}
const dateValue=value=>typeof value==='number'?new Date(value<1e12?value*1000:value).toISOString():value;
export function himalayasRows(data,source='Himalayas'){
  if(!Array.isArray(data.jobs))throw new Error('Unexpected Himalayas response');
  return data.jobs.filter(j=>!j.expiryDate||Date.parse(dateValue(j.expiryDate))>Date.now()).map(j=>{
    const restrictions=j.locationRestrictions||[];
    const names=restrictions.map(r=>typeof r==='string'?r:r.name||r.alpha2);
    return {title:j.title,company:j.companyName,description:j.description,location:names.length?names.join('; '):'Worldwide',country:restrictions.length===1?restrictions[0]?.alpha2:undefined,
      remote:true,type:j.employmentType,tags:[...(j.categories||[]),...(j.parentCategories||[])],date:dateValue(j.pubDate),
      salary:j.minSalary||j.maxSalary?`${j.minSalary??'?'}–${j.maxSalary??'?'} ${j.currency||''} / ${j.salaryPeriod||'annual'}`:undefined,
      url:j.applicationLink,source};
  });
}
export function jobicyRows(data){
  if(!Array.isArray(data.jobs))throw new Error('Unexpected Jobicy response');
  return data.jobs.map(j=>({title:j.jobTitle,company:j.companyName,description:j.jobDescription,location:j.jobGeo,remote:true,type:(j.jobType||[]).join(' '),tags:j.jobIndustry||[],date:j.pubDate,
    salary:j.salaryMin||j.salaryMax?`${j.salaryMin??'?'}–${j.salaryMax??'?'} ${j.salaryCurrency||''} / ${j.salaryPeriod||''}`:undefined,url:j.url,source:'Jobicy'}));
}
export function remoteokRows(data){
  if(!Array.isArray(data))throw new Error('Unexpected Remote OK response');
  return data.filter(j=>j.id&&j.position&&j.description).map(j=>({title:j.position,company:j.company,description:j.description,location:j.location||'Not specified',remote:true,tags:j.tags||[],date:j.date,
    salary:j.salary_min||j.salary_max?`${j.salary_min??'?'}–${j.salary_max??'?'} USD / annual`:undefined,url:j.url,source:'Remote OK'}));
}
export function ashbyRows(data, company) {
  if (!Array.isArray(data.jobs)) throw new Error('Unexpected response: jobs missing');
  return data.jobs.filter(j => j.isListed === true).map(j => ({title:j.title,company:company.company,prestige:company.prestige,
    description:j.descriptionPlain || j.descriptionHtml,
    location:[j.location,j.address?.postalAddress?.addressCountry,...(j.secondaryLocations || []).flatMap(l=>[l.location,(l.address?.postalAddress || l.address)?.addressCountry])].filter(Boolean).join('; '),
    remote:j.isRemote,workplace:({OnSite:'on-site',Remote:'remote',Hybrid:'hybrid'})[j.workplaceType],
    type:j.employmentType,tags:[j.department,j.team].filter(Boolean),date:j.publishedAt,dateKind:'Published / republished',
    salary:j.compensation?.scrapeableCompensationSalarySummary || j.compensation?.compensationTierSummary,
    url:j.jobUrl,source:`Ashby · ${company.company}`}));
}
function prestigeFor(raw) {
  return COMPANIES.find(c => c.company.toLowerCase() === String(raw.company).toLowerCase())?.prestige || raw.prestige;
}
function specialtyFeed(key,queries){
  return {key,ttl:24*3600000,load:async get=>{
    const unique=new Map();
    for(const q of queries)for(const country of ['GB','DE','FR','NL','PL','IL'])for(let page=1;page<=2;page++){
      const url=new URL('https://himalayas.app/jobs/api/search');
      for(const [name,value]of Object.entries({q,country,sort:'recent',page}))url.searchParams.set(name,value);
      const data=await get(url.href);
      for(const job of himalayasRows(data,key))unique.set(job.url,job);
      if(!data.jobs.length||page*(data.limit||20)>=data.totalCount)break;
    }
    return [...unique.values()];
  }};
}
export function sourceDefinitions(feedURL = '') {
  const definitions = [
    {key:'Remotive', load:async get => remotiveRows(await get('https://remotive.com/api/remote-jobs'))},
    ...[['Arbeitnow Europe','https://www.arbeitnow.com'],['Arbeitnow UK','https://www.arbeitnow.co.uk']].map(([key,base]) => ({key,load:async get => {
      const jobs = [];
      for (let page = 1; page <= 3; page++) {
        const data = await get(`${base}/api/job-board-api?page=${page}`); jobs.push(...arbeitnowRows(data,key));
        if (!data.links?.next) break;
      }
      return jobs;
    }})),
    ...COMPANIES.map(c => ({key:`${c.provider} · ${c.company}`,load:async get => c.provider === 'greenhouse'
      ? greenhouseRows(await get(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.board)}/jobs?content=true`),c)
      : c.provider === 'ashby' ? ashbyRows(await get(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.board)}?includeCompensation=true`),c)
      : c.provider==='lever'?leverRows(await get(`https://api${c.region === 'eu' ? '.eu' : ''}.lever.co/v0/postings/${encodeURIComponent(c.board)}?mode=json`),c):loadEnterprise(c,get)})),
    {key:'Jobicy',load:async get=>{
      const jobs=[];let cursor;
      for(let page=0;page<4;page++){const url=new URL('https://jobicy.com/api/v2/remote-jobs');url.searchParams.set('count','200');if(cursor)url.searchParams.set('cursor',cursor);const data=await get(url.href);jobs.push(...jobicyRows(data));cursor=data.nextCursor;if(!cursor)break;}return jobs;
    }},
    {key:'Remote OK',load:async get=>remoteokRows(await get('https://remoteok.com/api'))},
    ...[{key:'Himalayas Worldwide',params:{worldwide:'true'}},{key:'Himalayas Israel',params:{country:'IL',exclude_worldwide:'true'}}].map(({key,params})=>({key,ttl:24*3600000,load:async get=>{
      const jobs=[];
      for(let page=1;page<=10;page++){const url=new URL('https://himalayas.app/jobs/api/search');for(const [name,value]of Object.entries({...params,sort:'recent',page}))url.searchParams.set(name,value);const data=await get(url.href);jobs.push(...himalayasRows(data,key));if(!data.jobs.length||page*data.limit>=data.totalCount)break;}return jobs;
    }})),
    {key:'Himalayas Europe',ttl:24*3600000,load:async get=>{const jobs=[];for(const country of ['GB','DE','FR','NL','IE'])for(let page=1;page<=3;page++){const url=new URL('https://himalayas.app/jobs/api/search');for(const [name,value]of Object.entries({country,exclude_worldwide:'true',sort:'recent',page}))url.searchParams.set(name,value);const data=await get(url.href);jobs.push(...himalayasRows(data,'Himalayas Europe'));if(!data.jobs.length||page*data.limit>=data.totalCount)break;}return jobs;}},
  ];
  definitions.push(specialtyFeed('Himalayas .NET & C#',['.NET','C#']),specialtyFeed('Himalayas Cybersecurity',['cybersecurity','penetration testing']));
  for(const [region,countries]of [['North America',['US','CA']],['Asia Pacific',['IN','SG','AU','JP']],['Middle East',['AE','SA']],['Latin America',['BR','MX']]])definitions.push({key:'Himalayas '+region,ttl:86400000,load:async get=>{
    const unique=new Map();for(const country of countries)for(let page=1;page<=4;page++){const url=new URL('https://himalayas.app/jobs/api/search');url.search=new URLSearchParams({country,exclude_worldwide:'true',sort:'recent',page});const data=await get(url.href);for(const row of himalayasRows(data,'Himalayas '+region))unique.set(row.url,row);if(!data.jobs.length||page*(data.limit||20)>=data.totalCount)break;}return [...unique.values()];
  }});
  if (feedURL) { if (!safeURL(feedURL)) throw new Error('JOB_FEED_URL must be HTTPS without embedded credentials'); definitions.push({key:'Imported feed',load:async get => feedRows(await get(feedURL))}); }
  return definitions;
}
export class Collector {
  constructor(store, { get = fetchJSON, sources = sourceDefinitions(process.env.JOB_FEED_URL), now = () => Date.now() } = {}) {
    this.store = store; this.get = get; this.sources = sources; this.now = now; this.jobs = []; this.status = []; this.pending = null;
  }
  async refresh() {
    if (this.pending) return this.pending;
    this.pending = this.collect();
    try { return await this.pending; } finally { this.pending = null; }
  }
  async collect() {
    const now = this.now();
    const results = await Promise.all(this.sources.map(async source => {
      const cached = await this.store.cache(source.key);
      const ttl=source.ttl||TTL;
      if (cached && now - cached.timestamp < ttl) return { key:source.key, jobs:cached.jobs, timestamp:cached.timestamp, state:'cached' };
      // Failure cooldown survives restarts; it also protects Remotive's rate limit.
      const attempt = Number(await this.store.meta(`attempt:${source.key}`) || 0);
      if (attempt && now - attempt < ttl) return {key:source.key,jobs:cached && now-cached.timestamp < STALE_LIMIT ? cached.jobs : [],timestamp:cached?.timestamp,state:'unavailable (retry cooldown)'};
      if(this.store.claimSource){if(!await this.store.claimSource(source.key,ttl))return {key:source.key,jobs:cached && now-cached.timestamp < STALE_LIMIT ? cached.jobs : [],timestamp:cached?.timestamp,state:'refresh in progress / cooldown'};}else await this.store.setMeta(`attempt:${source.key}`,now);
      try {
        const raw = await hydrateJobs(await source.load(this.get),this.get);
        const jobs = raw.map(j => classify({...j,prestige:prestigeFor(j)})).filter(Boolean);
        await this.store.setCache(source.key,jobs,now);
        return {key:source.key,jobs,timestamp:now,state:'fresh'};
      } catch (error) {
        const usable = cached && now - cached.timestamp < STALE_LIMIT;
        return {key:source.key,jobs:usable ? cached.jobs : [],timestamp:cached?.timestamp,state:usable ? 'stale (source unavailable)' : 'unavailable',error:error.message};
      }
    }));
    this.jobs = deduplicate(results.flatMap(r => r.jobs.map(enrichJob).filter(Boolean)));
    this.status = results.map(({jobs,...r}) => ({...r,count:jobs.length}));
    return this.jobs;
  }
}
