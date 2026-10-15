(() => {
  const root = document.documentElement;
  const themeKey = 'aster-static-theme';
  const paletteKey = 'aster-static-palette';
  const fixedPalette = root.dataset.paletteFixed || (/\/ExtJS\//i.test(location.pathname) ? 'rose' : '');
  const fixedMode = root.dataset.modeFixed || (fixedPalette ? 'light' : '');
  const palettes = ['ocean', 'rose', 'mint', 'violet', 'amber'];

  if (fixedPalette) {
    root.dataset.palette = fixedPalette;
    root.dataset.theme = fixedMode || 'light';
  } else {
    const savedTheme = localStorage.getItem(themeKey);
    const savedPalette = localStorage.getItem(paletteKey);
    if (fixedMode) root.dataset.theme = fixedMode;
    else if (savedTheme === 'dark' || savedTheme === 'light') root.dataset.theme = savedTheme;
    if (palettes.includes(savedPalette)) root.dataset.palette = savedPalette;
    if (!root.dataset.palette) root.dataset.palette = 'rose';
  }

  function current() {
    return root.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  window.AsterStatic = {
    toggleTheme() {
      if (fixedMode) return;
      const next = current() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      localStorage.setItem(themeKey, next);
      document.querySelectorAll('[data-theme-label]').forEach((el) => {
        el.textContent = next === 'dark' ? '浅色' : '深色';
      });
      window.AsterStatic.toast(`已切换为${next === 'dark' ? '深色' : '浅色'}主题`);
    },
    setPalette(name) {
      if (fixedPalette || !palettes.includes(name)) return;
      root.dataset.palette = name;
      localStorage.setItem(paletteKey, name);
      document.querySelectorAll('[data-palette-choice]').forEach((el) => {
        el.classList.toggle('active', el.dataset.paletteChoice === name);
      });
      window.AsterStatic.toast(`主题色调整为：${name.toUpperCase()}`);
    },
    toast(message, type = 'info') {
      let toast = document.querySelector('.aster-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.className = 'aster-toast';
        Object.assign(toast.style, {
          position: 'fixed', left: '50%', bottom: '32px', transform: 'translateX(-50%) translateY(20px)',
          zIndex: 999999, background: 'rgba(15, 23, 42, 0.95)', color: '#fff', padding: '10px 20px',
          borderRadius: '999px', boxShadow: '0 8px 30px rgba(0,0,0,0.3)', fontSize: '13px',
          fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px',
          border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)',
          transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)', opacity: '0', pointerEvents: 'none'
        });
        document.body.appendChild(toast);
      }
      toast.innerHTML = `<span style="color:#10b981;">●</span> <span>${message}</span>`;
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(-50%) translateY(0)';
      clearTimeout(window.__asterToastTimer);
      window.__asterToastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(20px)';
      }, 2200);
    },
    // 通用 Mock 动作抽屉/模态弹窗
    openMockDrawer(actionName) {
      let backdrop = document.getElementById('asterMockDrawerBackdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'asterMockDrawerBackdrop';
        Object.assign(backdrop.style, {
          position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.5)', zIndex: 999998,
          display: 'flex', justifyContent: 'flex-end', opacity: '0', pointerEvents: 'none',
          transition: 'opacity 0.25s ease'
        });

        backdrop.innerHTML = `
          <div id="asterMockDrawerContent" style="width:480px; max-width:90vw; height:100vh; background:var(--surface); border-left:1px solid var(--border); box-shadow:-10px 0 40px rgba(0,0,0,0.25); display:flex; flex-direction:column; transform:translateX(100%); transition:transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);">
            <div style="padding:20px 24px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
              <div>
                <span class="tag accent" style="margin-bottom:4px;">Mock 业务流转</span>
                <h3 id="asterMockDrawerTitle" style="margin:0; font-size:18px;">业务办理</h3>
              </div>
              <button type="button" class="btn small" onclick="window.AsterStatic.closeMockDrawer()">✕</button>
            </div>
            <div style="padding:24px; flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:16px;">
              <div>
                <label style="font-size:12px; font-weight:700; color:var(--muted); display:block; margin-bottom:6px;">单据/实体标识</label>
                <input class="input" style="width:100%;" value="MOCK-AUTO-${Math.floor(Math.random()*899999+100000)}">
              </div>
              <div>
                <label style="font-size:12px; font-weight:700; color:var(--muted); display:block; margin-bottom:6px;">业务说明 / 备注</label>
                <textarea class="input" style="width:100%; height:80px; resize:none;" placeholder="请输入业务办理意见或参数配置..."></textarea>
              </div>
              <div style="background:var(--bg); border:1px solid var(--border); border-radius:6px; padding:12px; font-size:12px; color:var(--muted); line-height:1.6;">
                <b>💡 仿真工作流提示：</b><br>
                当前系统处于单仓库 Mock 数据模式，提交后将模拟执行 IUnitOfWork 事务提交与 Serilog 链路记账。
              </div>
            </div>
            <div style="padding:16px 24px; border-top:1px solid var(--border); display:flex; justify-content:flex-end; gap:12px; background:var(--bg);">
              <button type="button" class="btn" onclick="window.AsterStatic.closeMockDrawer()">取消</button>
              <button type="button" class="btn primary" id="asterMockSubmitBtn" onclick="window.AsterStatic.submitMockDrawer()">确认提交</button>
            </div>
          </div>
        `;
        document.body.appendChild(backdrop);

        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) window.AsterStatic.closeMockDrawer();
        });
      }

      document.getElementById('asterMockDrawerTitle').innerText = actionName;
      backdrop.style.opacity = '1';
      backdrop.style.pointerEvents = 'auto';
      document.getElementById('asterMockDrawerContent').style.transform = 'translateX(0)';
    },
    closeMockDrawer() {
      const backdrop = document.getElementById('asterMockDrawerBackdrop');
      if (backdrop) {
        backdrop.style.opacity = '0';
        backdrop.style.pointerEvents = 'none';
        document.getElementById('asterMockDrawerContent').style.transform = 'translateX(100%)';
      }
    },
    submitMockDrawer() {
      const btn = document.getElementById('asterMockSubmitBtn');
      btn.innerText = '正在提交...';
      btn.disabled = true;
      setTimeout(() => {
        btn.innerText = '确认提交';
        btn.disabled = false;
        window.AsterStatic.closeMockDrawer();
        window.AsterStatic.toast('✓ 业务单据已成功提交并写入工作流！');
      }, 500);
    },
    // 全局快捷命令面板 Ctrl+K
    openCommandPalette() {
      let modal = document.getElementById('asterCmdPalette');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'asterCmdPalette';
        Object.assign(modal.style, {
          position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          zIndex: 999999, display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
          paddingTop: '15vh', opacity: '0', pointerEvents: 'none', transition: 'opacity 0.2s ease'
        });

        // 推算相对根目录
        let root = '../../';
        if (location.pathname.endsWith('/index.html') && !location.pathname.includes('/pages/')) root = '../';
        if (location.pathname.endsWith('/Static/index.html') || location.pathname.endsWith('/Static/matrix.html')) root = './';

        modal.innerHTML = `
          <div style="width:580px; max-width:90vw; background:var(--surface); border:1px solid var(--border); border-radius:12px; box-shadow:0 20px 60px rgba(0,0,0,0.5); overflow:hidden;">
            <div style="padding:14px 20px; border-bottom:1px solid var(--border); display:flex; align-items:center; gap:12px;">
              <span style="font-size:18px; color:var(--muted);">⌕</span>
              <input id="asterCmdInput" placeholder="输入关键字搜索模块、端或页面 (按 Esc 退出)..." style="flex:1; background:transparent; border:none; color:var(--text); font-size:15px; outline:none;">
              <span class="tag small">ESC</span>
            </div>
            <div id="asterCmdList" style="max-height:360px; overflow-y:auto; padding:8px 0; font-size:13px;">
              <a href="${root}AdminWeb/index.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🏢 AdminWeb · 管理运营中台</span><span class="tag small">中台</span></a>
              <a href="${root}AdminWeb/pages/users-permissions.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🔒 AdminWeb · 组织架构与RBAC权限</span><span class="tag small">权限</span></a>
              <a href="${root}AdminWeb/pages/mall-ops.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🛍 AdminWeb · 商城商品运营</span><span class="tag small">商城</span></a>
              <a href="${root}ExtJS/index.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>⚙️ ExtJS · 工业重度 ERP / MES</span><span class="tag small">ExtJS</span></a>
              <a href="${root}ExtJS/pages/work-orders.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🏭 ExtJS · MES 生产排产工单</span><span class="tag small">MES</span></a>
              <a href="${root}PartnerPortal/index.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🤝 PartnerPortal · 供应商协同门户</span><span class="tag small">B2B</span></a>
              <a href="${root}PartnerPortal/pages/asn-shipping.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>📦 PartnerPortal · 发货通知单 ASN</span><span class="tag small">物流</span></a>
              <a href="${root}BigScreen/index.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>📊 BigScreen · 数据指挥大屏总览</span><span class="tag small">大屏</span></a>
              <a href="${root}BigScreen/pages/executive.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🌐 BigScreen · 高管驾驶舱</span><span class="tag small">高管</span></a>
              <a href="${root}Netflix/index.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span style="color:#E50914; font-weight:700;">🎬 Netflix · 架构视界流媒体影院</span><span class="tag small accent">Netflix</span></a>
              <a href="${root}matrix.html" class="nav-item" style="padding:10px 20px; display:flex; justify-content:space-between; text-decoration:none; color:var(--text);"><span>🧭 10×10 全景风格矩阵工作台</span><span class="tag small">矩阵</span></a>
            </div>
          </div>
        `;
        document.body.appendChild(modal);

        modal.addEventListener('click', (e) => {
          if (e.target === modal) window.AsterStatic.closeCommandPalette();
        });

        // 简易过滤
        const input = modal.querySelector('#asterCmdInput');
        input.addEventListener('input', () => {
          const q = input.value.trim().toLowerCase();
          modal.querySelectorAll('#asterCmdList a').forEach(a => {
            a.style.display = a.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
          });
        });
      }

      modal.style.opacity = '1';
      modal.style.pointerEvents = 'auto';
      const inp = modal.querySelector('#asterCmdInput');
      inp.value = '';
      modal.querySelectorAll('#asterCmdList a').forEach(a => a.style.display = 'flex');
      setTimeout(() => inp.focus(), 50);
    },
    closeCommandPalette() {
      const modal = document.getElementById('asterCmdPalette');
      if (modal) {
        modal.style.opacity = '0';
        modal.style.pointerEvents = 'none';
      }
    }
  };

  document.addEventListener('click', (event) => {
    const themeButton = event.target.closest('[data-theme-toggle]');
    if (themeButton) window.AsterStatic.toggleTheme();
    
    const mockButton = event.target.closest('[data-mock-action]');
    if (mockButton) {
      const action = mockButton.dataset.mockAction || '操作办理';
      if (action.includes('新增') || action.includes('新建') || action.includes('发布') || action.includes('配置') || action.includes('下发') || action.includes('创建') || action.includes('填报')) {
        window.AsterStatic.openMockDrawer(action);
      } else {
        window.AsterStatic.toast(`已执行：${action}`);
      }
    }

    const paletteButton = event.target.closest('[data-palette-choice]');
    if (paletteButton) window.AsterStatic.setPalette(paletteButton.dataset.paletteChoice);
  });

  // 全局键盘监听 Ctrl+K / Cmd+K 与 Esc
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      window.AsterStatic.openCommandPalette();
    } else if (e.key === 'Escape') {
      window.AsterStatic.closeCommandPalette();
      window.AsterStatic.closeMockDrawer();
    }
  });

  // 全局为所有 input 搜索框增加回车智能查询交互
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && (e.target.tagName === 'INPUT' || e.target.type === 'search')) {
      const val = e.target.value.trim();
      if (val) {
        window.AsterStatic.toast(`已根据关键词「${val}」完成毫秒级检索，结果已就绪`);
      }
    }
  });

  // ==================== 全局通用个人信息悬浮弹窗层 (Universal Profile Popover) ====================
  function initGlobalProfilePopover() {
    // 避免重复挂载
    if (document.getElementById('asterGlobalProfilePopover')) return;

    // 智能推算相对根路径与页面路径
    const path = location.pathname.replace(/\\/g, '/');
    let relRoot = './';
    if (path.includes('/pages/') || path.includes('/themes/')) {
      relRoot = '../../';
    } else if (path.includes('/Web/') || path.includes('/AdminWeb/') || path.includes('/ExtJS/') || path.includes('/PartnerPortal/') || path.includes('/BigScreen/') || path.includes('/Netflix/') || path.includes('/H5/') || path.includes('/UniApp/') || path.includes('/Wpf/')) {
      relRoot = '../';
    }

    // 查找或自动创建头像触发器
    let avatarEl = document.querySelector('.top-actions .avatar, .topbar .avatar, .web-top .avatar, .page-header .avatar, a[href*="profile.html"], [data-user-profile], .header-user-avatar');
    
    // 如果页面顶栏存在但没有找到头像元素，在顶栏末尾注入一个
    if (!avatarEl) {
      const topContainer = document.querySelector('.top-actions, .topbar, .web-top, .cockpit-header > div:last-child, .mfg-header > div:last-child, header > div:last-child');
      if (topContainer) {
        const triggerWrap = document.createElement('div');
        triggerWrap.className = 'aster-avatar-trigger-wrap';
        triggerWrap.style.cssText = 'display:inline-flex; align-items:center; cursor:pointer; margin-left:12px; position:relative; vertical-align:middle;';
        triggerWrap.innerHTML = `
          <div class="avatar" style="width:34px; height:34px; border-radius:50%; background:linear-gradient(135deg, #0284c7, #6366f1); display:grid; place-items:center; color:#fff; font-weight:800; font-size:13px; box-shadow:0 0 0 2px rgba(255,255,255,0.2), 0 2px 8px rgba(0,0,0,0.25); position:relative;">
            <span>林</span>
            <span style="position:absolute; bottom:-1px; right:-1px; width:10px; height:10px; border-radius:50%; background:#10b981; border:2px solid var(--surface, #0f172a); box-shadow:0 0 6px rgba(16,185,129,0.8);"></span>
          </div>
        `;
        topContainer.appendChild(triggerWrap);
        avatarEl = triggerWrap;
      }
    }

    if (!avatarEl) return;

    // 注入 Popover 样式
    const popoverStyle = document.createElement('style');
    popoverStyle.textContent = `
      .aster-profile-popover {
        position: fixed;
        width: 320px;
        background: color-mix(in srgb, var(--surface, #ffffff) 97%, transparent);
        border: 1px solid var(--border, rgba(255,255,255,0.15));
        border-radius: 14px;
        box-shadow: 0 16px 48px rgba(0,0,0,0.35), 0 0 1px rgba(255,255,255,0.2);
        backdrop-filter: blur(24px);
        -webkit-backdrop-filter: blur(24px);
        z-index: 1000000;
        opacity: 0;
        pointer-events: none;
        transform: translateY(-8px) scale(0.97);
        transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        padding: 16px;
        color: var(--text, #1e293b);
        box-sizing: border-box;
      }
      .aster-profile-popover.active {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0) scale(1);
      }
      .app-head {
        display: flex;
        gap: 12px;
        align-items: center;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--border, rgba(0,0,0,0.08));
      }
      .app-avatar {
        width: 46px;
        height: 46px;
        border-radius: 50%;
        background: linear-gradient(135deg, #0284c7, #6366f1);
        display: grid;
        place-items: center;
        color: #fff;
        font-weight: 800;
        font-size: 18px;
        position: relative;
        flex-shrink: 0;
        box-shadow: 0 4px 12px rgba(2,132,199,0.3);
      }
      .app-avatar .online-dot {
        position: absolute;
        bottom: 0;
        right: 0;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #10b981;
        border: 2px solid var(--surface, #ffffff);
        box-shadow: 0 0 6px rgba(16,185,129,0.6);
      }
      .app-info { flex: 1; min-width: 0; }
      .app-name-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .app-name { font-size: 14px; font-weight: 800; color: var(--text, #0f172a); }
      .app-meta { font-size: 11px; color: var(--muted, #64748b); margin: 2px 0 6px; }
      .app-tags { display: flex; gap: 4px; flex-wrap: wrap; }
      .app-tag { font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(2,132,199,0.12); color: #0284c7; font-weight: 700; }
      .app-stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        padding: 12px 0;
        border-bottom: 1px solid var(--border, rgba(0,0,0,0.08));
        text-align: center;
      }
      .app-stat-box {
        cursor: pointer;
        padding: 6px 2px;
        border-radius: 6px;
        transition: all 0.15s ease;
      }
      .app-stat-box:hover {
        background: rgba(255,255,255,0.08);
        transform: translateY(-1px);
      }
      .app-stat-box strong { display: block; font-size: 14px; font-weight: 800; color: var(--text, #0f172a); }
      .app-stat-box small { font-size: 10px; color: var(--muted, #64748b); }
      .app-menu { display: flex; flex-direction: column; gap: 2px; padding-top: 10px; }
      .app-menu-btn {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        color: var(--text, #1e293b);
        text-decoration: none;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .app-menu-btn:hover {
        background: rgba(2,132,199,0.1);
        color: #0284c7;
        transform: translateX(2px);
      }
      .app-divider { height: 1px; background: var(--border, rgba(0,0,0,0.08)); margin: 4px 0; }
    `;
    document.head.appendChild(popoverStyle);

    // 构建 DOM
    const popover = document.createElement('div');
    popover.className = 'aster-profile-popover';
    popover.id = 'asterGlobalProfilePopover';
    popover.innerHTML = `
      <div class="app-head">
        <div class="app-avatar">
          <span>林</span>
          <span class="online-dot" title="在线"></span>
        </div>
        <div class="app-info">
          <div class="app-name-row">
            <span class="app-name">林辰 (Alex Lin)</span>
            <span style="font-size:10px; background:rgba(16,185,129,0.15); color:#10b981; padding:2px 6px; border-radius:4px; font-weight:700;">在线</span>
          </div>
          <div class="app-meta">工号: AST-00982 · P8 核心架构师</div>
          <div class="app-tags">
            <span class="app-tag">核心开发</span>
            <span class="app-tag" style="background:rgba(99,102,241,0.12); color:#6366f1;">福州研发部</span>
          </div>
        </div>
      </div>

      <div class="app-stats">
        <div class="app-stat-box" onclick="window.AsterStatic.toast('【待办审批】当前有 5 笔采购与工单审批待处理', 'info')">
          <strong style="color:#ef4444;">5</strong>
          <small>待办审批</small>
        </div>
        <div class="app-stat-box" onclick="location.href='${relRoot}Web/pages/system/messages.html'">
          <strong style="color:#6366f1;">3</strong>
          <small>未读私信</small>
        </div>
        <div class="app-stat-box" onclick="location.href='${relRoot}Web/pages/tools/disk.html'">
          <strong>18.4G</strong>
          <small>云盘配额</small>
        </div>
        <div class="app-stat-box" onclick="window.AsterStatic.toast('【技术积分】4,280 分 · 钻石架构师', 'success')">
          <strong style="color:#10b981;">4.2k</strong>
          <small>技术积分</small>
        </div>
      </div>

      <div class="app-menu">
        <a href="${relRoot}Web/pages/personal/profile.html" class="app-menu-btn">
          <span>👤</span> <span>个人中心与技术空间</span>
        </a>
        <a href="${relRoot}Web/pages/creator/studio.html" class="app-menu-btn">
          <span>💼</span> <span>创作中心与草稿箱</span>
        </a>
        <a href="${relRoot}Web/pages/system/messages.html" class="app-menu-btn">
          <span>🔔</span> <span>消息与通知中心</span>
          <span style="margin-left:auto; font-size:10px; background:#ef4444; color:#fff; border-radius:99px; padding:1px 6px; font-weight:700;">3</span>
        </a>
        <a href="${relRoot}Web/pages/tools/disk.html" class="app-menu-btn">
          <span>📁</span> <span>企业加密网盘</span>
        </a>
        <div class="app-divider"></div>
        <a href="javascript:void(0)" class="app-menu-btn" onclick="window.AsterStatic.toggleTheme()">
          <span>◐</span> <span>快速切换明暗外观</span>
        </a>
        <a href="${relRoot}matrix.html" class="app-menu-btn">
          <span>🧭</span> <span>10×10 矩阵全景分屏</span>
        </a>
        <a href="${relRoot}BigScreen/pages/erp-cockpit.html" class="app-menu-btn" style="color:#00f2fe; font-weight:700;">
          <span>❖</span> <span>工业制造全息驾驶舱 2.0</span>
        </a>
        <div class="app-divider"></div>
        <a href="${relRoot}Web/pages/auth/login.html" class="app-menu-btn" onclick="window.AsterStatic.toast('已安全注销会话', 'info')">
          <span>🚪</span> <span>退出登录与注销</span>
        </a>
      </div>
    `;
    document.body.appendChild(popover);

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
      }, 250);
    }

    avatarEl.addEventListener('mouseenter', showPopover);
    avatarEl.addEventListener('mouseleave', scheduleHide);
    avatarEl.addEventListener('click', (e) => {
      // 如果点击的是包含链接的头像，阻止默认直接跳转，切换展开
      if (e.target.closest('a') && e.target.closest('a').getAttribute('href')?.includes('profile.html')) {
        e.preventDefault();
      }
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

  // ==================== 全局空链接与未响应按钮智能激活 (Click Interactive Enabler) ====================
  function initClickInteractivity() {
    document.addEventListener('click', (e) => {
      // 1. 过滤频道切换标签 <a class="channel-strip a"> 或 .chips .chip
      const chip = e.target.closest('.chips .chip, .channel-strip a');
      if (chip) {
        const parent = chip.parentElement;
        if (parent) {
          parent.querySelectorAll('.chip, a').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          const txt = chip.textContent.trim();
          window.AsterStatic.toast(`已切换至「${txt}」分类视图`);
          if (chip.getAttribute('href') === '#') e.preventDefault();
          return;
        }
      }

      // 2. 空链接 <a href="#"> 拦截
      const link = e.target.closest('a');
      if (link) {
        const href = link.getAttribute('href');
        if (href === '#' || href === 'javascript:void(0)' || href === '') {
          e.preventDefault();
          const text = link.textContent.trim() || '当前功能';
          if (text.includes('新增') || text.includes('新建') || text.includes('导入') || text.includes('下发') || text.includes('设置')) {
            window.AsterStatic.openMockDrawer(text);
          } else {
            window.AsterStatic.toast(`已触发「${text}」动作，操作已记录`);
          }
          return;
        }
      }

      // 3. 未绑定事件的普通按钮
      const btn = e.target.closest('button, .btn, .icon-btn');
      if (btn && !btn.hasAttribute('onclick') && !btn.dataset.themeToggle && !btn.dataset.mockAction && !btn.dataset.toast) {
        const btnText = btn.textContent.trim() || btn.getAttribute('title') || '操作';
        if (btnText && btnText !== '明暗' && btnText !== '✕') {
          window.AsterStatic.toast(`「${btnText}」已执行成功 (Mock)`);
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initGlobalProfilePopover();
      initClickInteractivity();
    });
  } else {
    initGlobalProfilePopover();
    initClickInteractivity();
  }

  // 挂载别名保证全面兼容
  window.AsterUI = window.AsterStatic;
  window.AsterUI.openDrawer = function(title, content) {
    window.AsterStatic.openMockDrawer(title, content);
  };

  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = current() === 'dark' ? '浅色' : '深色';
  });

  if (fixedMode) {
    document.querySelectorAll('[data-theme-toggle]').forEach((el) => el.remove());
  }

  if (!fixedPalette) {
    const dock = document.createElement('div');
    dock.className = 'palette-dock';
    dock.setAttribute('aria-label', '主题色切换');
    dock.innerHTML = palettes.map((name) => `<button type="button" data-palette-choice="${name}" title="${name}"></button>`).join('') + (fixedMode ? '' : '<button type="button" class="mode" data-theme-toggle>明暗</button>');
    document.body.appendChild(dock);
    window.AsterStatic.setPalette(root.dataset.palette || 'rose');
  }
})();
