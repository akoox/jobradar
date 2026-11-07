import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,geography,matches,DEFAULT_FILTERS} from '../src/domain.js';
import {himalayasRows,jobicyRows,remoteokRows,sourceDefinitions} from '../src/providers.js';
import {cleanFilters} from '../src/miniapp-filters.js';
const description='We are looking for a software engineer who has experience with Python and machine learning. You will work closely with our research team to build reliable models. Candidates must have a degree in computer science and strong communication skills. Experience with cloud infrastructure and SQL is required.';
test('Israel and expanded countries remain distinct and colliding cities do not leak into Israel',()=>{
  const raw={title:'ML Engineer',company:'Example',description,url:'https://example.com/job'};
  const israel=classify({...raw,location:'Tel Aviv, Israel'});assert.ok(israel);assert.deepEqual(israel.countries,['IL']);assert.equal(geography('Tel Aviv').europe,false);
  assert.ok(matches(israel,{...DEFAULT_FILTERS,country:'IL'}));assert.equal(matches(israel,{...DEFAULT_FILTERS,country:'DE'}),false);assert.equal(cleanFilters({country:'IL'}).country,'IL');
  assert.deepEqual(classify({...raw,location:'United States only',remote:true}).countries,['US']);
  assert.equal(geography('Haifa, United States').countries.includes('IL'),false);
});
test('Himalayas preserves country restrictions, full descriptions, expiry and worldwide semantics',()=>{
  const rows=himalayasRows({jobs:[{title:'ML Engineer',companyName:'Example',description,locationRestrictions:[{alpha2:'IL',name:'Israel'}],employmentType:'Full Time',pubDate:Date.now(),expiryDate:Date.now()+86400000,applicationLink:'https://himalayas.app/jobs/1',minSalary:100000,maxSalary:150000,currency:'USD',salaryPeriod:'annual'},{title:'ML Engineer',companyName:'Example',description,locationRestrictions:[],applicationLink:'https://himalayas.app/jobs/2'},{title:'Expired',expiryDate:Date.now()-1000}]});
  assert.equal(rows.length,2);assert.equal(rows[0].description,description);assert.equal(classify(rows[0]).countries[0],'IL');assert.equal(classify(rows[1]).worldwide,true);assert.match(rows[0].salary,/100000/);
});
test('Jobicy and Remote OK discard metadata and retain full text and original attribution',()=>{
  const jobicy=jobicyRows({jobs:[{jobTitle:'Software Engineer',companyName:'Example',jobDescription:description,jobGeo:'Europe',jobType:['full-time'],url:'https://jobicy.com/jobs/1'}]});assert.equal(classify(jobicy[0]).source,'Jobicy');
  const remote=remoteokRows([{legal:'Metadata'},{id:1,position:'ML Engineer',company:'Example',description,location:'Worldwide',url:'https://remoteok.com/jobs/1'}]);assert.equal(remote.length,1);assert.equal(classify(remote[0]).description,description);
  const sources=sourceDefinitions();assert.ok(sources.length>=35);assert.equal(sources.find(s=>s.key==='Himalayas Israel').ttl,86400000);assert.ok(sources.find(s=>s.key==='apple · Apple'));
});
