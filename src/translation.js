import {createHash} from 'node:crypto';
import {plain} from './domain.js';
const encoder=new TextEncoder();
export const translationHash=text=>createHash('sha256').update('mymemory:en:ru:v1:'+text).digest('hex');

export function translationChunks(text,maxBytes=450){
  const chunks=[];let current='';
  for(const character of String(text)){if(encoder.encode(current+character).length>maxBytes){const space=Math.max(current.lastIndexOf(' '),current.lastIndexOf('\n'));const split=space>current.length/2?space+1:current.length;chunks.push(current.slice(0,split));current=current.slice(split);}current+=character;}
  if(current)chunks.push(current);return chunks;
}
export class FreeTranslator{
  constructor(store,{fetcher=fetch}={}){this.store=store;this.fetcher=fetcher;}
  async translateJob(job,criteria){
    // Exact source paragraphs and qualification items are kept separately.
    // A quota failure never silently marks an English paragraph as translated.
    const texts=[...new Set([job.title,...[...criteria.groups,...criteria.responsibilities].flatMap(g=>[g.title,...g.items]),...job.description.split('\n')].filter(text=>text.trim()))];
    const chunks=[...new Set(texts.flatMap(text=>translationChunks(text)))];
    const hashes=chunks.map(translationHash),cache=new Map();
    for(let i=0;i<hashes.length;i+=40){const rows=await this.store.request('jobradar_translations',{query:{hash:'in.('+hashes.slice(i,i+40).join(',')+')',select:'hash,text'}});for(const row of rows)cache.set(row.hash,row.text);}
    let reason=null,requested=0;
    const cooldown=Number(await this.store.meta('translation:cooldown')||0);
    if(cooldown>Date.now())reason='quota';
    for(const text of chunks){
      const hash=translationHash(text);if(cache.has(hash)||reason)continue;
      if(requested>=30){reason='quota';break;}
      if(!await this.store.request('rpc/jobradar_translation_budget',{method:'POST',body:{p_characters:[...text].length}})){reason='quota';break;}
      requested++;
      try{
        const url=new URL('https://api.mymemory.translated.net/get');url.searchParams.set('q',text);url.searchParams.set('langpair','en|ru');
        const response=await this.fetcher(url,{signal:AbortSignal.timeout(10000)});const data=await response.json();
        if(response.status===429||data.quotaFinished||Number(data.responseStatus)===429||Number(data.responseStatus)===403){reason='quota';await this.store.setMeta('translation:cooldown',Date.now()+3600000);break;}
        const result=data.responseData?.translatedText;
        if(!response.ok||Number(data.responseStatus)!==200||typeof result!=='string'||!result.trim()||/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(result))throw new Error('Translation unavailable');
        const translated=(text.match(/^\s*/)?.[0]||'')+plain(result)+(text.match(/\s*$/)?.[0]||'');cache.set(hash,translated);
        await this.store.request('jobradar_translations',{method:'POST',body:{hash,text:translated},prefer:'resolution=ignore-duplicates,return=minimal'});
      }catch{reason='unavailable';break;}
    }
    const translate=text=>translationChunks(text).map(chunk=>cache.get(translationHash(chunk))??chunk).join('');
    const completeText=text=>translationChunks(text).every(chunk=>cache.has(translationHash(chunk)));
    const groups=list=>list.map(group=>({...group,title:translate(group.title),items:group.items.map(translate)}));
    const translated=chunks.filter(chunk=>cache.has(translationHash(chunk))).length;
    return {provider:'MyMemory',language:'ru',complete:chunks.every(chunk=>cache.has(translationHash(chunk))),reason,translated,total:chunks.length,
      title:translate(job.title),description:job.description.split('\n').map(translate).join('\n'),
      criteria:{...criteria,groups:groups(criteria.groups),responsibilities:groups(criteria.responsibilities)},
      untranslatedParagraphs:job.description.split('\n').filter(text=>text.trim()&&!completeText(text)).length};
  }
}
