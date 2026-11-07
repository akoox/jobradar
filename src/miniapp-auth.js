import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

export function verifyInitData(initData, token, {now = Date.now(), maxAge = 86400} = {}) {
  if (!initData || initData.length > 16000 || !token) return null;
  const params = new URLSearchParams(initData);
  const keys = [...params.keys()];
  if (new Set(keys).size !== keys.length) return null;
  const hash = params.get('hash');
  if (!/^[a-f0-9]{64}$/i.test(hash || '')) return null;
  params.delete('hash');
  const check = [...params].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0).map(([k,v])=>`${k}=${v}`).join('\n');
  const secret = createHmac('sha256','WebAppData').update(token).digest();
  const expected = createHmac('sha256',secret).update(check).digest();
  if (!timingSafeEqual(expected,Buffer.from(hash,'hex'))) return null;
  const date = Number(params.get('auth_date'));
  if (!Number.isSafeInteger(date) || date <= 0 || date > now/1000 + 60 || now/1000 - date > maxAge) return null;
  try {
    const user = JSON.parse(params.get('user'));
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0 || user.is_bot) return null;
    return {id:String(user.id),firstName:String(user.first_name || '').slice(0,100)};
  } catch { return null; }
}
