import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,extractSkills,enrichJob,matches,DEFAULT_FILTERS} from '../src/domain.js';
import {cleanFilters} from '../src/miniapp-filters.js';
import {sourceDefinitions} from '../src/providers.js';
const description='We are looking for an experienced engineer to join our team. You will build reliable services and collaborate with colleagues on production systems. Candidates must have strong communication skills and experience writing and reviewing code.';
const raw={company:'Example',description,location:'Berlin, Germany',url:'https://example.com/careers/job'};
test('C# and .NET titles and skill aliases are recognized without accepting domain names',()=>{
 for(const title of ['.NET Engineer','C# Engineer','CSharp Engineer','ASP.NET Developer'])assert.equal(classify({...raw,title}).role,'software');
 const skills=extractSkills('CSharp, C sharp, C# 12, ASP.NET Core, dotnet and .NET 8');
 assert.ok(skills.includes('C#'));assert.ok(skills.includes('.NET'));assert.ok(skills.includes('ASP.NET'));
 assert.equal(extractSkills('Visit example.net and configure the internet network.').includes('.NET'),false);
 const dotnet=classify({...raw,title:'C# Engineer'});
 assert.ok(matches(dotnet,{...DEFAULT_FILTERS,role:'dotnet'}));
 assert.ok(matches(dotnet,{...DEFAULT_FILTERS,query:'csharp'}));
 assert.ok(matches(classify({...raw,title:'.NET Engineer'}),{...DEFAULT_FILTERS,query:'dotnet'}));
 assert.equal(matches(classify({...raw,title:'Python Developer'}),{...DEFAULT_FILTERS,role:'dotnet'}),false);
 assert.equal(cleanFilters({role:'dotnet'}).role,'dotnet');
});
test('cybersecurity specialist titles and tools are searchable while restrictions stay enforced',()=>{
 for(const title of ['Cybersecurity Engineer','Cyber Security Analyst','Pentester','SOC Engineer','Threat Hunter','AppSec Engineer','Incident Responder'])assert.equal(classify({...raw,title}).role,'security');
 const job=classify({...raw,title:'SOC Analyst',description:description+' Experience with SIEM, Splunk, Wireshark, Burp Suite and OWASP is required.'});
 assert.ok(matches(job,{...DEFAULT_FILTERS,query:'cybersecurity'}));
 assert.ok(job.skills.includes('SIEM'));assert.ok(job.skills.includes('Splunk'));
 const us=classify({...raw,title:'Cybersecurity Engineer',location:'United States only',remote:true});assert.equal(matches(us,{...DEFAULT_FILTERS,country:'DE'}),false);
 assert.equal(classify({...raw,title:'Recruiter',description:description+' C# and cybersecurity are useful.'}),null);
 assert.equal(classify({...raw,title:'Account Manager - Cybersecurity'}),null);
 assert.equal(classify({...raw,title:'Cybersecurity Recruiter'}),null);
 assert.equal(enrichJob({...job,title:'Account Manager - Cybersecurity'}),null);
 const old={...job,role:'software',skills:[]};assert.equal(enrichJob(old).role,'security');assert.ok(enrichJob(old).skills.includes('SIEM'));assert.equal(old.skills.length,0);
});
test('specialty feeds use bounded country searches, include worldwide results and deduplicate',async()=>{
 for(const key of ['Himalayas .NET & C#','Himalayas Cybersecurity']){
  const calls=[];const source=sourceDefinitions().find(s=>s.key===key);
  const jobs=await source.load(async value=>{const url=new URL(value);calls.push(url);return {jobs:[{title:'.NET Developer',companyName:'Example',description,applicationLink:raw.url,locationRestrictions:[]}],limit:20,totalCount:1};});
  assert.equal(source.ttl,86400000);assert.equal(jobs.length,1);assert.equal(calls.length,12);
  assert.ok(calls.some(u=>u.searchParams.get('country')==='IL'));
  assert.ok(calls.every(u=>u.searchParams.get('q')&&!u.searchParams.has('exclude_worldwide')));
 }
});
