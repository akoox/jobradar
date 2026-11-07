import {cleanCareerProfile} from './career-profile.js';
import {FILTER_OPTIONS,SKILLS} from './domain.js';
import {COUNTRIES} from './miniapp-filters.js';
export async function profileAPI(req,{store,user}){
 const respond=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 if(!user)return respond(401,{error:'Open this app inside Telegram to use your account.'});
 try{
  if(req.method==='GET')return respond(200,await store.careerProfile(user.id)||{profile:null,updatedAt:null});
  if(req.method!=='POST')return respond(405,{error:'Method not allowed'});
  const text=await req.text();if(text.length>8000)return respond(413,{error:'Request too large'});
  let input;try{input=JSON.parse(text);}catch{return respond(400,{error:'Invalid profile: JSON required'});}
  if(!input||Object.keys(input).some(k=>k!=='profile'))return respond(400,{error:'Invalid profile: unknown field'});
  const profile=cleanCareerProfile(input.profile,{roles:FILTER_OPTIONS.role,countries:COUNTRIES,skills:SKILLS});
  return respond(200,await store.setCareerProfile(user.id,profile));
 }catch(error){if(error.message?.startsWith('Invalid profile:'))return respond(400,{error:error.message});console.error('Profile request failed',error.name,error.message);return respond(500,{error:'Profile could not be saved. Please try again.'});}
}
