import bcrypt from 'bcryptjs';
import { getSql, ensureUsersTable, setSessionCookie } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '不支援的請求方式' });
  }

  try {
    const { username, password } = req.body || {};
    const cleanUsername = typeof username === 'string' ? username.trim() : '';

    if (cleanUsername.length < 2 || cleanUsername.length > 32) {
      return res.status(400).json({ error: '帳號名稱長度需介於 2 到 32 個字元之間。' });
    }
    if (typeof password !== 'string' || password.length < 4) {
      return res.status(400).json({ error: '密碼長度至少需要 4 個字元。' });
    }

    const sql = getSql();
    await ensureUsersTable(sql);

    // 檢查是否為第一位註冊者
    const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM users`;
    const isFirstUser = count === 0;
    const role = isFirstUser ? 'admin' : 'user';
    const status = isFirstUser ? 'active' : 'pending';

    const passwordHash = await bcrypt.hash(password, 10);

    const [created] = await sql`
      INSERT INTO users (username, password_hash, role, status)
      VALUES (${cleanUsername}, ${passwordHash}, ${role}, ${status})
      RETURNING id, username, role, status, created_at
    `;

    if (isFirstUser) {
      setSessionCookie(res, created);
      return res.status(201).json({
        user: created,
        autoLogin: true,
        message: '註冊成功！你是第一位使用者，已自動設為管理員並登入。'
      });
    }

    return res.status(201).json({
      user: created,
      autoLogin: false,
      message: '註冊成功！你的帳號目前為「待審核」，請通知管理員核准後再登入。'
    });
  } catch (err) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: '這個帳號名稱已經有人使用了，請換一個試試。' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: '註冊失敗，請稍後再試。' });
  }
}
