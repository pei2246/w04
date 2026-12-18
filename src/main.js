import { tools } from './tools/registry.js';
import adminTool from './tools/admin/index.js';

// DOM 元素快取
const authScreenEl = document.getElementById('auth-screen');
const appEl = document.getElementById('app');
const tabLoginEl = document.getElementById('tab-login');
const tabRegisterEl = document.getElementById('tab-register');
const authFormEl = document.getElementById('auth-form');
const authUsernameEl = document.getElementById('auth-username');
const authPasswordEl = document.getElementById('auth-password');
const authMessageEl = document.getElementById('auth-message');
const authSubmitBtnEl = document.getElementById('auth-submit-btn');

const toolListEl = document.getElementById('tool-list');
const toolTitleEl = document.getElementById('current-tool-title');
const toolDescEl = document.getElementById('current-tool-desc');
const toolContainerEl = document.getElementById('tool-container');
const toastEl = document.getElementById('toast');
const sidebarUsernameEl = document.getElementById('sidebar-username');
const sidebarUserroleEl = document.getElementById('sidebar-userrole');
const logoutBtnEl = document.getElementById('btn-logout');

let activeTool = null;
let toastTimeout = null;
let authMode = 'login'; // 'login' | 'register'

// 工具圖標對應表
const TOOL_ICONS = {
  'home': '🏠',
  'merge': '📑',
  'units': '🔄',
  'dilution': '⚗️',
  'icp-ms': '📊',
  'admin': '👑'
};

/**
 * 全域顯示浮動提示 (Toast)
 */
window.showToast = function (message = '已複製到剪貼簿！') {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2200);
};

/**
 * 全域一鍵複製輔助函式
 */
window.copyToClipboard = async function (text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    window.showToast('✅ 已成功複製到剪貼簿！');
  } catch (err) {
    console.error('複製失敗：', err);
    window.showToast('⚠️ 複製失敗，請手動選取複製');
  }
};

function getAvailableTools() {
  if (window.currentUser?.role === 'admin') {
    return [...tools, adminTool];
  }
  return tools;
}

/**
 * 渲染首頁 (Dashboard) 畫面
 */
function renderHomePage() {
  if (activeTool && typeof activeTool.destroy === 'function') {
    try {
      activeTool.destroy();
    } catch (e) {
      console.warn('工具清理時發生問題：', e);
    }
  }
  activeTool = null;

  const buttons = toolListEl.querySelectorAll('.tool-item-btn');
  buttons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.toolId === 'home');
  });

  toolTitleEl.textContent = '歡迎使用實驗室工具箱';
  toolDescEl.textContent = '專為微量分析與化學實驗打造的日常運算利器。請點選下方卡片開啟小工具：';

  const availableTools = getAvailableTools();

  toolContainerEl.innerHTML = `
    <div class="home-welcome-card">
      <h3 class="home-welcome-title">🧪 集中、極簡、安全可靠的實驗室平台</h3>
      <p class="home-welcome-subtitle">
        實驗數據皆在您的瀏覽器中直接運算，並搭配會員權限控管，確保團隊工具使用安全。
      </p>
    </div>

    <div class="tool-cards-grid">
      ${availableTools.map(tool => {
        const icon = TOOL_ICONS[tool.id] || '🔧';
        return `
          <div class="home-tool-card" data-tool-id="${tool.id}">
            <div class="card-top">
              <div class="card-icon-badge">${icon}</div>
              <h4 class="card-title-text">${tool.title}</h4>
              <p class="card-desc-text">${tool.description || ''}</p>
            </div>
            <div class="card-action-hint">
              <span>立即使用</span> <span>→</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  const cards = toolContainerEl.querySelectorAll('.home-tool-card');
  cards.forEach(card => {
    card.addEventListener('click', () => {
      switchTool(card.dataset.toolId);
    });
  });

  window.location.hash = 'home';
}

/**
 * 切換至指定的小工具
 */
function switchTool(toolId) {
  if (toolId === 'home') {
    renderHomePage();
    return;
  }

  const availableTools = getAvailableTools();
  const tool = availableTools.find(t => t.id === toolId);
  if (!tool) {
    renderHomePage();
    return;
  }

  if (activeTool && typeof activeTool.destroy === 'function') {
    try {
      activeTool.destroy();
    } catch (e) {
      console.warn('工具清理時發生問題：', e);
    }
  }

  activeTool = tool;

  const buttons = toolListEl.querySelectorAll('.tool-item-btn');
  buttons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.toolId === tool.id);
  });

  toolTitleEl.textContent = tool.title;
  toolDescEl.textContent = tool.description || '';

  toolContainerEl.innerHTML = '';
  if (typeof tool.render === 'function') {
    tool.render(toolContainerEl);
  }
  if (typeof tool.init === 'function') {
    tool.init();
  }

  window.location.hash = tool.id;
}

