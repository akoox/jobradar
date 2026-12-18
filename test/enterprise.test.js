import test from 'node:test';
import assert from 'node:assert/strict';
import {appleState,appleRows,appleDetail,oracleRows,oracleDetail,workdayDetail,smartRecruitersDetail,hydrateJobs,loadEnterprise} from '../src/enterprise-providers.js';
import {classify,geography,extractSkills,matches,DEFAULT_FILTERS,isTechCandidate} from '../src/domain.js';
import {extractCriteria} from '../src/criteria.js';
const description='We are looking for an engineer to build reliable production systems. You will work with our team to design and test software. Candidates must have strong communication skills and practical programming experience.';
const raw={title:'Software Engineering Intern',company:'Example',location:'Singapore',url:'https://example.com/jobs/1',description};
test('Apple public state is parsed as data and full required/preferred criteria stay separate',()=>{
 const state={loaderData:{search:{searchResults:[{id:'123-1',postingTitle:raw.title,locations:[{city:'Munich',countryName:'Germany'}],transformedPostingTitle:'software-intern',team:{teamName:'Software and Services'}}]}}};
 const html='<script>window.__staticRouterHydrationData = JSON.parse('+JSON.stringify(JSON.stringify(state))+');</script>';
 assert.deepEqual(appleState(html),state);assert.throws(()=>appleState('<script>throw new Error("do not evaluate")</script>'));
 const metadata=appleRows(state.loaderData.search,{company:'Apple',prestige:'top'})[0];
 const detail=appleDetail({postingTitle:raw.title,employmentType:'Intern',jobSummary:description,minimumQualifications:'You must have Python experience.\nYou must be enrolled at university.',preferredQualifications:'Experience with Swift is preferred.',localeInfo:{languageCode:'en_US'},locations:[{city:'Munich',countryName:'Germany'}]},metadata);
 const job=classify(detail);assert.ok(job);assert.equal(job.type,'internship');assert.equal(job.description.includes('You must be enrolled at university.'),true);assert.ok(extractCriteria(job.description).groups.some(g=>g.kind==='preferred'));
});
test('Oracle full details preserve content, country code and original source',()=>{
 const metadata=oracleRows({items:[{requisitionList:[{Id:'123',Title:raw.title,PrimaryLocation:'Singapore',PrimaryLocationCountry:'SG',JobFunction:'Technology'}]}]},{company:'JPMorgan Chase',prestige:'top'})[0];
 const full=oracleDetail({Title:raw.title,ExternalDescriptionStr:description,ExternalQualificationsStr:'You must know Java and Kotlin.',PrimaryLocation:'Singapore',PrimaryLocationCountry:'SG',ContentLocale:'en'},metadata);
 const job=classify(full);assert.ok(job);assert.equal(job.company,'JPMorgan Chase');assert.deepEqual(job.countries,['SG']);assert.match(job.description,/You must know Java and Kotlin/);assert.match(job.url,/\/job\/123$/);
});
test('Workday and SmartRecruiters hydrate full texts and discard closed postings',()=>{
 assert.equal(workdayDetail({jobPostingInfo:{posted:false}},raw),null);
 const w=workdayDetail({jobPostingInfo:{title:raw.title,jobDescription:description,location:'Singapore',jobRequisitionLocation:{country:{alpha2Code:'SG'}},startDate:'2026-10-01'}},raw);assert.equal(w.description,description);assert.equal(w.country,'SG');
 const s=smartRecruitersDetail({active:true,visibility:'PUBLIC',name:'Internship Data Science',language:{code:'en'},location:{city:'Elsbethen',country:'at'},typeOfEmployment:{id:'intern'},jobAd:{sections:{jobDescription:{title:'Job Description',text:description},qualifications:{title:'Qualifications',text:'You must have Python and SQL experience.'}}}},raw);
 assert.equal(classify(s).type,'internship');assert.deepEqual(classify(s).countries,['AT']);assert.match(s.description,/Qualifications/);assert.equal(smartRecruitersDetail({active:false},raw),null);
});
test('detail hydration retains retries and rejects untrusted detail hosts',async()=>{
 await assert.rejects(()=>hydrateJobs([{...raw,detail:{provider:'apple',url:'https://example.com/not-apple'}}]),/Invalid Apple/);
 const missing={...raw,detail:{provider:'oracle',id:'123'}};
 const rows=await hydrateJobs([raw,missing],async()=>{const error=new Error('closed');error.status=404;throw error;});assert.deepEqual(rows,[raw]);
 const fallback=await hydrateJobs([{...missing,description:''}],async()=>{const error=new Error('temporary outage');error.status=503;throw error;});assert.equal(fallback.length,1);assert.equal(fallback[0].description,'');assert.deepEqual(fallback[0].detail,missing.detail);
 const deleted={...raw,detail:{provider:'oracle',id:'123_456_ORA_DELETED'}};assert.deepEqual(await hydrateJobs([deleted]),[]);
 const apple={...raw,detail:{provider:'apple',url:'https://jobs.apple.com/en-us/details/123/test'}};
 const state={loaderData:{root:{}},errors:{jobDetails:{status:404}}};
 const html='<script>window.__staticRouterHydrationData = JSON.parse('+JSON.stringify(JSON.stringify(state))+');</script>';
 assert.deepEqual(await hydrateJobs([apple],undefined,async()=>html),[]);
});
test('summary metadata keeps eligible tech roles visible while details are temporarily unavailable',()=>{
 const partial=classify({title:'Software Engineering Intern',company:'Example',location:'Berlin, Germany',url:'https://example.com/jobs/partial',description:'',type:'Internship',tags:['Software Engineering'],detail:{provider:'workday',bank:'adobe',path:'/job/Berlin/intern'}});
 assert.ok(partial);assert.equal(partial.description,'');assert.equal(partial.type,'internship');assert.deepEqual(partial.countries,['DE']);assert.deepEqual(partial.detail,{provider:'workday',bank:'adobe',path:'/job/Berlin/intern'});
});
test('expanded countries, directions and technology filter keep location restrictions',()=>{
 for(const [location,code]of [['Cupertino, United States','US'],['Toronto, Canada','CA'],['Bengaluru, India','IN'],['Dubai, United Arab Emirates','AE'],['Almaty, Kazakhstan','KZ']])assert.ok(geography(location).countries.includes(code));
 assert.equal(geography('Cambridge, MA, United States').countries.includes('UK'),false);assert.equal(geography('Paris, Texas, USA').countries.includes('FR'),false);
 for(const [title,role]of [['iOS Developer','mobile'],['Firmware Engineer','hardware'],['Quantitative Research Summer Internship','quant'],['IT Systems Engineer','it-support']])assert.equal(classify({...raw,title}).role,role);
 const job=classify({...raw,title:'Kotlin Developer',description:description+' We use Kotlin, Swift, PHP and PostgreSQL.'});assert.ok(matches(job,{...DEFAULT_FILTERS,technology:'Kotlin'}));assert.equal(matches(job,{...DEFAULT_FILTERS,technology:'Rust'}),false);assert.equal(matches(job,{...DEFAULT_FILTERS,country:'US'}),false);
 assert.equal(extractSkills('C++ and React do not automatically imply C and R.').includes('C'),true);assert.equal(extractSkills('C++ and React').includes('C'),false);assert.equal(extractSkills('React').includes('R'),false);
 assert.equal(isTechCandidate({title:'Technology intern - YTP',tags:[]}),true);
 const long=classify({...raw,location:'Germany; '+('Berlin; '.repeat(60))+'United States',remote:true});assert.ok(long.countries.includes('US'));assert.ok(long.location.length<=300);
});
test('Workday retains initial total when later pages report zero total with valid rows',async()=>{
 const offsets=[];const rows=await loadEnterprise({company:'Mastercard',provider:'workday'},async(url,options)=>{
  const b=JSON.parse(options.body);if(b.appliedFacets.workerSubType)return {total:0,jobPostings:[]};offsets.push(b.offset);
  return {total:b.offset===0?60:0,jobPostings:Array.from({length:20},(_,i)=>({title:'Software Engineer',externalPath:'/job/City/job-'+(b.offset+i),locationsText:'Singapore'}))};
 });assert.equal(rows.length,60);assert.deepEqual(offsets,[0,20,40]);
});
test('JPMorgan early careers do not inherit the professional Technology facet',async()=>{
 let finder;await loadEnterprise({company:'JPMorgan Chase',provider:'oracle-internships'},async url=>{finder=new URL(url).searchParams.get('finder');return {items:[{TotalJobsCount:0,requisitionList:[]}]};});
 assert.match(finder,/keyword=internship/);assert.doesNotMatch(finder,/selectedTitlesFacet/);
});
