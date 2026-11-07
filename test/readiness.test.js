import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeReadiness} from '../src/readiness.js';
import {classify,matches,DEFAULT_FILTERS,employmentSchedule} from '../src/domain.js';
import {smartRecruitersDetail,workdayDetail} from '../src/enterprise-providers.js';

const job={title:'Python Intern',company:'Example',type:'internship',level:'intern',role:'software',prestige:'unrated',skills:['Python','SQL','Docker'],description:'Requirements\nKnowledge of Python and SQL.\nYou must be enrolled in a university computer science programme.\nPreferred Qualifications\nA PhD would be a plus.\nDocker is preferred.\nResponsibilities\nBuild services.'};
test('readiness keeps preferred PhD optional and reports enrolment separately from a study plan',()=>{
 const a=analyzeReadiness(job);assert.ok(a.score>=1&&a.score<=100);assert.ok(a.gates.some(g=>g.kind==='enrollment'));assert.equal(a.gates.some(g=>g.kind==='doctorate'),false);assert.equal(a.years,0);assert.deepEqual(a.requiredSkills,['Python','SQL']);assert.deepEqual(a.optionalSkills,['Docker']);assert.ok(a.reasons.some(r=>r.en.includes('PhD is preferred')));
 const mandatory=analyzeReadiness({...job,description:'Requirements\nA PhD in computer science is required.\nFive publications and Python knowledge.\nResponsibilities\nBuild models.'});assert.ok(mandatory.gates.some(g=>g.kind==='doctorate'));assert.ok(mandatory.score>a.score);
});
test('preparation changes with starting level and weekly hours, never converts required experience into months',()=>{
 const senior={...job,title:'Senior Python Engineer',type:'full-time',level:'senior',description:'Requirements\n5+ years of professional software development experience.\nExpert knowledge of Python and SQL.\nResponsibilities\nOur company has 30 years of industry experience.'};
 const zero=analyzeReadiness(senior,{level:'zero'}),experienced=analyzeReadiness(senior,{level:'experienced'}),halfTime=analyzeReadiness(senior,{level:'experienced',hoursPerWeek:5});
 assert.equal(zero.years,5);assert.ok(zero.gates.some(g=>g.kind==='experience'));assert.ok(zero.months[0]>experienced.months[0]);assert.equal(halfTime.months[0],experienced.months[0]*2);assert.equal(zero.score,experienced.score);assert.equal(zero.hoursPerWeek,10);
});
test('unknown evidence does not generate a false numerical score or a preparation deadline',()=>{
 const a=analyzeReadiness({title:'Technology role',level:'unknown',skills:[],description:'About us\nWe are a company with good benefits.'});assert.equal(a.score,null);assert.equal(a.months,null);assert.equal(a.confidence,'low');
});
test('company history cannot become a candidate experience gate in an unstructured listing',()=>{
 const a=analyzeReadiness({title:'Technology role',level:'unknown',skills:[],description:'Our company has 20 years of experience in software engineering. We offer a supportive culture.'});assert.equal(a.years,0);assert.equal(a.gates.some(g=>g.kind==='experience'),false);assert.equal(a.score,null);
});
test('design roles use actual required design tools and detect ongoing studies without treating company benefits as qualifications',()=>{
 const a=analyzeReadiness({title:'Working Student UI/UX Design',type:'internship',level:'intern',role:'product-design',skills:['JavaScript'],description:'Qualifications\nOngoing studies in UX Design or Computer Science.\nExperience with tools such as Figma, Adobe XD or Sketch.\nNice to have\nBasic knowledge of JavaScript.\nAdditional Information\nOur company has 20 years of experience. We offer benefits.'});
 assert.ok(a.gates.some(g=>g.kind==='enrollment'));assert.equal(a.years,0);assert.ok(a.requiredSkills.includes('Figma'));assert.equal(a.requiredSkills.includes('JavaScript'),false);assert.match(a.steps[1].en,/case studies/);assert.equal(a.optionalSkills.includes('JavaScript'),true);
 assert.match(a.steps[0].en,/Choose one suitable tool/);
});
test('internship and part-time remain independent; working student alone does not imply part-time',()=>{
 const raw={title:'Software Development Intern',company:'Example',location:'Berlin, Germany',url:'https://example.com/part-time',description:'Requirements\nYou must know Python and SQL and be enrolled in a computer science programme. This is an internship building tested software and collaborating with our engineering team.'};
 const part=classify({...raw,schedule:'Part time'});assert.ok(part);assert.equal(part.type,'internship');assert.equal(part.partTime,true);assert.ok(matches(part,{...DEFAULT_FILTERS,type:'part-time'}));assert.ok(matches(part,{...DEFAULT_FILTERS,type:'internship'}));
 const full=classify({...raw,title:'Working Student Data Engineering',type:'Full-time',schedule:'Full-time'});assert.ok(full);assert.equal(full.partTime,false);assert.equal(full.type,'full-time');assert.equal(full.level,'intern');assert.equal(full.role,'data');
 assert.equal(employmentSchedule({title:'Software Engineer',description:'Our benefits include support for part-time employees.'}).partTime,false);
 assert.equal(classify({...raw,title:'Part-Time Software Engineer',type:undefined}).type,'part-time');
});
test('Workday and Bosch preserve structured part-time schedules independently of internship metadata',()=>{
 const raw={title:'Software Intern',company:'Example'};
 const w=workdayDetail({jobPostingInfo:{title:raw.title,timeType:'Part time',jobDescription:job.description}}, {...raw,type:'Internship'});assert.equal(w.type,'Internship');assert.equal(w.schedule,'Part time');
 const s=smartRecruitersDetail({active:true,visibility:'PUBLIC',name:raw.title,language:{code:'en'},typeOfEmployment:{id:'intern',label:'Intern'},customField:[{fieldLabel:'Working hours',valueLabel:'Full-time and/or part-time'}],jobAd:{sections:{qualifications:{title:'Qualifications',text:job.description}}}},raw);assert.equal(s.type,'Internship');assert.equal(s.schedule,'Full-time and/or part-time');assert.equal(employmentSchedule(s).partTime,true);
});