/**
 * 初始化側邊欄導覽清單
 */
function initSidebar() {
  toolListEl.innerHTML = '';

  const homeLi = document.createElement('li');
  const homeBtn = document.createElement('button');
  homeBtn.type = 'button';
  homeBtn.className = 'tool-item-btn';
  homeBtn.dataset.toolId = 'home';
  homeBtn.innerHTML = `<span class="tool-icon">🏠</span> <span>工具箱首頁</span>`;
  homeBtn.addEventListener('click', () => renderHomePage());
  homeLi.appendChild(homeBtn);
  toolListEl.appendChild(homeLi);

  const availableTools = getAvailableTools();
  availableTools.forEach(tool => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool-item-btn';
    button.dataset.toolId = tool.id;

    const icon = TOOL_ICONS[tool.id] || '🔧';
    button.innerHTML = `<span class="tool-icon">${icon}</span> <span>${tool.title}</span>`;
    button.addEventListener('click', () => switchTool(tool.id));

    li.appendChild(button);
    toolListEl.appendChild(li);
  });
}

function showAuthScreen() {
  window.currentUser = null;
  appEl.style.display = 'none';
  authScreenEl.style.display = 'flex';
}

function enterToolbox(user) {
  window.currentUser = user;
  sidebarUsernameEl.textContent = user.username;
  sidebarUserroleEl.textContent = user.role === 'admin' ? '👑 管理員' : '一般成員';

  authScreenEl.style.display = 'none';
  appEl.style.display = 'flex';

  initSidebar();

  const currentHash = window.location.hash.replace('#', '');
  if (currentHash && currentHash !== 'home') {
    const matched = getAvailableTools().find(t => t.id === currentHash);
    if (matched) {
      switchTool(matched.id);
      return;
    }
  }
  renderHomePage();
}

function setAuthMessage(text, type = 'error') {
  authMessageEl.textContent = text;
  authMessageEl.className = `auth-message ${type}`;
  authMessageEl.style.display = 'block';
}

function clearAuthMessage() {
  authMessageEl.style.display = 'none';
  authMessageEl.textContent = '';
}

function initAuthEvents() {
  tabLoginEl.addEventListener('click', () => {
    authMode = 'login';
    tabLoginEl.classList.add('active');
    tabRegisterEl.classList.remove('active');
    authSubmitBtnEl.textContent = '登入工具箱';
    authPasswordEl.setAttribute('autocomplete', 'current-password');
    clearAuthMessage();
  });

  tabRegisterEl.addEventListener('click', () => {
    authMode = 'register';
    tabRegisterEl.classList.add('active');
    tabLoginEl.classList.remove('active');
    authSubmitBtnEl.textContent = '送出註冊';
    authPasswordEl.setAttribute('autocomplete', 'new-password');
    clearAuthMessage();
  });

  authFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthMessage();

    const username = authUsernameEl.value.trim();
    const password = authPasswordEl.value;
    if (!username || !password) {
      setAuthMessage('請輸入帳號名稱與密碼。');
      return;
    }

    authSubmitBtnEl.disabled = true;
    const endpoint = authMode === 'login' ? '/api/login' : '/api/register';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();

      if (!res.ok) {
        setAuthMessage(data.error || '操作失敗，請稍後再試。');
        return;
      }

      if (authMode === 'register' && !data.autoLogin) {
        setAuthMessage(data.message, 'success');
        authPasswordEl.value = '';
        return;
      }

      if (data.user) {
        authPasswordEl.value = '';
        enterToolbox(data.user);
      }
    } catch {
      setAuthMessage('無法連線到伺服器，請稍後再試。');
    } finally {
      authSubmitBtnEl.disabled = false;
    }
  });

  logoutBtnEl.addEventListener('click', async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    showAuthScreen();
  });
}

async function checkAuthAndBoot() {
  initAuthEvents();

  try {
    const res = await fetch('/api/me');
    if (res.ok) {
      const data = await res.json();
      if (data.user) {
        enterToolbox(data.user);
        return;
      }
    }
  } catch {
    // 無法取得登入狀態時顯示登入頁
  }

  showAuthScreen();
}

document.addEventListener('DOMContentLoaded', checkAuthAndBoot);
