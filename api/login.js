import bcrypt from 'bcryptjs';
import { getSql, ensureUsersTable, setSessionCookie } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '不支援的請求方式' });
  }

  try {
    const { username, password } = req.body || {};
    const cleanUsername = typeof username === 'string' ? username.trim() : '';

    if (!cleanUsername || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: '請輸入帳號名稱與密碼。' });
    }

    const sql = getSql();
    await ensureUsersTable(sql);

    const rows = await sql`
      SELECT id, username, password_hash, role, status
      FROM users
      WHERE username = ${cleanUsername}
      LIMIT 1
    `;

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: '帳號或密碼錯誤。' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: '帳號或密碼錯誤。' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({ error: '帳號尚待管理員核准，請通知管理員開通後再登入。' });
    }
    if (user.status === 'disabled') {
      return res.status(403).json({ error: '此帳號已被停用，請聯繫管理員。' });
    }

    setSessionCookie(res, user);
    return res.status(200).json({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        status: user.status
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: '登入失敗，請稍後再試。' });
  }
}
