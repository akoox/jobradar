// Reorder original source text without inventing qualifications or changing their wording.
function headingKind(line) {
  const text=line.replace(/^[^\p{L}\p{N}]+/u,'').replace(/[’‘]/g,"'").replace(/[:\s]+$/,'').trim();
  if(text.length>110) return null;
  if(/^(?:additional information|company description|about the company|legal notice)$/i.test(text))return 'other';
  if(/^(?:strong candidates may also (?:have|bring)|it would be great if you|ideally(?:,? you)?|you get bonus points if)$/i.test(text)) return 'preferred';
  if(/^(?:about you|what we look for|what you'll bring(?: to (?:the team|this role))?|candidates must be|(?:across .{1,45}, )?you may be a good fit if you|you might thrive in this role if you)$/i.test(text)) return 'requirements';
  if(/^(?:the impact you will have|how you(?:'ll| will) make an impact)$/i.test(text)) return 'responsibilities';
  if(/^(?:about .{1,65}|where you(?:'ll| will) (?:be|work)|what to expect|(?:ai safety|ai security) fellows|mentors(?:.*)?|your future manager|our commitment(?:.*)?|compliance|find more .{1,65})$/i.test(text)) return 'other';
  if(/^(?:(?:bonus|preferred|additional|desired|desirable) (?:skills|qualifications|requirements|experience)(?:.*)?|nice[- ]to[- ]haves?|bonus points(?:.*)?|it's a plus if|extra credit(?:.*)?)$/i.test(text)) return 'preferred';
  if(/^(?:(?:(?:minimum|basic|required|essential|key|your|candidate|technical) )?(?:requirements|qualifications|skills)(?: and (?:experience|qualifications|requirements|attributes))?|what (?:we(?:'re| are) looking for|you(?:'ll| will) (?:need|bring)|you bring|you need|we (?:expect|need)(?: from you)?)|who you are|about you|your (?:profile|background|experience)|you(?:'ll| will) (?:need|have)|you (?:have|bring)|we(?:'d| would) love to hear from you if|you may be a good fit if|you might thrive in this role if|to be successful(?:.*)?)$/i.test(text)) return 'requirements';
  if(/^(?:(?:(?:key|your|main) )?(?:responsibilities|duties)|what you(?:'ll| will) (?:do|work on|be doing)|your (?:role|mission|impact|tasks)|in this role(?:,? you (?:will|would))?|you(?:'ll| will) (?:be responsible for|work on))$/i.test(text)) return 'responsibilities';
  if(/^(?:(?:about|meet) (?:us|the (?:company|team|role))|our (?:mission|team|values|benefits)|benefits(?:.*)?|perks(?:.*)?|what (?:we (?:offer|can offer you)|you(?:'ll| will) get)|why (?:join|work)(?:.*)?|(?:compensation|salary|location|hiring process|interview process|equal opportunity|privacy)(?:.*)?)$/i.test(text)) return 'other';
  // Unrecognized source headings end a block; their text stays in the full description.
  if(text.length<75 && /^[A-Z][A-Z\s&/()-]+$/.test(text)) return 'other';
  return null;
}

export function extractCriteria(description='') {
  const groups=[],responsibilities=[];
  let current=null;
  for(const raw of description.split('\n')) {
    const line=raw.trim();if(!line)continue;
    const colon=line.indexOf(':');
    const inlineKind=colon>0 ? headingKind(line.slice(0,colon)) : null;
    const kind=headingKind(line) || inlineKind;
    if(kind) {
      current=null;
      if(kind!=='other') {
        current={kind,title:inlineKind?line.slice(0,colon):line,items:[]};
        (kind==='responsibilities'?responsibilities:groups).push(current);
        if(inlineKind && line.slice(colon+1).trim())current.items.push(line.slice(colon+1).trim());
      }
    } else if(current) current.items.push(line);
  }
  const filled=groups.filter(g=>g.items.length);
  if(filled.length) return {mode:'sections',groups:filled,responsibilities:responsibilities.filter(g=>g.items.length)};
  // For unstructured listings, clearly label candidate-related excerpts rather than
  // presenting every mention of experience as a mandatory requirement.
  const items=description.split(/\n|(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>
    /\b(?:you (?:must|should|have|bring|are proficient|are familiar|are comfortable)|applicants? (?:must|should)|candidates? (?:must|should)|\d+\+? years? (?:of )?experience|(?:experience|proficiency|knowledge|degree|skills) (?:in .{1,80} )?(?:is|are) required|(?:bachelor|master|ph\.?d|enrolled in|fluent in)\b)/i.test(s));
  return {mode:items.length?'excerpts':'none',groups:items.length?[{kind:'excerpts',title:'Qualification excerpts',items:[...new Set(items)]}]:[],responsibilities:responsibilities.filter(g=>g.items.length)};
}
