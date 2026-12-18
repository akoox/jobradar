import { createHash } from 'node:crypto';
import { franc } from 'franc-min';
import he from 'he';

export function plain(value = '') {
  return he.decode(he.decode(String(value)))
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(?:p|div|li|h[1-6])>|<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '').replace(/[\t ]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
export const escapeHTML = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function safeURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export const COUNTRY_ALIASES = {
  UK: ['united kingdom','uk','great britain','england','scotland','wales','london','cambridge','oxford','manchester','edinburgh','bristol','belfast'],
  DE: ['germany','deutschland','berlin','munich','münchen','hamburg','frankfurt','cologne','stuttgart'],
  FR: ['france','paris','lyon','toulouse'], NL: ['netherlands','amsterdam','rotterdam','utrecht','eindhoven'],
  IE: ['ireland','dublin','cork'], ES: ['spain','madrid','barcelona','valencia'],
  PT: ['portugal','lisbon','porto'], CH: ['switzerland','zurich','zürich','geneva','lausanne'],
  IT: ['italy','milan','rome','turin'], PL: ['poland','warsaw','krakow','wroclaw','gdańsk'],
  SE: ['sweden','stockholm','gothenburg'], DK: ['denmark','copenhagen'], NO: ['norway','oslo'],
  FI: ['finland','helsinki'], BE: ['belgium','brussels','antwerp'], AT: ['austria','vienna'],
  CZ: ['czech republic','czechia','prague'], EE: ['estonia','tallinn'], LV: ['latvia','riga'],
  LT: ['lithuania','vilnius'], RO: ['romania','bucharest'], HU: ['hungary','budapest'],
  GR: ['greece','athens'], UA: ['ukraine','kyiv'], BG: ['bulgaria','sofia'],
  HR: ['croatia','zagreb'], RS: ['serbia','belgrade'], SI: ['slovenia','ljubljana'],
  SK: ['slovakia','bratislava'], LU: ['luxembourg'], MT: ['malta'], CY: ['cyprus'],
  IS: ['iceland','reykjavik'], AL: ['albania','tirana'], BA: ['bosnia','sarajevo'],
  ME: ['montenegro'], MK: ['north macedonia'], MD: ['moldova'], TR: ['turkey','türkiye','istanbul'],
  IL: ['israel','tel aviv','tel-aviv','haifa','jerusalem','herzliya','herzliyya','raanana','ra’anana','petah tikva','beer sheva','beersheba','yokneam','rehovot','ramat gan'],
  US: ['united states','united states of america','usa','u.s.','new york','san francisco','cupertino','seattle','austin','boston','chicago','san diego','palo alto','mountain view','sunnyvale'],
  CA: ['canada','toronto','vancouver','montreal','montréal','ottawa','waterloo'],
  AU: ['australia','sydney','melbourne','brisbane','canberra','perth'], NZ: ['new zealand','auckland','wellington'],
  SG: ['singapore'], IN: ['india','bengaluru','bangalore','hyderabad','pune','mumbai','gurugram','gurgaon','chennai','noida','delhi'],
  JP: ['japan','tokyo','yokohama','osaka'], KR: ['south korea','republic of korea','seoul'],
  AE: ['united arab emirates','uae','dubai','abu dhabi'], SA: ['saudi arabia','riyadh','jeddah'],
  HK: ['hong kong'], TW: ['taiwan','taipei','hsinchu'], CN: ['china','beijing','shanghai','shenzhen'],
  MY: ['malaysia','kuala lumpur','penang'], ID: ['indonesia','jakarta'], PH: ['philippines','manila'],
  VN: ['vietnam','viet nam','hanoi','ho chi minh'], TH: ['thailand','bangkok'],
  BR: ['brazil','brasil','são paulo','sao paulo'], MX: ['mexico','mexico city','guadalajara'],
  AR: ['argentina','buenos aires'], CL: ['chile','santiago'], CO: ['colombia','bogotá','bogota'],
  ZA: ['south africa','cape town','johannesburg'], EG: ['egypt','cairo'],
  GE: ['georgia','tbilisi'], AM: ['armenia','yerevan'], KZ: ['kazakhstan','almaty','astana'],
};
const COUNTRIES=COUNTRY_ALIASES;
const EUROPEAN_COUNTRIES=new Set(['UK','DE','FR','NL','IE','ES','PT','CH','IT','PL','SE','DK','NO','FI','BE','AT','CZ','EE','LV','LT','RO','HU','GR','UA','BG','HR','RS','SI','SK','LU','MT','CY','IS','AL','BA','ME','MK','MD','TR']);
function phrase(text, words) {
  return words.some(w => new RegExp(`(?:^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^\\p{L}])`, 'iu').test(text));
}
export function geography(location, remote = false, countryCode = '') {
  countryCode=({GB:'UK',GBR:'UK',USA:'US',CAN:'CA',AUS:'AU',IND:'IN',SGP:'SG',ISR:'IL',DEU:'DE',FRA:'FR',IRL:'IE',POL:'PL',NLD:'NL',JPN:'JP',CHN:'CN',TWN:'TW'})[countryCode]||countryCode;
  // City names can collide (Cambridge, MA; London, Ontario; Paris, Texas).
  const nonEuropean = /\b(united states|usa|u\.s\.|canada|ontario|australia|india|massachusetts|texas|boston|new zealand|singapore|japan|china)\b|,\s*(?:MA|TX|CA)\b/i;
  const countries = Object.entries(COUNTRIES).filter(([code, words]) => {
    if (code === countryCode || (code === 'UK' && countryCode === 'GB')) return true;
    return location.split(/[;|]/).some(part => {
      const aliases = {UK:['united kingdom','uk','great britain','england','scotland','wales'],DE:['germany','deutschland'],CZ:['czech republic','czechia'],TR:['turkey','türkiye']};
      const explicitCountry=phrase(part,aliases[code] || [words[0]]);
      const usState=/,\s*(?:MA|TX|CA|NY|WA|IL|GA|FL|NC)\b/.test(part);
      if(code==='US'&&usState)return true;
      if(code==='CA'&&usState)return /\bcanada\b/i.test(part);
      if(code==='GE'&&(/\b(?:united states|usa)\b/i.test(part)||usState))return /\btbilisi\b/i.test(part);
      return phrase(part,words) && (!nonEuropean.test(part) || explicitCountry || !EUROPEAN_COUNTRIES.has(code)&&code!=='IL');
    });
  }).map(([code]) => code);
  const regional = phrase(location, ['europe','european union','eu','eea','emea']);
  const worldwide = phrase(location, ['worldwide','anywhere in the world','global','globally','work from anywhere']) || /^(?:remote[\s,:-]*)?anywhere\s*$/i.test(location);
  const europe=countries.some(code=>EUROPEAN_COUNTRIES.has(code)) || regional || (remote && worldwide);
  return { countries, europe, inScope:countries.length>0||regional||(remote&&worldwide), worldwide:remote && worldwide };
}
const ROLE_RULES = [
  ['quant', /\b(quant(?:itative)? (?:developer|research(?:er)?|analyst|engineer)|strats?|algorithmic trading|trading systems?)\b/i],
  ['ml-ai', /\b(machine learning|ml|ai|artificial intelligence|deep learning|llm|nlp|computer vision|applied scientist|research (scientist|engineer)|mlops|generative)\b/i],
  ['data', /\b(data (scientist|engineer(?:ing)?|analyst|science|analytics)|analytics engineer|business intelligence|bi developer)\b/i],
  ['security', /\b(security|cyber(?:[- ]?security)?|soc (?:analyst|engineer)|penetration|pentest(?:er|ing)?|infosec|appsec|threat (?:hunter|intelligence)|incident (?:responder|response)|red team|blue team|iam (?:engineer|analyst)|grc (?:analyst|engineer))\b/i],
  ['devops', /\b(devops|sre|site reliability|platform engineer|cloud engineer|infrastructure engineer|systems? administrator)\b/i],
  ['qa', /\b(qa|quality assurance|test engineer|sdet|software tester)\b/i],
  ['mobile', /\b(ios|android|mobile (?:engineer|developer)|flutter|react native|swift developer)\b/i],
  ['hardware', /\b(hardware|embedded|firmware|silicon|asic|fpga|rtl|chip design|design verification|soc verification|vlsi|electrical engineer)\b/i],
  ['it-support', /\b(it (?:support|systems|engineer|analyst|specialist)|technology (?:support|analyst|intern|apprentice)|service desk|help.?desk|network (?:engineer|administrator)|systems? (?:administrator|engineer)|database administrator|dba|production support)\b/i],
  ['software', /\b(software|developer|backend|back.end|frontend|front.end|full.stack|mobile|android|ios|embedded|firmware|engineering manager|solutions? (engineer|architect)|systems? engineer|technical support|it support|help.?desk|network engineer|database administrator|dotnet|csharp)\b|(?:^|[^a-z0-9])(?:c#|\.net|asp\.net)(?![a-z])|\bc sharp\b/i],
  ['product-design', /\b(product (manager|designer)|ux|ui|technical (program|project) manager|it project|scrum master)\b/i],
];
function inferRole(title,tags=''){
  let role=ROLE_RULES.find(([,regex])=>regex.test(title))?.[0];
  if(!role&&/\b(intern|internship|graduate|apprentice|engineer|analyst|program|programme)\b/i.test(title))role=ROLE_RULES.find(([,regex])=>regex.test(tags))?.[0]||(/\b(technology|information technology)\b/i.test(tags)?'it-support':undefined);
  return role;
}
export function isTechCandidate(job){return !nonTechnicalTitle(job.title||'')&&!!inferRole(job.title||'',(job.tags||[]).join(' '));}
const CSHARP=/(?:^|[^a-z0-9])c#(?![a-z])|\bc\s*sharp\b/i;
const DOTNET=/(?:^|[^a-z0-9])\.net(?![a-z])|\b(?:dotnet|asp\.?net|net (?:core|framework))\b/i;
function nonTechnicalTitle(title){
  return /\b(account (?:manager|executive)|business development|recruit(?:er|ing|ment)|marketing|sales (?:representative|manager|director|executive)|security guard)\b/i.test(title)&&!/\b(engineer|architect|developer|technical)\b/i.test(title);
}
export const SKILLS=['C#','.NET','ASP.NET','Python','SQL','PyTorch','TensorFlow','JAX','Scikit-learn','Pandas','NumPy','CUDA','C++','C','Java','Kotlin','Scala','JavaScript','TypeScript','React','Next.js','Vue','Angular','Node.js','Go','Rust','Swift','Objective-C','Dart','Flutter','PHP','Laravel','Ruby','Rails','R','MATLAB','Julia','Perl','Bash','PowerShell','HTML','CSS','Spring','Django','FastAPI','Docker','Kubernetes','AWS','Azure','GCP','Spark','Kafka','Linux','Git','LLM','NLP','SIEM','Splunk','Microsoft Sentinel','Wireshark','Burp Suite','Metasploit','Nmap','OWASP','CISSP','OSCP','CEH','EDR','IAM','Terraform','PostgreSQL','MySQL','MongoDB','Redis','Elasticsearch','Snowflake','Databricks','SAP','Salesforce','Verilog','SystemVerilog','VHDL'];
const SKILL_RULES=SKILLS.map(skill=>[skill,skill==='C#'?CSHARP:skill==='.NET'?DOTNET:skill==='Go'?/\bGolang\b|\bGo\b/:skill==='C'?/(?:^|[^a-zA-Z0-9])C(?![a-zA-Z0-9#+-])/:skill==='R'?/(?:^|[^a-zA-Z0-9])R(?![a-zA-Z0-9])/:new RegExp(`(?:^|[^a-z0-9])${skill.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?:$|[^a-z0-9])`,'i')]);
export function extractSkills(text='') {return SKILL_RULES.filter(([,regex])=>regex.test(text)).map(([name])=>name);}
export function enrichJob(job) {
  if(nonTechnicalTitle(job.title))return null;
  return {...job,skills:extractSkills(`${job.title}\n${job.description}`),role:ROLE_RULES.find(([,regex])=>regex.test(job.title))?.[0]||job.role};
}
export function employmentSchedule(raw,title=raw.title||'',description=plain(raw.description||'')){
  const value=plain([raw.schedule,raw.type].filter(Boolean).join(' '));
  const explicit=/\bpart[\s_-]?time\b/i.test(value)||/\bpart[\s-]?time\b/i.test(title);
  const declared=/\b(?:this (?:is a |position is |role is )|employment type\s*:\s*|working (?:hours|time)\s*:\s*)part[\s-]?time\b/i.test(description);
  return {partTime:explicit||declared,label:plain(raw.schedule||raw.type||'').slice(0,160)||null};
}
export function classify(raw) {
  const title = plain(raw.title).slice(0, 240);
  if(nonTechnicalTitle(title))return null;
  const company = plain(raw.company).slice(0, 160);
  const description = plain(raw.description);
  const tags = (Array.isArray(raw.tags) ? raw.tags : []).map(plain).join(' ');
  const url = safeURL(raw.url);
  const summaryOnly=description.length<60&&!!raw.detail;
  if (!title || !company || !url || (description.length<60&&!summaryOnly)) return null;
  // Detect the description itself: an English title alone cannot admit a German posting.
  if (raw.language && !/^en(?:[-_]|$)/i.test(raw.language)) return null;
  if (!summaryOnly&&franc(description.slice(0, 6000), { minLength: 60 }) !== 'eng') return null;
  const role=inferRole(title,tags);
  if (!role) return null;
  const fullLocation=plain(raw.location||'Not specified');
  const location = fullLocation.slice(0, 300);
  const workplace = raw.workplace === 'hybrid' || /\bhybrid\b/i.test(location) ? 'hybrid' : raw.remote || raw.workplace === 'remote' || /\bremote\b/i.test(location) ? 'remote' : raw.workplace === 'on-site' ? 'onsite' : 'unknown';
  const geo = geography(fullLocation, workplace === 'remote', raw.country);
  if (!geo.inScope) return null;
  const schedule=employmentSchedule(raw,title,description);
  const type = /\b(internship|intern|summer student|industrial placement)\b/i.test(`${title} ${raw.type || ''}`) ? 'internship' : /apprentice/i.test(`${title} ${raw.type || ''}`) ? 'apprenticeship' : schedule.partTime ? 'part-time' : /contract|freelance/i.test(raw.type || '') ? 'contract' : /full.?time|permanent/i.test(raw.type || '') ? 'full-time' : 'unknown';
  const level = type === 'internship' || type === 'apprenticeship' || /\bworking student\b/i.test(title) ? 'intern' : /\b(staff|principal|lead|head|director|vp|chief|manager)\b/i.test(title) ? 'lead' : /\bsenior|\bsr\b/i.test(title) ? 'senior' : /\b(junior|jr|entry|graduate|new grad|early career)\b/i.test(title) ? 'junior' : /\b(mid|intermediate)\b/i.test(title) ? 'mid' : 'unknown';
  const yearMatches = [...description.matchAll(/\b(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*\+?\s*years?\s+(?:of\s+)?(?:\w+\s+){0,3}experience/gi)].map(m => Number(m[1]));
  const years = yearMatches.length ? Math.max(...yearMatches) : null;
  const phd = /\b(ph\.?d\.?|doctorate|doctoral)\b/i.test(description);
  let difficulty = 'unknown'; const reasons = [];
  if (level !== 'unknown') { difficulty = ['intern','junior'].includes(level) ? 'entry' : level === 'mid' ? 'intermediate' : 'advanced'; reasons.push(`${level} title/type`); }
  if (years !== null) { difficulty = years >= 5 ? 'advanced' : years >= 2 ? (difficulty === 'advanced' ? difficulty : 'intermediate') : difficulty === 'unknown' ? 'entry' : difficulty; reasons.push(`${years}+ years mentioned`); }
  if (phd) { difficulty = 'advanced'; reasons.push('doctoral qualification mentioned (may be preferred)'); }
  const skills = extractSkills(`${title}\n${description}`);
  const lines = description.split(/\n|(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  const reqLines = lines.filter(s => /\b(experience|proficient|proficiency|knowledge|degree|bachelor|master|phd|ph\.d|enrolled|qualification|familiar|must have|you have|you bring|ability to|foundations|fluent|technical writing|comfortable with|skills)\b/i.test(s));
  const requirements = reqLines.slice(0, 6).map(s => s.slice(0, 240));
  const prestige = ['top','established','emerging'].includes(raw.prestige) ? raw.prestige : 'unrated';
  const date = raw.date && Number.isFinite(Date.parse(raw.date)) ? new Date(raw.date).toISOString() : null;
  const id = createHash('sha256').update(url).digest('hex').slice(0, 20);
  return { id, title, company, description, ...(raw.detail?{detail:raw.detail}:{}), location, workplace, countries: geo.countries, worldwide: geo.worldwide,
    role, type, level, partTime:schedule.partTime, schedule:schedule.label, difficulty, difficultyReason: reasons.join('; ') || 'Insufficient experience information',
    prestige, skills, requirements, salary: plain(raw.salary || 'Not disclosed').slice(0, 300), date,
    dateKind: raw.dateKind || 'Published', url, source: plain(raw.source || 'Company careers').slice(0, 160) };
}
export const DEFAULT_FILTERS = Object.freeze({ role:'all', technology:'all', type:'all', level:'all', workplace:'all', prestige:'all', difficulty:'all', country:'all', excludeCountries:'', query:'', sort:'internships', days:0 });
export const FILTER_OPTIONS = {
  role:['all','ml-ai','data','software','dotnet','mobile','hardware','quant','it-support','devops','security','qa','product-design'],
  technology:['all',...SKILLS],
  type:['all','internship','apprenticeship','full-time','part-time','contract','unknown'],
  level:['all','intern','junior','mid','senior','lead','unknown'],
  workplace:['all','remote','hybrid','onsite','unknown'],
  prestige:['all','top','established','emerging','unrated'],
  difficulty:['all','entry','intermediate','advanced','unknown'],
  sort:['internships','newest','prestige','easiest'], days:[0,7,30,90],
};
export function matches(job, f, now = Date.now()) {
  if(f.technology&&f.technology!=='all'&&!job.skills.includes(f.technology))return false;
  if(f.role==='dotnet'&&!job.skills.some(s=>['C#','.NET','ASP.NET'].includes(s)))return false;
  for (const key of ['role','type','level','workplace','prestige','difficulty']) if (f[key] !== 'all' && !(key==='role'&&f.role==='dotnet') && !(key==='type'&&f.type==='part-time'&&job.partTime) && job[key] !== f[key]) return false;
  if (f.country !== 'all' && !job.countries.includes(f.country.toUpperCase()) && !job.worldwide) return false;
  if (f.excludeCountries && job.countries.some(code=>f.excludeCountries.split(',').includes(code))) return false;
  if (f.days && (!job.date || Date.parse(job.date) < now - f.days * 86400000)) return false;
  if(!f.query.trim())return true;
  const haystack = `${job.title} ${job.company} ${job.description} ${job.skills.join(' ')}`.toLowerCase();
  return f.query.toLowerCase().split(/\s+/).filter(Boolean).every(q => ['c#','csharp'].includes(q)?job.skills.includes('C#'):['.net','dotnet'].includes(q)?job.skills.includes('.NET'):['cybersecurity','cyber-security','infosec'].includes(q)?job.role==='security':haystack.includes(q));
}
export function searchJobs(jobs, filters, now) {
  const prestigeRank = { top:0, established:1, emerging:2, unrated:3 };
  const difficultyRank = { entry:0, intermediate:1, advanced:2, unknown:3 };
  return jobs.filter(j => matches(j, filters, now)).sort((a,b) => {
    let primary = 0;
    if (filters.sort === 'internships') primary = Number(b.type === 'internship') - Number(a.type === 'internship');
    if (filters.sort === 'prestige') primary = prestigeRank[a.prestige] - prestigeRank[b.prestige];
    if (filters.sort === 'easiest') primary = difficultyRank[a.difficulty] - difficultyRank[b.difficulty];
    return primary || (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || a.title.localeCompare(b.title);
  });
}
export function deduplicate(jobs) {
  const result = new Map();
  for (const j of jobs) {
    const key = `${j.company}|${j.title}|${j.location}`.toLowerCase().replace(/[^\p{L}\p{N}|]/gu, '');
    const old = result.get(key);
    if (!old || (old.prestige === 'unrated' && j.prestige !== 'unrated')) result.set(key, j);
  }
  return [...result.values()];
}
export function card(job, position = '') {
  const e = escapeHTML;
  const requirements = job.requirements.length ? job.requirements.map(r => `• ${e(r)}`).join('\n') : 'Not extracted; read the full listing.';
  return `${position ? e(position) + '\n\n' : ''}<b>${e(job.title)}</b>\n${e(job.company)}\n\n` +
    `<b>Location:</b> ${e(job.location)}\n<b>Work mode:</b> ${e(job.workplace)}\n<b>Role:</b> ${e(job.role)} · ${e(job.type)} · ${e(job.level)}\n` +
    `<b>Salary:</b> ${e(job.salary)}\n<b>Prestige (curated):</b> ${e(job.prestige)}\n<b>Difficulty (estimate):</b> ${e(job.difficulty)}\n<i>${e(job.difficultyReason)}</i>\n` +
    `<b>Skills mentioned:</b> ${e(job.skills.slice(0,12).join(', ') || 'Not extracted')}\n\n<b>Requirements / qualifications (excerpts):</b>\n${requirements}\n\n` +
    `${e(job.dateKind)}: ${job.date ? e(job.date.slice(0,10)) : 'Not provided'}\nSource: ${e(job.source)}\n` +
    `<i>Check location restrictions, work authorization and mandatory vs preferred requirements in the original listing.</i>`;
}
