(function () {
  const root = document.documentElement;
  const storageKey = 'aster-static-theme';
  const paletteKey = 'aster-static-palette';
  const palettes = ['ocean', 'rose', 'mint', 'violet', 'amber'];

  function preferredTheme() {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.setAttribute('aria-label', theme === 'dark' ? '切换到浅色主题' : '切换到深色主题');
      button.setAttribute('title', theme === 'dark' ? '浅色主题' : '深色主题');
      const label = button.querySelector('[data-theme-label]');
      if (label) label.textContent = theme === 'dark' ? '浅色' : '深色';
    });
  }

  function applyPalette(palette) {
    const next = palettes.includes(palette) ? palette : 'rose';
    root.dataset.palette = next;
    document.querySelectorAll('[data-palette-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.paletteChoice === next);
    });
  }

  applyTheme(preferredTheme());
  applyPalette(localStorage.getItem(paletteKey) || 'rose');

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-theme-toggle]');
    if (toggle) {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(storageKey, next);
      applyTheme(next);
    }

    const paletteButton = event.target.closest('[data-palette-choice]');
    if (paletteButton) {
      localStorage.setItem(paletteKey, paletteButton.dataset.paletteChoice);
      applyPalette(paletteButton.dataset.paletteChoice);
    }

    const toastTrigger = event.target.closest('[data-toast]');
    if (toastTrigger) {
      const toast = document.querySelector('.toast');
      if (!toast) return;
      toast.textContent = toastTrigger.dataset.toast || '这是静态主题参考，操作使用 Mock 反馈。';
      toast.classList.add('show');
      window.clearTimeout(window.__pemsToastTimer);
      window.__pemsToastTimer = window.setTimeout(() => toast.classList.remove('show'), 1800);
    }

    const tab = event.target.closest('[data-tab]');
    if (tab) {
      const group = tab.closest('[data-tabs]');
      if (!group) return;
      group.querySelectorAll('[data-tab]').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      document.querySelectorAll('[data-tab-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.tabPanel !== target;
      });
    }
  });

  const dock = document.createElement('div');
  dock.className = 'palette-dock';
  dock.setAttribute('aria-label', '主题色切换');
  dock.innerHTML = palettes.map((name) => `<button type="button" data-palette-choice="${name}" title="${name}"></button>`).join('') + '<button type="button" class="mode" data-theme-toggle>明暗</button>';
  document.body.appendChild(dock);
  applyPalette(root.dataset.palette || 'rose');

  // ==================== 个人信息悬浮弹窗层 (Web User Profile Popover) ====================
  function initProfilePopover() {
    const pathname = window.location.pathname.replace(/\\/g, '/');
    let pPrefix = 'pages/';
    let assetsPrefix = 'assets/';
    let rootRel = '../';

    if (pathname.includes('/pages/')) {
      pPrefix = '../';
      assetsPrefix = '../../assets/';
      rootRel = '../../';
    } else if (pathname.includes('/themes/')) {
      pPrefix = '../pages/';
      assetsPrefix = '../assets/';
      rootRel = '../../';
    } else {
      pPrefix = 'pages/';
      assetsPrefix = 'assets/';
      rootRel = '../';
    }

    // 智能嗅探顶栏及其现有头像或操作容器
    let avatarEl = document.querySelector('.top-actions .avatar, .topbar .avatar, .web-top .avatar, .page-header .avatar, a[href*="profile.html"]');
    
    if (!avatarEl) {
      // 寻找可插入头像的顶栏右侧区域
      const targetHeader = document.querySelector('.top-actions, .topbar, .web-top, .page-header > div:last-child, .page-header, header');
      if (targetHeader) {
        const wrap = document.createElement('div');
        wrap.className = 'web-avatar-trigger-wrap';
        wrap.style.cssText = 'display:inline-flex; align-items:center; gap:8px; margin-left:12px; cursor:pointer; position:relative; vertical-align:middle;';
        wrap.innerHTML = `
          <div class="avatar" style="width:36px; height:36px; border-radius:50%; background:linear-gradient(135deg, #e95381, #6366f1); display:grid; place-items:center; color:#fff; font-weight:800; font-size:14px; box-shadow:0 0 0 2px var(--surface, #fff), 0 2px 8px rgba(0,0,0,0.2); position:relative;">
            <span>辉</span>
            <span style="position:absolute; bottom:0; right:0; width:10px; height:10px; border-radius:50%; background:#10b981; border:2px solid var(--surface, #fff);"></span>
          </div>
        `;
        targetHeader.appendChild(wrap);
        avatarEl = wrap;
      }
    }
    if (!avatarEl) return;

    // 避免重复挂载
    if (document.getElementById('webProfilePopover')) return;

    // 注入 Popover 核心样式
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .web-profile-popover {
        position: fixed;
        width: 320px;
        background: color-mix(in srgb, var(--surface, #ffffff) 96%, transparent);
        border: 1px solid var(--line, rgba(0,0,0,0.1));
        border-radius: 14px;
        box-shadow: 0 16px 44px rgba(0,0,0,0.25), 0 0 1px rgba(255,255,255,0.25);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        z-index: 100000;
        opacity: 0;
        pointer-events: none;
        transform: translateY(-8px) scale(0.98);
        transition: opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        padding: 16px;
        color: var(--text, #1e293b);
        box-sizing: border-box;
      }
      .web-profile-popover.active {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0) scale(1);
      }
      .wpp-head {
        display: flex;
        gap: 12px;
        align-items: center;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--line, rgba(0,0,0,0.08));
      }
      .wpp-avatar-wrap {
        position: relative;
        width: 48px;
        height: 48px;
        flex-shrink: 0;
      }
      .wpp-online {
        position: absolute;
        bottom: 0;
        right: 0;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #10b981;
        border: 2px solid var(--surface, #ffffff);
        box-shadow: 0 0 8px rgba(16,185,129,0.5);
      }
      .wpp-info {
        flex: 1;
        min-width: 0;
      }
      .wpp-name-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .wpp-name {
        font-size: 14px;
        font-weight: 700;
        color: var(--text, #0f172a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wpp-meta {
        font-size: 11px;
        color: var(--muted, #64748b);
        margin: 2px 0 6px;
      }
      .wpp-tags {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
      }
      .wpp-tag {
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 4px;
        background: var(--accent-soft, rgba(233,83,129,0.12));
        color: var(--accent, #e95381);
        font-weight: 600;
      }
      .wpp-stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        padding: 12px 0;
        border-bottom: 1px solid var(--line, rgba(0,0,0,0.08));
        text-align: center;
      }
      .wpp-stat-item {
        cursor: pointer;
        border-radius: 6px;
        padding: 6px 2px;
        transition: all 0.15s ease;
      }
      .wpp-stat-item:hover {
        background: var(--surface2, rgba(0,0,0,0.05));
        transform: translateY(-1px);
      }
      .wpp-stat-item strong {
        display: block;
        font-size: 15px;
        font-weight: 800;
        color: var(--text, #0f172a);
      }
      .wpp-stat-item small {
        font-size: 10px;
        color: var(--muted, #64748b);
      }
      .wpp-menu {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding-top: 10px;
      }
      .wpp-menu-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        color: var(--text, #1e293b);
        text-decoration: none;
        transition: all 0.15s ease;
      }
      .wpp-menu-item:hover {
        background: var(--surface2, rgba(0,0,0,0.05));
        color: var(--accent, #e95381);
        transform: translateX(2px);
      }
      .wpp-menu-item .icon {
        font-size: 14px;
        width: 18px;
        text-align: center;
      }
      .wpp-divider {
        height: 1px;
        background: var(--line, rgba(0,0,0,0.08));
        margin: 4px 0;
      }
    `;
    document.head.appendChild(styleEl);

    // 构建弹窗 DOM
    const popover = document.createElement('div');
    popover.className = 'web-profile-popover';
    popover.id = 'webProfilePopover';
    popover.innerHTML = `
      <div class="wpp-head">
        <div class="wpp-avatar-wrap">
          <div style="width:48px; height:48px; border-radius:50%; background:linear-gradient(135deg, #e95381, #6366f1); display:grid; place-items:center; color:#fff; font-size:20px; font-weight:800; box-shadow:0 4px 12px rgba(233,83,129,0.3);">辉</div>
          <span class="wpp-online" title="当前状态：在线活跃"></span>
        </div>
        <div class="wpp-info">
          <div class="wpp-name-row">
            <span class="wpp-name">林辰 (Alex Lin)</span>
            <span style="font-size:10px; background:#10b98122; color:#10b981; padding:2px 6px; border-radius:4px; font-weight:700;">在线</span>
          </div>
          <div class="wpp-meta">工号: AST-00982 · P8 核心架构师</div>
          <div class="wpp-tags">
            <span class="wpp-tag">核心开发者</span>
            <span class="wpp-tag" style="background:#e0e7ff; color:#4338ca;">福州研发总部</span>
          </div>
        </div>
      </div>

      <div class="wpp-stats">
        <div class="wpp-stat-item" id="wppStatApproval">
          <strong style="color:#e95381;">5</strong>
          <small>待办审批</small>
        </div>
        <div class="wpp-stat-item" id="wppStatMsg">
          <strong style="color:#6366f1;">3</strong>
          <small>未读私信</small>
        </div>
        <div class="wpp-stat-item" id="wppStatDisk">
          <strong>18.4G</strong>
          <small>云盘配额</small>
        </div>
        <div class="wpp-stat-item" id="wppStatPoints">
          <strong style="color:#10b981;">4.2k</strong>
          <small>技术积分</small>
        </div>
      </div>

      <div class="wpp-menu">
        <a href="${pPrefix}personal/profile.html" class="wpp-menu-item">
          <span class="icon">👤</span> <span>个人主页与技术空间</span>
        </a>
        <a href="${pPrefix}creator/studio.html" class="wpp-menu-item">
          <span class="icon">💼</span> <span>创作中心与草稿箱</span>
        </a>
        <a href="${pPrefix}system/messages.html" class="wpp-menu-item">
          <span class="icon">🔔</span> <span>消息与通知中心</span>
          <span style="margin-left:auto; font-size:10px; background:#e95381; color:#fff; border-radius:99px; padding:1px 6px; font-weight:700;">3</span>
        </a>
        <a href="${pPrefix}tools/disk.html" class="wpp-menu-item">
          <span class="icon">📁</span> <span>企业加密云盘</span>
        </a>
        <div class="wpp-divider"></div>
        <a href="javascript:void(0)" class="wpp-menu-item" id="wppThemeToggle">
          <span class="icon">◐</span> <span>快速切换明暗外观</span>
        </a>
        <a href="${rootRel}matrix.html" class="wpp-menu-item">
          <span class="icon">🧭</span> <span>10×10 矩阵全景分屏</span>
        </a>
        <a href="${rootRel}Netflix/index.html" class="wpp-menu-item" style="color:#e50914; font-weight:700;">
          <span class="icon">🎬</span> <span>Netflix 架构视界影院</span>
        </a>
        <div class="wpp-divider"></div>
        <a href="${pPrefix}auth/login.html" class="wpp-menu-item" id="wppLogout">
          <span class="icon">🚪</span> <span>退出登录与安全注销</span>
        </a>
      </div>
    `;
    document.body.appendChild(popover);

    // 绑定内部子动作
    popover.querySelector('#wppStatApproval')?.addEventListener('click', () => {
      if (window.AsterUI && window.AsterUI.toast) window.AsterUI.toast('已过滤待办审批单据 (共 5 笔)', 'info');
      else alert('【待办审批】当前有 5 笔采购与工单审批待处理');
    });
    popover.querySelector('#wppStatMsg')?.addEventListener('click', () => {
      window.location.href = `${pPrefix}system/messages.html`;
    });
    popover.querySelector('#wppStatDisk')?.addEventListener('click', () => {
      window.location.href = `${pPrefix}tools/disk.html`;
    });
    popover.querySelector('#wppStatPoints')?.addEventListener('click', () => {
      if (window.AsterUI && window.AsterUI.toast) window.AsterUI.toast('技术积分 4,280，当前段位：钻石架构师', 'success');
      else alert('【技术积分】4,280 分 (当前排名前 3%)');
    });
    popover.querySelector('#wppThemeToggle')?.addEventListener('click', () => {
      document.querySelector('[data-theme-toggle]')?.click();
    });
    popover.querySelector('#wppLogout')?.addEventListener('click', (e) => {
      if (window.AsterUI && window.AsterUI.toast) window.AsterUI.toast('已注销当前登录会话', 'info');
    });

    // 计算位置与显示逻辑
    let hideTimer = null;
    function showPopover() {
      clearTimeout(hideTimer);
      const rect = avatarEl.getBoundingClientRect();
      const popWidth = 320;
      let left = rect.right - popWidth;
      if (left < 12) left = 12;
      if (left + popWidth > window.innerWidth - 12) {
        left = window.innerWidth - popWidth - 12;
      }
      const top = rect.bottom + 10;

      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
      popover.classList.add('active');
    }

    function scheduleHide() {
      hideTimer = setTimeout(() => {
        popover.classList.remove('active');
      }, 260);
    }

    avatarEl.addEventListener('mouseenter', showPopover);
    avatarEl.addEventListener('mouseleave', scheduleHide);
    avatarEl.addEventListener('click', (e) => {
      e.preventDefault();
      popover.classList.toggle('active');
      if (popover.classList.contains('active')) showPopover();
    });

    popover.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    popover.addEventListener('mouseleave', scheduleHide);

    document.addEventListener('click', (e) => {
      if (!avatarEl.contains(e.target) && !popover.contains(e.target)) {
        popover.classList.remove('active');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') popover.classList.remove('active');
    });
  }

  // DOM 就绪后挂载
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProfilePopover);
  } else {
    initProfilePopover();
  }
})();
