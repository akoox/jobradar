export class TelegramError extends Error {
  constructor(code, description) { super(description); this.code = code; }
}
export class Telegram {
  constructor(token, {fetcher = fetch, pause = ms => new Promise(r => setTimeout(r,ms))} = {}) {
    this.token = token; this.fetcher = fetcher; this.pause = pause; this.nextSend = 0;
  }
  async call(method, params = {}) {
    for (let attempt = 0; attempt < 3; attempt++) {
      let response;
      try {
        response = await this.fetcher(`https://api.telegram.org/bot${this.token}/${method}`,{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(method === 'getUpdates' ? 45000 : 20000),
        });
      } catch { throw new TelegramError(0,'Telegram network request failed'); } // Never expose a token-bearing URL.
      let data;
      try { data = await response.json(); } catch { throw new TelegramError(response.status,'Telegram returned an invalid response'); }
      if (data.ok) return data.result;
      if (data.error_code === 429 && attempt < 2) { await this.pause((data.parameters?.retry_after || 2)*1000); continue; }
      throw new TelegramError(data.error_code || response.status,data.description || 'Telegram request failed');
    }
  }
  async send(chatId, text, keyboard) {
    await this.pause(Math.max(0,this.nextSend-Date.now()));
    this.nextSend = Date.now()+1100;
    return this.call('sendMessage',{chat_id:chatId,text,parse_mode:'HTML',link_preview_options:{is_disabled:true},...(keyboard ? {reply_markup:{inline_keyboard:keyboard}} : {})});
  }
}
