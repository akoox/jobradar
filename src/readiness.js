import {extractCriteria} from './criteria.js';

export const PREPARATION_LEVELS=['zero','basics','experienced'];
const escape=value=>String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const hasSkill=(text,skill)=>new RegExp(`(?:^|[^a-z0-9])${escape(skill)}(?:$|[^a-z0-9])`,'i').test(text);
const preferred=/\b(preferred|nice[- ]to[- ]have|bonus|desirable|added advantage|a plus|is a plus)\b/i;
const negated=/\b(not required|no .{0,30}(?:required|necessary)|do not require|don't require)\b/i;
const experienceYears=text=>[...text.matchAll(/\b(\d{1,2})(?:\s*(?:[-–]|to)\s*\d{1,2})?\s*\+?\s*years?\s+(?:of\s+)?(?:[\w-]+\s+){0,4}experience\b/gi)].map(m=>Number(m[1])).filter(n=>n<=30);
const copy=(ru,en)=>({ru,en});

// Transparent product heuristics, not an empirically calibrated hiring model.
// Months cover skills/portfolio/interview preparation, never a degree or years in a job.
export function analyzeReadiness(job,{level='basics',hoursPerWeek=10}={}){
  if(!PREPARATION_LEVELS.includes(level))level='basics';
  hoursPerWeek=[5,10,20].includes(Number(hoursPerWeek))?Number(hoursPerWeek):10;
  const criteria=extractCriteria(job.description||'');
  const requiredGroups=criteria.groups.filter(g=>g.kind!=='preferred');
  const required=requiredGroups.flatMap(g=>g.items).filter(x=>!preferred.test(x)&&!negated.test(x)&&!/\b(?:our company|years in business|we have (?:over |more than )?\d+ years)\b/i.test(x));
  const optional=criteria.groups.filter(g=>g.kind==='preferred').flatMap(g=>g.items).concat(requiredGroups.flatMap(g=>g.items).filter(x=>preferred.test(x)));
  const text=required.join(' '),optionalText=optional.join(' ');
  const extra=['Figma','Adobe XD','Sketch','UX design','user research','usability testing'];
  const skills=[...new Set([...(job.skills||[]),...extra.filter(skill=>hasSkill(text+' '+optionalText,skill))])];
  const requiredSkills=skills.filter(skill=>hasSkill(text,skill));
  const optionalSkills=skills.filter(skill=>!requiredSkills.includes(skill)&&hasSkill(optionalText,skill));
  const mentionedSkills=skills.filter(skill=>!requiredSkills.includes(skill)&&!optionalSkills.includes(skill));
  const years=Math.max(0,...experienceYears(text));
  const gates=[];const reasons=[];
  const addReason=(impact,ru,en,evidence='')=>reasons.push({impact,...copy(ru,en),evidence:evidence.slice(0,320)});
  const title=job.title||'';
  const seniority=job.level==='lead'||/\b(staff|principal|lead|director|head of)\b/i.test(title)?'lead':job.level==='senior'||/\b(senior|sr\.)\b/i.test(title)?'senior':job.type==='internship'||job.level==='intern'||/\b(intern|internship|working student)\b/i.test(title)?'intern':job.level==='junior'||/\b(junior|graduate|entry[- ]level)\b/i.test(title)?'junior':job.level==='mid'?'mid':'unknown';
  let score=({intern:27,junior:36,mid:52,senior:66,lead:78,unknown:43})[seniority];
  if(seniority!=='unknown')addReason(0,`Уровень роли: ${seniority}`,`Role level: ${seniority}`,title);
  if(years){const impact=Math.min(15,years*3);score+=impact;const evidence=required.find(s=>experienceYears(s).length)||text;addReason(impact,`В требованиях указан опыт: от ${years} лет`,`Requirements mention at least ${years} years of experience`,evidence);gates.push({kind:'experience',...copy(`Опыт от ${years} лет нельзя заменить несколькими учебными проектами.`,`A ${years}+ year experience requirement is not replaced by a few portfolio projects.`),evidence:evidence.slice(0,320)});}
  const enrollment=/\b(currently (?:pursuing|studying)|ongoing studies|studies in|enrolled|enrolment|enrollment|registered student|must be (?:a )?student|student status)\b/i;
  if(enrollment.test(text)){score+=4;const evidence=required.find(x=>enrollment.test(x))||text;gates.push({kind:'enrollment',...copy('Проверь требование действующего студенческого статуса и нужной программы обучения.','Check active student status and the specified degree program.'),evidence:evidence.slice(0,320)});addReason(4,'Нужен студенческий статус','Student eligibility requirement',evidence);}
  const doctorate=/\b(ph\.?d\.?|doctorate|doctoral)\b/i;
  const doctorateAlternative=/\b(master|bachelor|or equivalent|equivalent (?:research|experience))\b/i;
  const doctorateLine=required.find(x=>doctorate.test(x)&&!doctorateAlternative.test(x));
  if(doctorateLine&&!enrollment.test(text)){score+=13;gates.push({kind:'doctorate',...copy('В обязательных требованиях упомянута докторская степень. Курсы и портфолио её не заменяют.','A doctorate appears in the required qualifications. Courses and portfolio work do not replace it.'),evidence:doctorateLine.slice(0,320)});addReason(13,'Докторская квалификация в требованиях','Doctoral qualification in requirements',doctorateLine);}
  else if(doctorate.test(optionalText)){score+=2;addReason(2,'PhD указан как предпочтение, а не обязательное условие','PhD is preferred, not mandatory',optional.find(x=>doctorate.test(x))||'');}
  const degreeLine=required.find(x=>/\b(bachelor|master|degree in)\b/i.test(x)&&!enrollment.test(x)&&!negated.test(x));
  if(degreeLine&&!enrollment.test(text))gates.push({kind:'degree',...copy(/equivalent/i.test(degreeLine)?'Указаны степень или эквивалентный опыт — проверь допустимую альтернативу.':'Проверь обязательное образование: короткий учебный план не заменяет диплом.',/equivalent/i.test(degreeLine)?'A degree or equivalent experience is mentioned; check the accepted alternative.':'Check the education requirement: this short study plan does not replace a degree.'),evidence:degreeLine.slice(0,320)});
  const skillImpact=Math.min(10,Math.max(0,requiredSkills.length-1));score+=skillImpact;
  if(requiredSkills.length)addReason(skillImpact,`Технологии из требований: ${requiredSkills.slice(0,8).join(', ')}`,`Technologies in qualifications: ${requiredSkills.slice(0,8).join(', ')}`);
  const specialist=/\b(distributed systems|system design|deep learning|linear algebra|probability|penetration testing|reverse engineering|kernel|rtl|formal verification)\b/i;
  if(specialist.test(text)){score+=6;addReason(6,'Есть специализированные технические требования','Specialist technical depth is mentioned',required.find(x=>specialist.test(x))||text);}
  const employer=job.prestige==='top'?6:job.prestige==='established'?3:0;score+=employer;
  if(employer)addReason(employer,'Крупный работодатель: небольшая поправка по ручной категории компании','Large employer: a small adjustment from its manually curated tier');
  const confidence=criteria.mode==='sections'&&required.length>=2?'medium':'low';
  const insufficient=required.length===0&&seniority==='unknown';
  score=insufficient?null:Math.min(98,Math.max(5,Math.round(score)));
  const band=score===null?'unknown':score<40?'entry':score<60?'intermediate':score<80?'advanced':'expert';
  const ranges={entry:{zero:[3,6],basics:[2,4],experienced:[1,2]},intermediate:{zero:[6,10],basics:[3,6],experienced:[1,3]},advanced:{zero:[9,18],basics:[5,10],experienced:[2,5]},expert:{zero:[12,24],basics:[8,16],experienced:[3,6]}};
  const months=ranges[band]?.[level]?.map(n=>Math.max(1,Math.round(n*10/hoursPerWeek)))||null;
  const totalWeeks=months?Math.max(4,Math.round(months[0]*4.3)):null;
  const stack=(requiredSkills.length?requiredSkills:skills).slice(0,5);
  const stackText=stack.join(', ')||({security:'сети, Linux и основы безопасности',data:'SQL и анализ данных','ml-ai':'Python, математика и ML',hardware:'электроника и системное программирование',mobile:'язык и платформа мобильной разработки'}[job.role]||'основной стек вакансии');
  const designTools=requiredSkills.filter(s=>['Figma','Adobe XD','Sketch'].includes(s));
  const toolChoice=job.role==='product-design'&&designTools.length>1&&/\b(such as|or similar|or equivalent)\b/i.test(text);
  const projects={
   'ml-ai':copy('1–2 воспроизводимых ML-проекта: данные, baseline, метрики, проверка утечек и небольшой API.','1–2 reproducible ML projects: data, baseline, metrics, leakage checks and a small API.'),
   data:copy('1–2 проекта с SQL, очисткой данных, проверками качества и понятным отчётом или pipeline.','1–2 projects with SQL, data cleaning, quality checks and a clear report or pipeline.'),
   security:copy('Учебная лаборатория на собственных системах: логи, моделирование угроз, защитные настройки и отчёт.','A lab on systems you own: logs, threat modelling, defensive configuration and a report.'),
   hardware:copy('Один законченный embedded/RTL-проект с симуляцией или стендом, тестами и техническим описанием.','One complete embedded/RTL project with simulation or hardware, tests and technical documentation.'),
   quant:copy('Воспроизводимый исследовательский проект: статистика, разделение выборок, ограничения и оценка результатов.','A reproducible research project: statistics, data splits, limitations and evaluation.'),
   'product-design':copy('1–2 законченных кейса: задача пользователя, исследование, прототип, проверка решения и описание вклада. Для product management добавь приоритеты и метрики.','1–2 complete case studies: user problem, research, prototype, validation and your contribution. For product management, add prioritization and success metrics.'),
  };
  const steps=[
   {...copy(toolChoice?`Выбери один подходящий инструмент (${designTools.join(' / ')}) и закрепи UX-принципы и прототипирование на практике.`:level==='experienced'?`Проверь пробелы в стеке: ${stackText}.`:`Освой и закрепи практикой: ${stackText}.`,toolChoice?`Choose one suitable tool (${designTools.join(' / ')}) and practise UX principles and prototyping.`:level==='experienced'?`Audit gaps in the role’s stack: ${stack.join(', ')||'the main technologies'}.`:`Learn and practise: ${stack.join(', ')||'the main technologies in the listing'}.`),weeks:totalWeeks?[Math.max(1,Math.round(totalWeeks*.35)),Math.max(2,Math.round(totalWeeks*.5))]:null},
   {...(projects[job.role]||copy('Сделай 1–2 законченных проекта: рабочее приложение/API, тесты, Git, запуск и README с решениями и ограничениями.','Build 1–2 complete projects: working app/API, tests, Git, reproducible setup and a README explaining decisions and limitations.')),weeks:totalWeeks?[Math.max(2,Math.round(totalWeeks*.4)),Math.max(3,Math.round(totalWeeks*.55))]:null},
   {...copy('Подготовь резюме под требования, покажи результаты проектов и потренируй техническое интервью; для senior — архитектуру и разбор реального опыта.','Tailor the CV, show project outcomes and practise technical interviews; for senior roles, prepare architecture and real experience examples.'),weeks:totalWeeks?[Math.max(1,Math.round(totalWeeks*.2)),Math.max(2,Math.round(totalWeeks*.3))]:null},
  ];
  return {version:1,score,band,confidence,reasons,requiredSkills,optionalSkills,mentionedSkills,gates,years,seniority,level,hoursPerWeek,months,steps,sourceMode:criteria.mode};
}
