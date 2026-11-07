import { Store } from './store.js';
import { Collector } from './providers.js';
const store=new Store(process.env.DATA_DIR || './data');
try {
  const collector=new Collector(store);await collector.refresh();
  console.table(collector.status.map(s=>({source:s.key,jobs:s.count,state:s.state,error:s.error || ''})));
  console.log(`Unique jobs: ${collector.jobs.length}; internships: ${collector.jobs.filter(j=>j.type==='internship').length}`);
  console.log(JSON.stringify(collector.jobs.slice(0,3).map(({title,company,location,source,url})=>({title,company,location,source,url})),null,2));
  if(collector.status.every(s=>s.state.startsWith('unavailable'))) process.exitCode=1;
}finally{store.close();}
