/**
 * 管理員專用：會員名單與審核管理頁面
 */
export default {
  id: 'admin',
  title: '會員管理',
  description: '查看所有註冊會員名單，核准新進人員或停用帳號。',

  render(container) {
    container.innerHTML = `
      <div class="summary-grid" style="grid-template-columns: repeat(3, 1fr);">
        <div class="stat-card total">
          <div class="stat-icon">👥</div>
          <div>
            <div class="stat-info-title">總會員數</div>
            <div id="admin-stat-total" class="stat-info-val">0</div>
          </div>
        </div>
        <div class="stat-card warning">
          <div class="stat-icon">⏳</div>
          <div>
            <div class="stat-info-title">待審核</div>
            <div id="admin-stat-pending" class="stat-info-val" style="color: var(--accent-gold);">0</div>
          </div>
        </div>
        <div class="stat-card success">
          <div class="stat-icon">✅</div>
          <div>
            <div class="stat-info-title">已啟用</div>
            <div id="admin-stat-active" class="stat-info-val" style="color: var(--success-color);">0</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="result-header">
          <div>
            <span class="result-title" style="color: var(--primary-color);">👑 會員名單與權限管理</span>
            <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">
              新註冊成員需經核准才可登入工具箱；停用後該帳號將立即無法使用。
            </p>
          </div>
          <button id="btn-refresh-users" class="btn btn-secondary btn-sm">🔄 重新整理</button>
        </div>

        <div id="admin-error-box" class="error-box"></div>

        <div class="table-responsive">
          <table class="morandi-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>帳號名稱</th>
                <th>身分</th>
                <th>目前狀態</th>
                <th>註冊時間</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="admin-users-tbody">
              <tr><td colspan="6" style="text-align:center; color:var(--text-muted);">載入中...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  init() {
    const tbody = document.getElementById('admin-users-tbody');
    const errorBox = document.getElementById('admin-error-box');
    const refreshBtn = document.getElementById('btn-refresh-users');
    const statTotal = document.getElementById('admin-stat-total');
    const statPending = document.getElementById('admin-stat-pending');
    const statActive = document.getElementById('admin-stat-active');

    function showError(msg) {
      errorBox.textContent = msg;
      errorBox.style.display = 'block';
    }

    function formatStatusBadge(status) {
      if (status === 'active') return '<span class="badge badge-success">已啟用</span>';
      if (status === 'pending') return '<span class="badge badge-neutral" style="background:#F7F1E3; color:#9C7A3C;">待審核</span>';
      return '<span class="badge badge-danger">已停用</span>';
    }

    function formatDate(iso) {
      if (!iso) return '-';
      const d = new Date(iso);
      return d.toLocaleString('zh-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    async function loadUsers() {
      errorBox.style.display = 'none';
      try {
        const res = await fetch('/api/admin/users');
        const data = await res.json();
        if (!res.ok) {
          showError(data.error || '無法讀取會員名單');
          return;
        }

        const users = data.users || [];
        statTotal.textContent = users.length;
        statPending.textContent = users.filter((u) => u.status === 'pending').length;
        statActive.textContent = users.filter((u) => u.status === 'active').length;

        if (users.length === 0) {
          tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">目前沒有會員資料</td></tr>';
          return;
        }

        const currentUserId = window.currentUser?.id;
        tbody.innerHTML = users
          .map((u) => {
            const isSelf = u.id === currentUserId;
            const roleLabel = u.role === 'admin' ? '👑 管理員' : '一般成員';
            let actionHtml = '';

            if (isSelf) {
              actionHtml = '<span style="font-size:12px; color:var(--text-muted);">目前登入中</span>';
            } else if (u.status === 'pending' || u.status === 'disabled') {
              actionHtml = `<button class="btn btn-primary btn-sm btn-user-action" data-id="${u.id}" data-status="active">✅ 核准啟用</button>`;
            } else {
              actionHtml = `<button class="btn btn-danger-outline btn-sm btn-user-action" data-id="${u.id}" data-status="disabled">🚫 停用帳號</button>`;
            }

            return `
              <tr>
                <td style="color:var(--text-muted);">#${u.id}</td>
                <td><strong>${u.username}</strong></td>
                <td>${roleLabel}</td>
                <td>${formatStatusBadge(u.status)}</td>
                <td style="color:var(--text-muted); font-size:12px;">${formatDate(u.created_at)}</td>
                <td>${actionHtml}</td>
              </tr>
            `;
          })
          .join('');

        tbody.querySelectorAll('.btn-user-action').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const userId = Number(btn.dataset.id);
            const nextStatus = btn.dataset.status;
            btn.disabled = true;
            await updateUserStatus(userId, nextStatus);
          });
        });
      } catch (err) {
        showError('連線失敗，請稍後再試。');
      }
    }

    async function updateUserStatus(userId, status) {
      errorBox.style.display = 'none';
      try {
        const res = await fetch('/api/admin/users', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, status })
        });
        const data = await res.json();
        if (!res.ok) {
          showError(data.error || '更新失敗');
          return;
        }
        window.showToast(status === 'active' ? '✅ 已核准啟用該帳號！' : '🚫 已停用該帳號。');
        await loadUsers();
      } catch {
        showError('更新失敗，請稍後再試。');
      }
    }

    refreshBtn.addEventListener('click', loadUsers);
    loadUsers();
  }
};
