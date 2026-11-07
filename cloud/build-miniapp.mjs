import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';

// Build the static production frontend without placing any secret in its files.
const target=resolve(process.argv[2]||'cloud-miniapp');
if(!process.env.MINI_API_URL)throw new Error('Set MINI_API_URL to your own deployed Job Radar API before building.');
const api=new URL(process.env.MINI_API_URL);
if(api.protocol!=='https:'||api.username||api.password||api.search||api.hash)throw new Error('MINI_API_URL must be a public HTTPS API base without credentials.');
const source=new URL('../miniapp/',import.meta.url);
mkdirSync(target,{recursive:true});
for(const name of ['index.html','styles.css','i18n.js','technology-icons.js','profile-view.js','country-exclusions.js'])copyFileSync(new URL(name,source),resolve(target,name));
for(const name of ['readiness.js','criteria.js','career-profile.js'])copyFileSync(new URL('../src/'+name,import.meta.url),resolve(target,name));
const input=readFileSync(new URL('app.js',source),'utf8');
if(!input.includes('fetch(path,'))throw new Error('The API helper changed; update this static build adapter.');
const code=input.replace('fetch(path,','fetch(new URL(path.replace(/^\\//,""),'+JSON.stringify(api.href.replace(/\/$/,'')+'/')+'),');
writeFileSync(resolve(target,'app.js'),code);
console.log('Mini App static files built: '+target);
