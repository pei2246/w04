import { getSql, ensureUsersTable, getSessionFromRequest, clearSessionCookie } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: '不支援的請求方式' });
  }

  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ user: null });
    }

    const sql = getSql();
    await ensureUsersTable(sql);

    const rows = await sql`
      SELECT id, username, role, status
      FROM users
      WHERE id = ${session.id}
      LIMIT 1
    `;

    const user = rows[0];
    if (!user || user.status !== 'active') {
      clearSessionCookie(res);
      return res.status(401).json({ user: null });
    }

    return res.status(200).json({ user });
  } catch (err) {
    console.error('Session check error:', err);
    return res.status(500).json({ error: '驗證登入狀態失敗' });
  }
}
