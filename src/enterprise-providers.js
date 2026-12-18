import {plain,isTechCandidate} from './domain.js';

export async function publicJSON(url,options={}){
  const r=await fetch(url,{...options,headers:{Accept:'application/json','User-Agent':'TechJobRadar/1.1',...options.headers},signal:AbortSignal.timeout(25000)});
  if(!r.ok){const e=new Error(`Public source HTTP ${r.status}`);e.status=r.status;throw e;}
  return r.json();
}
async function publicHTML(url){
  const r=await fetch(url,{headers:{Accept:'text/html','User-Agent':'TechJobRadar/1.1'},signal:AbortSignal.timeout(25000)});
  if(!r.ok){const e=new Error(`Public source HTTP ${r.status}`);e.status=r.status;throw e;}return r.text();
}
export function appleState(html){
  const script=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1].trim()).find(s=>s.startsWith('window.__staticRouterHydrationData = JSON.parse('));
  if(!script)throw new Error('Apple public state unavailable');
  const encoded=script.slice(script.indexOf('JSON.parse(')+11,script.lastIndexOf(');'));
  return JSON.parse(JSON.parse(encoded));
}
const appleURL=j=>'https://jobs.apple.com/en-us/details/'+encodeURIComponent(j.id||j.jobNumber)+'/'+encodeURIComponent(j.transformedPostingTitle||'');
const locationText=locations=>(locations||[]).map(l=>[l.city||l.name,l.stateProvince,l.countryName].filter(Boolean).join(', ')).join('; ');
export function appleRows(data,company){
  return (data.searchResults||[]).map(j=>({title:j.postingTitle,company:company.company,prestige:company.prestige,location:locationText(j.locations),tags:[j.team?.teamName||''],date:j.postDateInGMT,url:appleURL(j),source:'Apple Careers',detail:{provider:'apple',url:appleURL(j)}})).filter(isTechCandidate);
}
export function appleDetail(j,raw){
  const sections=[['About the role',j.jobSummary],['Description',j.description],['Responsibilities',j.responsibilities],['Minimum Qualifications',j.minimumQualifications],['Preferred Qualifications',j.preferredQualifications]];
  return {...raw,title:j.postingTitle||raw.title,description:sections.filter(([,value])=>value).map(([title,value])=>title+'\n'+plain(value)).join('\n\n'),location:locationText(j.locations)||raw.location,type:j.employmentType,language:j.localeInfo?.languageCode,remote:!!j.homeOffice,tags:j.teamNames||raw.tags,date:j.postDateInGMT||raw.date,detail:undefined};
}
const ORACLE='https://jpmc.fa.oraclecloud.com/hcmRestApi/resources/latest/';
export function oracleRows(data,company){
  const rows=data.items?.[0]?.requisitionList;if(!Array.isArray(rows))throw new Error('Oracle requisition list unavailable');
  return rows.filter(j=>/^\d+$/.test(String(j.Id))).map(j=>({title:j.Title,company:company.company,prestige:company.prestige,location:j.PrimaryLocation,country:j.PrimaryLocationCountry,tags:[j.JobFamily,j.JobFunction].filter(Boolean),date:j.PostedDate,url:`https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/${encodeURIComponent(j.Id)}`,source:'JPMorgan Chase Careers',detail:{provider:'oracle',id:String(j.Id)}})).filter(isTechCandidate);
}
export function oracleDetail(j,raw){
  return {...raw,title:j.Title||raw.title,description:[j.ExternalDescriptionStr,j.ExternalResponsibilitiesStr&&'Responsibilities\n'+j.ExternalResponsibilitiesStr,j.ExternalQualificationsStr&&'Qualifications\n'+j.ExternalQualificationsStr,j.CorporateDescriptionStr,j.OrganizationDescriptionStr].filter(Boolean).join('\n\n'),location:[j.PrimaryLocation,...(j.secondaryLocations||[]).map(l=>l.LocationName||l.PrimaryLocation)].filter(Boolean).join('; '),country:j.PrimaryLocationCountry,type:j.RequisitionType==='Internship'?'Internship':j.JobSchedule,language:j.ContentLocale,workplace:/hybrid/i.test(j.WorkplaceType||'')?'hybrid':/remote/i.test(j.WorkplaceType||'')?'remote':undefined,date:j.ExternalPostedStartDate||raw.date,detail:undefined};
}
const WORKDAYS={
 mastercard:{origin:'https://mastercard.wd1.myworkdayjobs.com',tenant:'mastercard',site:'CorporateCareers',intern:'cfba33fac07f49c9b6d3d53336c6a291'},
 db:{origin:'https://db.wd3.myworkdayjobs.com',tenant:'db',site:'DBWebsite'},
 nvidia:{origin:'https://nvidia.wd5.myworkdayjobs.com',tenant:'nvidia',site:'NVIDIAExternalCareerSite',intern:'0c40f6bd1d8f10adf6dae42e46d44a17',partTime:'5509c0b5959810ac00299430e7947363'},
 adobe:{origin:'https://adobe.wd5.myworkdayjobs.com',tenant:'adobe',site:'external_experienced',intern:'3ba4ecdf4893100b2f8d08d56d8d6c8e',partTime:'262714769a02100a80d2a648968a40bf'},
 salesforce:{origin:'https://salesforce.wd12.myworkdayjobs.com',tenant:'salesforce',site:'External_Career_Site',intern:'3a910852b2c31010f48d2cefdccd0000',partTime:'0e28126347c3100fe3b4019b861f0000'},
};
const workdayKey=company=>company.company==='Deutsche Bank'?'db':company.board||'mastercard';
const workdayBase=key=>{const w=WORKDAYS[key];if(!w)throw new Error('Invalid Workday employer');return w.origin+'/wday/cxs/'+w.tenant+'/'+w.site;};
export function workdayRows(data,company,intern=false){
  if(!Array.isArray(data.jobPostings))throw new Error('Workday postings unavailable');
  const bank=workdayKey(company),w=WORKDAYS[bank];
  return data.jobPostings.filter(j=>String(j.externalPath).startsWith('/job/')).map(j=>({title:j.title,company:company.company,prestige:company.prestige,location:j.locationsText,tags:[],type:intern?'Internship':undefined,url:w.origin+'/'+w.site+j.externalPath,source:company.company+' Careers',detail:{provider:'workday',bank,path:j.externalPath}})).filter(isTechCandidate);
}
export function workdayDetail(data,raw){
  const j=data.jobPostingInfo;if(!j||j.canApply===false||j.posted===false)return null;
  if(j.endDate&&Date.parse(j.endDate)<Date.now())return null;
  return {...raw,title:j.title,description:j.jobDescription,location:[j.location,...(j.additionalLocations||[])].filter(Boolean).join('; ')||raw.location,country:j.jobRequisitionLocation?.country?.alpha2Code,type:raw.type||j.timeType,schedule:j.timeType,date:j.startDate,url:j.externalUrl||raw.url,detail:undefined};
}
function smartEmployment(j){
 const fields=j.customField||[];
 const field=name=>fields.find(f=>f.fieldLabel?.toLowerCase()===name.toLowerCase())?.valueLabel;
 return {type:[j.typeOfEmployment?.id==='intern'?'Internship':j.typeOfEmployment?.label,field('Position type')].filter(Boolean).join(' '),schedule:field('Working hours')||j.typeOfEmployment?.label,language:j.language?.code};
}
export function smartRecruitersRows(data,company){
  if(!Array.isArray(data.content))throw new Error('SmartRecruiters postings unavailable');
  return data.content.map(j=>({title:j.name,company:company.company,prestige:company.prestige,location:[j.location?.city,j.location?.region,j.location?.country].filter(Boolean).join(', '),country:j.location?.country?.toUpperCase(),tags:[j.department?.label,j.function?.label].filter(Boolean),...smartEmployment(j),url:`https://jobs.smartrecruiters.com/${encodeURIComponent(company.board)}/${encodeURIComponent(j.id)}`,source:`SmartRecruiters · ${company.company}`,detail:{provider:'smartrecruiters',board:company.board,id:String(j.id)}})).filter(isTechCandidate);
}
export function smartRecruitersDetail(j,raw){
  if(j.active===false||j.visibility&&j.visibility!=='PUBLIC')return null;
  const sections=Object.values(j.jobAd?.sections||{}).filter(s=>s?.text).map(s=>(s.title||'')+'\n'+s.text);
  return {...raw,title:j.name,description:sections.join('\n\n'),url:j.postingUrl||raw.url,location:[j.location?.city,j.location?.region,j.location?.country].filter(Boolean).join(', '),country:j.location?.country?.toUpperCase(),...smartEmployment(j),remote:!!j.location?.remote,workplace:j.location?.hybrid?'hybrid':undefined,date:j.releasedDate,detail:undefined};
}
export async function loadEnterprise(company,get=publicJSON,html=publicHTML){
  const unique=new Map();const add=rows=>rows.forEach(j=>unique.set(j.url,unique.get(j.url)?.type==='Internship'?{...j,type:'Internship'}:j));
  if(company.provider==='apple'){
    for(const [query,pages]of [['internship',8],['software',6],['machine learning',3],['cybersecurity',2],['hardware',3]])for(let page=1;page<=pages;page++){
      const url=new URL('https://jobs.apple.com/en-us/search');url.searchParams.set('search',query);url.searchParams.set('page',page);
      const data=appleState(await html(url.href)).loaderData?.search;if(!data?.searchResults)throw new Error('Apple search unavailable');add(appleRows(data,company));if(page*20>=data.totalRecords)break;
    }
  }else if(company.provider==='oracle'||company.provider==='oracle-internships'){
    for(const internship of company.provider==='oracle-internships'?[true]:[false])for(let offset=0;offset<(internship?400:1500);offset+=100){
      const finder=`findReqs;siteNumber=CX_1001,${internship?'keyword=internship,':'selectedTitlesFacet=TEC,'}limit=100,offset=${offset},facetsList=JOBS`;
      const url=new URL(ORACLE+'recruitingCEJobRequisitions');url.search=new URLSearchParams({onlyData:'true',expand:'requisitionList',finder}).toString();
      const data=await get(url.href);const rows=oracleRows(data,company);add(rows);if(offset+100>=Number(data.items?.[0]?.TotalJobsCount||0))break;
    }
  }else if(company.provider==='workday'){
    const bank=workdayKey(company),w=WORKDAYS[bank];if(!w)throw new Error('Invalid Workday employer');
    const searches=bank==='mastercard'?[{intern:true,max:100},{max:1600}]:bank==='db'?[{q:'intern',max:100},{q:'software',max:400},{q:'security',max:200},{q:'data',max:200},{q:'engineer',max:300}]:[{partTime:true,max:100},{intern:true,max:180},...(bank==='adobe'?[{max:400}]:[{q:'software',max:400},{q:'security',max:100}])];
    for(const search of searches){let total=Infinity;for(let offset=0;offset<search.max;offset+=20){
      let data;try{data=await get(workdayBase(bank)+'/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({appliedFacets:search.partTime?{timeType:[w.partTime]}:search.intern?{workerSubType:[w.intern]}:{},limit:20,offset,searchText:search.q||''})});}catch(error){if(error.status===429&&unique.size)return [...unique.values()];throw error;}
      if(offset===0)total=Number(data.total)||0;
      add(workdayRows(data,company,!!search.intern));if(!data.jobPostings.length||offset+20>=total)break;
    }}
  }else if(company.provider==='smartrecruiters'){
    for(const q of company.board==='BoschGroup'?['"working student"','software','"part-time"']:[''])for(let offset=0;offset<(company.board==='BoschGroup'?800:2000);offset+=100){const url=new URL(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(company.board)}/postings`);url.search=new URLSearchParams({limit:100,offset,...(company.board==='BoschGroup'?{q,language:'en'}:{})});const data=await get(url.href);add(smartRecruitersRows(data,company));if(offset+100>=data.totalFound)break;}
  }else throw new Error('Unsupported enterprise source');
  return [...unique.values()];
}
export async function hydrateJob(raw,get=publicJSON,html=publicHTML){
  const d=raw.detail;if(!d)return raw;
  try{
    if(d.provider==='apple'){
      const url=new URL(d.url);if(url.origin!=='https://jobs.apple.com'||!url.pathname.startsWith('/en-us/details/'))throw new Error('Invalid Apple detail');
      const state=appleState(await html(url.href));if([404,410].includes(state.errors?.jobDetails?.status))return null;
      const job=state.loaderData?.jobDetails?.jobsData;if(!job)throw new Error('Apple full description unavailable');return appleDetail(job,raw);
    }
    if(d.provider==='oracle'){
      if(/_ORA_DELETED$/.test(d.id))return null;
      if(!/^\d+$/.test(d.id))throw new Error('Invalid Oracle ID');const url=new URL(ORACLE+'recruitingCEJobRequisitionDetails');url.search=new URLSearchParams({onlyData:'true',expand:'all',finder:`ById;Id="${d.id}",siteNumber=CX_1001`});
      const job=(await get(url.href)).items?.[0];return job?oracleDetail(job,raw):null;
    }
    if(d.provider==='workday'){
      const base=workdayBase(d.bank||'mastercard');const url=new URL(base+d.path);if(url.origin!==new URL(base).origin||!url.pathname.startsWith(new URL(base).pathname+'/job/'))throw new Error('Invalid Workday detail');
      return workdayDetail(await get(url.href),raw);
    }
    if(d.provider==='smartrecruiters'){
      if(!['Wise','RedBull','BoschGroup'].includes(d.board)||!/^\d+$/.test(d.id))throw new Error('Invalid SmartRecruiters detail');
      return smartRecruitersDetail(await get(`https://api.smartrecruiters.com/v1/companies/${d.board}/postings/${d.id}`),raw);
    }
    throw new Error('Unknown detail provider');
  }catch(error){if([404,410].includes(error.status))return null;throw error;}
}
export async function hydrateJobs(rows,get=publicJSON,html=publicHTML){
  const out=[];for(let offset=0;offset<rows.length;offset+=4){out.push(...await Promise.all(rows.slice(offset,offset+4).map(async row=>{
    try{return await hydrateJob(row,get,html);}
    catch(error){
      if(!row?.detail||String(error?.message||'').startsWith('Invalid ')||error?.message==='Unknown detail provider')throw error;
      console.warn('JobRadar detail lookup failed; retaining the listing for on-demand retry.',row.detail.provider,error?.status||error?.name||'Error');
      return {...row,description:row.description||''};
    }
  })));}return out.filter(Boolean);
}
