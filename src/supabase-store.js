import {DEFAULT_FILTERS} from './domain.js';

// Server-only adapter. Never import this module into the Mini App.
export class SupabaseStore {
  constructor({url,key,fetcher=fetch}) {
    const parsed=new URL(url);
    if(parsed.protocol!=='https:'||parsed.username||parsed.password||!key)throw new Error('Valid server-side Supabase configuration is required.');
    this.base=parsed.origin+'/rest/v1/';this.key=key;this.fetcher=fetcher;this.kind='supabase';
  }
  id(value){const id=String(value);if(!/^\d{1,20}$/.test(id))throw new Error('Invalid Telegram user ID');return id;}
  async request(table,{method='GET',query={},body,prefer='return=minimal'}={}) {
    const url=new URL(table,this.base);url.search=new URLSearchParams(query).toString();
    const response=await this.fetcher(url,{method,headers:{apikey:this.key,...(!this.key.startsWith('sb_secret_')?{Authorization:`Bearer ${this.key}`} : {}),'Content-Type':'application/json',Prefer:prefer},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});
    if(!response.ok)throw new Error(`Supabase storage request failed (${response.status}).`);
    const text=await response.text();return text?JSON.parse(text):null;
  }
  async all(table,query={}) {
    const rows=[];for(let offset=0;;offset+=1000){const page=await this.request(table,{query:{...query,limit:1000,offset}});rows.push(...page);if(page.length<1000)break;}return rows;
  }
  async catalogRows({query='',id=null}={}) {return this.request('rpc/jobradar_catalog',{method:'POST',body:{p_query:query,p_id:id}});}
  async catalogJob(id) {return (await this.catalogRows({id})).flatMap(row=>row.jobs).find(job=>job.id===id)||null;}
  async user(value) {
    const id=this.id(value);
    let row=(await this.request('jobradar_users',{query:{id:`eq.${id}`,select:'id,filters,alerts',limit:1}}))[0];
    if(!row){await this.request('jobradar_users',{method:'POST',body:{id,filters:DEFAULT_FILTERS,alerts:false},prefer:'resolution=ignore-duplicates,return=minimal'});row=(await this.request('jobradar_users',{query:{id:`eq.${id}`,select:'id,filters,alerts',limit:1}}))[0];}
    if(!row)throw new Error('Telegram profile could not be created.');
    return {id,filters:{...DEFAULT_FILTERS,...row.filters},alerts:!!row.alerts};
  }
  async setFilters(id,filters){await this.user(id);await this.request('jobradar_users',{method:'PATCH',query:{id:`eq.${this.id(id)}`},body:{filters}});}
  async careerProfile(id){const row=(await this.request('jobradar_profiles',{query:{user_id:`eq.${this.id(id)}`,select:'data,updated_at',limit:1}}))[0];return row?{profile:row.data,updatedAt:row.updated_at}:null;}
  async setCareerProfile(id,profile){await this.user(id);const updatedAt=new Date().toISOString();await this.request('jobradar_profiles',{method:'POST',body:{user_id:this.id(id),data:profile,updated_at:updatedAt},prefer:'resolution=merge-duplicates,return=minimal'});return {profile,updatedAt};}
  async setAlerts(id,alerts){await this.user(id);await this.request('jobradar_users',{method:'PATCH',query:{id:`eq.${this.id(id)}`},body:{alerts:!!alerts}});}
  async subscribers(){return (await this.all('jobradar_users',{alerts:'eq.true',select:'id,filters,alerts',order:'id.asc'})).map(row=>({id:String(row.id),filters:{...DEFAULT_FILTERS,...row.filters},alerts:!!row.alerts}));}
  async isSaved(id,jobId){return !!(await this.request('jobradar_saved',{query:{user_id:`eq.${this.id(id)}`,job_id:`eq.${jobId}`,select:'job_id',limit:1}})).length;}
  async setSaved(id,job,saved){await this.user(id);const query={user_id:`eq.${this.id(id)}`,job_id:`eq.${job.id}`};if(saved)await this.request('jobradar_saved',{method:'POST',body:{user_id:this.id(id),job_id:job.id,job},prefer:'resolution=merge-duplicates,return=minimal'});else await this.request('jobradar_saved',{method:'DELETE',query});return !!saved;}
  async toggleSaved(id,job){return this.setSaved(id,job,!await this.isSaved(id,job.id));}
  async saved(id){return (await this.all('jobradar_saved',{user_id:`eq.${this.id(id)}`,select:'job',order:'created_at.desc,job_id.asc'})).map(row=>row.job);}
  async seen(id,jobId){return !!(await this.request('jobradar_delivered',{query:{user_id:`eq.${this.id(id)}`,job_id:`eq.${jobId}`,select:'job_id',limit:1}})).length;}
  async deliveredIds(id){return new Set((await this.all('jobradar_delivered',{user_id:`eq.${this.id(id)}`,select:'job_id',order:'job_id.asc'})).map(row=>row.job_id));}
  async markSeen(id,jobs){if(!jobs.length)return;await this.user(id);for(let offset=0;offset<jobs.length;offset+=500)await this.request('jobradar_delivered',{method:'POST',body:jobs.slice(offset,offset+500).map(job=>({user_id:this.id(id),job_id:job.id})),prefer:'resolution=ignore-duplicates,return=minimal'});}
  async cache(source){const row=(await this.request('jobradar_cache',{query:{source:`eq.${source}`,select:'timestamp,jobs',limit:1}}))[0];return row?{timestamp:Number(row.timestamp),jobs:row.jobs}:null;}
  async setCache(source,jobs,timestamp=Date.now()){await this.request('jobradar_cache',{method:'POST',body:{source,jobs,timestamp},prefer:'resolution=merge-duplicates,return=minimal'});}
  async meta(key){return (await this.request('jobradar_meta',{query:{key:`eq.${key}`,select:'value',limit:1}}))[0]?.value;}
  async setMeta(key,value){await this.request('jobradar_meta',{method:'POST',body:{key,value:String(value)},prefer:'resolution=merge-duplicates,return=minimal'});}
  async claimSource(source,ttl){return this.request('rpc/jobradar_claim',{method:'POST',body:{p_key:`source:${source}`,p_ttl_ms:ttl}});}
  async claimTask(key,ttl){return this.request('rpc/jobradar_claim',{method:'POST',body:{p_key:`task:${key}`,p_ttl_ms:ttl}});}
  async setSession(id,session){await this.user(id);await this.request('jobradar_sessions',{method:'POST',body:{user_id:this.id(id),session:{key:session.key,saved:session.saved,jobIds:session.jobs.map(j=>j.id)},expires_at:new Date(Date.now()+30*60000).toISOString()},prefer:'resolution=merge-duplicates,return=minimal'});}
  async getSession(id){return (await this.request('jobradar_sessions',{query:{user_id:`eq.${this.id(id)}`,expires_at:`gt.${new Date().toISOString()}`,select:'session',limit:1}}))[0]?.session;}
  async deleteUser(id){await this.request('jobradar_users',{method:'DELETE',query:{id:`eq.${this.id(id)}`}});}
  close(){}
}
