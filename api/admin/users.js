import { getSql, ensureUsersTable, getSessionFromRequest } from '../_db.js';

async function requireAdmin(req) {
  const session = getSessionFromRequest(req);
  if (!session) return null;

  const sql = getSql();
  await ensureUsersTable(sql);

  const rows = await sql`
    SELECT id, username, role, status
    FROM users
    WHERE id = ${session.id}
    LIMIT 1
  `;
  const user = rows[0];
  if (!user || user.status !== 'active' || user.role !== 'admin') {
    return null;
  }
  return { sql, admin: user };
}

export default async function handler(req, res) {
  try {
    const ctx = await requireAdmin(req);
    if (!ctx) {
      return res.status(403).json({ error: '需要管理員權限才能操作。' });
    }
    const { sql, admin } = ctx;

    if (req.method === 'GET') {
      const users = await sql`
        SELECT id, username, role, status, created_at
        FROM users
        ORDER BY id ASC
      `;
      return res.status(200).json({ users });
    }

    if (req.method === 'PATCH') {
      const { userId, status } = req.body || {};
      const targetId = Number(userId);
      if (!Number.isInteger(targetId) || !['active', 'disabled'].includes(status)) {
        return res.status(400).json({ error: '參數格式不正確。' });
      }

      if (targetId === admin.id && status === 'disabled') {
        return res.status(400).json({ error: '無法停用自己的管理員帳號。' });
      }

      const updated = await sql`
        UPDATE users
        SET status = ${status}
        WHERE id = ${targetId}
        RETURNING id, username, role, status, created_at
      `;

      if (updated.length === 0) {
        return res.status(404).json({ error: '找不到該會員帳號。' });
      }

      return res.status(200).json({ user: updated[0] });
    }

    return res.status(405).json({ error: '不支援的請求方式' });
  } catch (err) {
    console.error('Admin users API error:', err);
    return res.status(500).json({ error: '讀取或更新會員資料失敗。' });
  }
}
