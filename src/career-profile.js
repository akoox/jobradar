export const PROFILE_DEFAULTS=Object.freeze({displayName:'',headline:'',role:'all',country:'all',workplace:'all',employment:'all',experience:'basics',hoursPerWeek:10,primarySkill:''});
export function emptyCareerProfile(){return {...PROFILE_DEFAULTS,skills:[]};}
export function cleanCareerProfile(input,options){
  const fail=field=>{throw new Error('Invalid profile: '+field);};
  if(!input||typeof input!=='object'||Array.isArray(input))fail('object required');
  const allowed=[...Object.keys(PROFILE_DEFAULTS),'skills'];
  if(Object.keys(input).some(key=>!allowed.includes(key)))fail('unknown field');
  const result=emptyCareerProfile();
  for(const [field,max]of [['displayName',60],['headline',120]]){
    if(input[field]!==undefined&&typeof input[field]!=='string')fail(field);
    result[field]=(input[field]||'').trim().replace(/[\u0000-\u001f\u007f]/g,'');if(result[field].length>max)fail(field);
  }
  const choices={role:options.roles,country:['all',...options.countries],workplace:['all','remote','hybrid','onsite'],employment:['all','internship','apprenticeship','full-time','part-time','contract'],experience:['zero','basics','experienced'],hoursPerWeek:[5,10,20]};
  for(const [field,values]of Object.entries(choices)){const value=input[field]??result[field];if(!values.includes(value))fail(field);result[field]=value;}
  if(input.skills!==undefined&&(!Array.isArray(input.skills)||input.skills.length>16))fail('skills');
  if((input.skills||[]).some(s=>typeof s!=='string'||!options.skills.includes(s)))fail('skills');
  result.skills=[...new Set(input.skills||[])];
  result.primarySkill=input.primarySkill??result.skills[0]??'';
  if(typeof result.primarySkill!=='string'||(result.primarySkill&&!result.skills.includes(result.primarySkill)))fail('primarySkill');
  return result;
}
