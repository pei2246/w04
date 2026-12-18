import { clearSessionCookie } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '不支援的請求方式' });
  }
  clearSessionCookie(res);
  return res.status(200).json({ ok: true });
}
