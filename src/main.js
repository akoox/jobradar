import { Store } from './store.js';
import { SupabaseStore } from './supabase-store.js';
import { Collector } from './providers.js';
import { Telegram, TelegramError } from './telegram.js';
import { JobBot } from './bot.js';
import { createMiniAppServer } from './miniapp-server.js';
import { mkdirSync, openSync, closeSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const token=process.env.TELEGRAM_BOT_TOKEN?.trim();
if(!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) { console.error('Set TELEGRAM_BOT_TOKEN in .env. See README.md.'); process.exit(1); }
const dataDir=resolve(process.env.DATA_DIR || './data');mkdirSync(dataDir,{recursive:true});
const lockPath=resolve(dataDir,'bot.lock');
try {
  try { const pid=Number(readFileSync(lockPath,'utf8'));process.kill(pid,0);console.error('Another bot instance is running.');process.exit(1); }
  catch(e) { if(e.code!=='ENOENT' && e.code!=='ESRCH') throw e; if(e.code==='ESRCH') unlinkSync(lockPath); }
  const fd=openSync(lockPath,'wx');
  const {writeFileSync}=await import('node:fs');writeFileSync(fd,String(process.pid));closeSync(fd);
} catch { console.error('Cannot acquire instance lock in DATA_DIR. Check permissions / existing instance.');process.exit(1); }
let running=true;
const stop=()=>{running=false;};process.on('SIGINT',stop);process.on('SIGTERM',stop);
const store=process.env.STORAGE_BACKEND==='supabase' ? new SupabaseStore({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_SECRET_KEY}) : new Store(dataDir);
const collector=new Collector(store);
const telegram=new Telegram(token);
const allowed=(process.env.ALLOWED_USER_IDS || '').split(',').map(s=>s.trim()).filter(Boolean);
const bot=new JobBot(telegram,store,collector,{allowed,miniAppURL:process.env.MINI_APP_URL});
let miniServer;
const commands=['start','app','jobs','internships','search','filters','country','saved','alerts','sources','reset','privacy','help'];
let offset=Number(await store.meta('telegram-offset') || 0);let nextTick=0;
try {
  const me=await telegram.call('getMe');
  const webhook=await telegram.call('getWebhookInfo');
  if(webhook.url) throw new Error('A webhook is configured. Remove it before using this long-polling bot.');
  await telegram.call('setMyCommands',{commands:commands.map(command=>({command,description:({start:'Start the job radar',app:'Open the job finder Mini App',jobs:'Browse matching jobs',internships:'Find internships',search:'Search by keyword',filters:'Configure filters',country:'Set European country',saved:'Browse saved jobs',alerts:'Enable or disable alerts',sources:'Source status and external search',reset:'Reset filters',privacy:'Privacy and data deletion',help:'Commands and help'})[command]}))});
  await collector.refresh();
  if(process.env.MINI_APP_PORT) {
    miniServer=createMiniAppServer({store,collector,token,allowed,botUsername:me.username});
    await new Promise((resolve,reject)=>{miniServer.once('error',reject);miniServer.listen(Number(process.env.MINI_APP_PORT),process.env.MINI_APP_HOST || '127.0.0.1',resolve);});
    console.log(`Mini App ready at http://127.0.0.1:${process.env.MINI_APP_PORT}`);
  }
  if(process.env.MINI_APP_URL) await telegram.call('setChatMenuButton',{menu_button:{type:'web_app',text:'Open app',web_app:{url:process.env.MINI_APP_URL}}});
  console.log(`Tech Job Radar is running as @${me.username}; ${collector.jobs.length} matching jobs.`);
  while(running) {
    try {
      if(Date.now()>=nextTick) {await bot.alertTick();nextTick=Date.now()+60000;}
      const updates=await telegram.call('getUpdates',{offset,timeout:30,allowed_updates:['message','callback_query']});
      for(const update of updates) {
        try {await bot.handle(update);}
        catch(error) {console.error(`Update failed: ${error instanceof TelegramError ? 'Telegram code '+error.code : error.name}`);}
        offset=update.update_id+1;await store.setMeta('telegram-offset',offset);
      }
    } catch(error) {
      if(error instanceof TelegramError && [401,409].includes(error.code)) throw error;
      console.error(`Polling failed: ${error instanceof TelegramError ? 'Telegram code '+error.code : error.name}; retrying.`);
      await new Promise(r=>setTimeout(r,5000));
    }
  }
} catch(error) {
  console.error(error instanceof TelegramError ? `Telegram startup stopped (code ${error.code}). Check token, network and other instances.` : error.message.replaceAll(token,'[redacted]'));
  process.exitCode=1;
} finally {if(miniServer) await new Promise(resolve=>miniServer.close(resolve));store.close();try {unlinkSync(lockPath);}catch{}}
