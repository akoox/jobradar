import { DEFAULT_FILTERS, FILTER_OPTIONS, searchJobs, card, escapeHTML, matches } from './domain.js';
import { TelegramError } from './telegram.js';
import { randomUUID } from 'node:crypto';
import {COUNTRIES} from './miniapp-filters.js';

const HELP = `<b>Tech Job Radar</b>\nEnglish tech jobs and internships across 68 supported countries, including Europe, Israel, North America and Asia-Pacific.\n\n` +
  `/search python — search titles, companies, skills and descriptions\n/internships — internships only\n/jobs — browse with current filters\n/filters — change filters with buttons\n/country DE — country code; /country all for all supported countries\n/reset — reset all filters\n/saved — saved jobs\n/alerts on — opt in to new matching jobs\n/alerts off — disable alerts\n/sources — source freshness and external search\n/privacy — stored data and deletion\n/help — this guide\n\n` +
  `Internships appear first by default. Prestige is a manually curated company tier. Difficulty is a rule-based estimate, not interview difficulty or hiring odds. Unknown fields stay unknown. Remote jobs may still have country, visa and timezone restrictions.`;
const button = (text,callback_data) => ({text,callback_data});
export function descriptionPages(text) {
  const result=[];
  while(text.length>3000) {
    const boundary=text.lastIndexOf('\n',3000);
    let end=boundary>1500 ? boundary : 3000;
    if(/[\uD800-\uDBFF]/.test(text[end-1])) end--;
    result.push(text.slice(0,end));text=text.slice(end);
  }
  if(text)result.push(text);
  return result.length ? result : ['No description provided.'];
}
export class JobBot {
  constructor(telegram,store,collector,{allowed = [],miniAppURL = ''} = {}) {
    this.telegram=telegram; this.store=store; this.collector=collector; this.allowed=new Set(allowed.map(String)); this.sessions=new Map(); this.serial=0;
    this.miniAppURL=miniAppURL;
  }
  menu() { return [...(this.miniAppURL ? [[{text:'Open Job Radar',web_app:{url:this.miniAppURL}}]] : []),[button('Browse jobs','browse'),button('Internships','internships')],[button('Filters','filters'),button('Saved jobs','saved')]]; }
  async handle(update) {
    const callback=update.callback_query;
    const message=callback?.message || update.message;
    if (!message || message.chat?.type !== 'private') return;
    const id=String(message.chat.id);
    if (this.allowed.size && !this.allowed.has(String(callback?.from?.id || message.from?.id))) {
      if (callback) await this.telegram.call('answerCallbackQuery',{callback_query_id:callback.id,text:'This bot is private.'});
      else await this.telegram.send(id,'This bot is private.');
      return;
    }
    if (callback) {
      await this.telegram.call('answerCallbackQuery',{callback_query_id:callback.id});
      return this.callback(id,callback.data || '');
    }
    if (!message.text) return;
    const text=message.text.trim();
    const [raw,...words]=text.split(/\s+/); const command=raw.split('@')[0].toLowerCase(); const arg=words.join(' ');
    const user=await this.store.user(id);
    if(command==='/app') return this.telegram.send(id,this.miniAppURL ? 'Open Job Radar to read full vacancies, explore internships and save your favorites inside Telegram.' : 'The Mini App URL has not been configured yet.',this.menu());
    if (command === '/start' || command === '/help') return this.telegram.send(id,HELP,this.menu());
    if (command === '/filters') return this.filters(id);
    if (command === '/sources') return this.sources(id);
    if (command === '/privacy') return this.telegram.send(id,`Stored ${this.store.kind==='supabase'?'in the bot’s Supabase database':'locally'}: Telegram chat ID, filters, alert preference, saved job listings and IDs of delivered alerts. No CV, phone number or profile is collected. /alerts off disables messages. Delete removes your user records; source caches are public job data.`,[[button('Delete my data','delete-user')]]);
    if (command === '/alerts') {
      if (!['on','off'].includes(arg.toLowerCase())) return this.telegram.send(id,'Use /alerts on or /alerts off.');
      const on=arg.toLowerCase()==='on';
      if (on && !user.alerts) { await this.collector.refresh(); await this.store.markSeen(id,this.collector.jobs); }
      await this.store.setAlerts(id,on);
      return this.telegram.send(id,on ? 'Alerts enabled for your current filters. Existing jobs form the baseline; new matches arrive after source refreshes (every 6 hours). Use /jobs to browse existing listings.' : 'Alerts disabled.');
    }
    if (command === '/stop') { await this.store.setAlerts(id,false); this.sessions.delete(id); return this.telegram.send(id,'Alerts stopped.'); }
    if (command === '/saved') return this.browse(id,true);
    if (command === '/reset') { await this.store.setFilters(id,{...DEFAULT_FILTERS}); return this.filters(id); }
    if (command === '/country') {
      const country=arg.toLowerCase()==='all' ? 'all' : arg.toUpperCase()==='GB' ? 'UK' : arg.toUpperCase();
      const valid=COUNTRIES;
      if (country !== 'all' && !valid.includes(country)) return this.telegram.send(id,'Use /country IL for Israel, a supported country code such as US, SG, DE or UK, or /country all. Worldwide remote jobs are included.');
      await this.store.setFilters(id,{...user.filters,country}); return this.browse(id);
    }
    if (command === '/internships') { await this.store.setFilters(id,{...user.filters,type:'internship',level:'all',sort:'internships'}); return this.browse(id); }
    if (command === '/search' || !command.startsWith('/')) {
      await this.store.setFilters(id,{...user.filters,query:(command === '/search' ? arg : text).slice(0,200)}); return this.browse(id);
    }
    if (command === '/jobs') return this.browse(id);
    return this.telegram.send(id,'Unknown command. Use /help.',this.menu());
  }
  filterText(f) {
    return Object.entries(f).map(([k,v]) => `${k==='excludeCountries'?'Excluded countries':k}: ${v === '' ? '(empty)' : k === 'days' && v === 0 ? 'any date' : v}`).join('\n');
  }
  async filters(id) {
    const user=await this.store.user(id);
    const keys=Object.keys(FILTER_OPTIONS);
    const rows=[]; for(let i=0;i<keys.length;i+=2) rows.push(keys.slice(i,i+2).map(k => button(`${k}: ${user.filters[k]}`,`filter:${k}`)));
    rows.push([button('Country','country-help'),button('Clear keyword','clear-query')],[button('Show results','browse'),button('Reset all','reset')]);
    return this.telegram.send(id,`<b>Your filters</b>\n${escapeHTML(this.filterText(user.filters))}\n\nAll listings are in English. Country scope: 68 supported countries and explicitly worldwide remote roles.`,rows);
  }
  async callback(id,data) {
    if(data === 'delete-user') {await this.store.deleteUser(id);this.sessions.delete(id);return this.telegram.send(id,'Your stored user data has been deleted. /start creates a new profile.');}
    if(data === 'filters') return this.filters(id);
    if(data === 'browse') return this.browse(id);
    if(data === 'saved') return this.browse(id,true);
    if(data === 'internships') { const u=await this.store.user(id);await this.store.setFilters(id,{...u.filters,type:'internship',level:'all',sort:'internships'});return this.browse(id); }
    if(data === 'reset' || data === 'clear-query') { const u=await this.store.user(id);await this.store.setFilters(id,data === 'reset' ? {...DEFAULT_FILTERS} : {...u.filters,query:''});return this.filters(id); }
    if(data === 'country-help') return this.telegram.send(id,'Use /country UK, /country DE, /country FR, /country NL, /country US, /country SG, or another supported country code. /country all removes the country filter.');
    const [action,key,value]=data.split(':');
    if(action === 'filter' && FILTER_OPTIONS[key]) {
      return this.telegram.send(id,`Choose ${key}`,FILTER_OPTIONS[key].map(v => [button(String(v),`set:${key}:${v}`)]));
    }
    if(action === 'set' && FILTER_OPTIONS[key]) {
      const chosen=FILTER_OPTIONS[key].find(v => String(v)===value);
      if(chosen===undefined) return;
      const u=await this.store.user(id);await this.store.setFilters(id,{...u.filters,[key]:chosen});return this.filters(id);
    }
    let session=this.sessions.get(id);
    if(!session && this.store.getSession){const savedSession=await this.store.getSession(id);if(savedSession){await this.collector.refresh();const available=savedSession.saved?await this.store.saved(id):this.collector.jobs;session={...savedSession,jobs:savedSession.jobIds.map(jobId=>available.find(j=>j.id===jobId))};this.sessions.set(id,session);}}
    if(!session || key!==session.key) return this.telegram.send(id,'This result session has expired. Use /jobs or /saved.',this.menu());
    const index=Number(value);
    if(!Number.isInteger(index) || index<0 || index>=session.jobs.length) return;
    let job=session.jobs[index];
    if(!job)return this.telegram.send(id,'This listing is no longer available in your result session. Use /jobs or /saved.',this.menu());
    if(this.collector.fullJob){job=await this.collector.fullJob(job);session.jobs[index]=job;}
    if(action === 'page') return this.show(id,session,index);
    if(action === 'save') { const saved=await this.store.toggleSaved(id,job); await this.telegram.send(id,saved ? 'Saved.' : 'Removed from saved jobs.');return this.show(id,session,index); }
    if(action === 'details' || action === 'desc') {
      const pages=descriptionPages(job.description);const page=action==='details' ? 0 : Number(data.split(':')[3]);
      if(!Number.isInteger(page) || page<0 || page>=pages.length)return;
      const nav=[];if(page>0)nav.push(button('← Previous page',`desc:${session.key}:${index}:${page-1}`));if(page<pages.length-1)nav.push(button('Continue reading →',`desc:${session.key}:${index}:${page+1}`));
      const rows=[];if(nav.length)rows.push(nav);rows.push([button('Back to vacancy',`page:${session.key}:${index}`)]);
      return this.telegram.send(id,`<b>${escapeHTML(job.title)}</b>\nFull description · ${page+1} / ${pages.length}\n\n${escapeHTML(pages[page])}`,rows);
    }
  }
  async browse(id,saved=false) {
    const u=await this.store.user(id);
    if(!saved&&!this.collector.search)await this.collector.refresh();
    const jobs=saved ? await this.store.saved(id) : this.collector.search?await this.collector.search(u.filters):searchJobs(this.collector.jobs,u.filters);
    if(!jobs.length) return this.telegram.send(id,saved ? 'No saved jobs yet.' : `No matches in the current source coverage. Try broader filters, clear the keyword, or check /sources.\n\n${escapeHTML(this.filterText(u.filters))}`,this.menu());
    const session={key:randomUUID().slice(0,8),jobs,saved};
    this.sessions.set(id,session);
    if(this.store.setSession)await this.store.setSession(id,session);
    return this.show(id,session,0);
  }
  async show(id,session,index) {
    const job=this.collector.fullJob?await this.collector.fullJob(session.jobs[index]):session.jobs[index];session.jobs[index]=job;
    const rows=[...(this.miniAppURL ? [[{text:'Read full vacancy in Mini App',web_app:{url:`${this.miniAppURL.replace(/\/$/,'')}/?job=${job.id}`}}]] : []),[button(await this.store.isSaved(id,job.id) ? 'Unsave' : 'Save',`save:${session.key}:${index}`),button('Read in chat',`details:${session.key}:${index}`)]];
    const nav=[];
    if(index>0) nav.push(button('← Previous',`page:${session.key}:${index-1}`));
    if(index<session.jobs.length-1) nav.push(button('Next →',`page:${session.key}:${index+1}`));
    if(nav.length) rows.push(nav);
    rows.push([button('Filters','filters'),button('Internships','internships')]);
    rows.push([{text:'Original source (optional)',url:job.url}]);
    const source=this.collector.status.find(s => s.key.toLowerCase()===job.source.toLowerCase());
    const stamp=source ? `\nCache checked: ${new Date(source.timestamp || 0).toISOString().slice(0,16)} UTC · ${escapeHTML(source.state)}` : '';
    return this.telegram.send(id,card(job,`${session.saved ? 'Saved snapshot' : 'Results'} ${index+1} / ${session.jobs.length}`)+stamp,rows);
  }
  async sources(id) {
    await this.collector.refresh();
    const summary=this.collector.status.map(s => `${escapeHTML(s.key)}: ${s.count} matches · ${escapeHTML(s.state)}${s.timestamp ? ' · '+new Date(s.timestamp).toISOString().slice(0,16)+' UTC' : ''}`).join('\n');
    const q=(await this.store.user(id)).filters.query || 'machine learning internship software';
    return this.telegram.send(id,`<b>Sources</b>\n${summary}\n\n${this.collector.jobs.length} unique English tech jobs across supported countries. Company feeds refresh every 6 hours; regional discovery feeds every 24 hours. Failed sources can retain cached listings for up to 48 hours; see timestamps. Closed listings may disappear between refreshes.\n\nLinkedIn and Glassdoor buttons open external search; they are not ingested by default. An operator can connect an authorized JSON feed. External results are not filtered by this bot.`,[
      [{text:'Search LinkedIn',url:`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}&location=Europe`}],
      [{text:'Search Glassdoor',url:`https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodeURIComponent(q)}`}]
    ]);
  }
  async alertTick() {
    await this.collector.refresh();
    for(const user of await this.store.subscribers()) {
      if(this.allowed.size && !this.allowed.has(user.id)) continue;
      const jobs=[];
      const delivered=this.store.deliveredIds?await this.store.deliveredIds(user.id):null;
      const candidates=this.collector.search?await this.collector.search(user.filters):searchJobs(this.collector.jobs,user.filters);
      for(const job of candidates){if(delivered?!delivered.has(job.id):!await this.store.seen(user.id,job.id))jobs.push(job);if(jobs.length===3)break;}
      for(const candidate of jobs) {
        const job=this.collector.fullJob?await this.collector.fullJob(candidate):candidate;
        try { await this.telegram.send(user.id,card(job,'New matching job'),this.miniAppURL ? [[{text:'Read full vacancy in Mini App',web_app:{url:`${this.miniAppURL.replace(/\/$/,'')}/?job=${job.id}`}}]] : [[{text:'Browse in chat',callback_data:'browse'}],[{text:'Original source (optional)',url:job.url}]]);await this.store.markSeen(user.id,[job]); }
        catch(error) { if(error instanceof TelegramError && error.code === 403) await this.store.setAlerts(user.id,false); break; }
      }
    }
  }
}
