/* PEMS Netflix Interactive Cinema Engine 2.0 */
(function() {
  // 1. 顶栏滚动下沉效果
  const navbar = document.querySelector('.nf-navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 40) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    });
  }

  // 预置的分集数据模拟
  const seriesEpisodes = {
    'default': [
      { ep: 1, title: '起源与重构之痛：为什么选择单仓库', dur: '45分钟', desc: '系统面临多端代码分裂与依赖失控，团队痛定思痛启动统一 Monorepo 重构方案。' },
      { ep: 2, title: 'PostgreSQL 与 aster 跨系统命名法则', dur: '52分钟', desc: '梳理多系统资源命名规范，在同一数据库生态下规整 Cache、MQ 与持久化表。' },
      { ep: 3, title: 'SqlSugar 与轻量化数据操作实战', dur: '48分钟', desc: '告别重度 DDD 虚无，以高性能批量处理与精简 UnitOfWork 重塑生产力。' },
      { ep: 4, title: 'ABP 10.6 模块化引擎与权限安全基线', dur: '50分钟', desc: '细粒度 RBAC 权限与数据范围隔离，支撑多租户混合云业务闭环。' },
      { ep: 5, title: '高并发与千万级数据容量演进方案', dur: '56分钟', desc: '从单机到读写分离、Redis 二级缓存与异步削峰，系统迎接极限压力考验。' },
      { ep: 6, title: '全链路分布式追踪：TraceId 的奇幻漂流', dur: '43分钟', desc: '从前端请求发起经 ASP.NET Core 到数据库慢 SQL，Serilog 透传无死角排障。' },
      { ep: 7, title: '多端联动：当 AdminWeb 遇见工业 MES', dur: '51分钟', desc: '高密度 ExtJS 桌面端与轻量 Web 跨端 API 协同治理。' },
      { ep: 8, title: '终章：零停机平滑上线与未来蓝图', dur: '58分钟', desc: '生产环境蓝绿灰度发布完成，PEMS 正式开启全新工业智能纪元。' }
    ]
  };

  // 2. 详情模态框
  window.openModal = function(title, meta, desc, customEpisodes) {
    const modal = document.getElementById('nfModalBackdrop');
    if (!modal) return;

    document.getElementById('modalTitle').innerText = title || '单仓库架构演进史';
    document.getElementById('modalMeta').innerText = meta || '2026 | 98% 匹配度 | 16+ | 8 集 | 4K Ultra HD · 杜比视界';
    document.getElementById('modalDesc').innerText = desc || '全景记录 PEMS 从单体裂变到统一 Monorepo 的真实工程战役。真实代码复盘，深入技术细节。';

    // 渲染分集列表
    const epContainer = document.getElementById('modalEpisodesList');
    if (epContainer) {
      const episodes = customEpisodes || seriesEpisodes['default'];
      epContainer.innerHTML = episodes.map(item => `
        <div class="nf-episode-item" style="display:flex; align-items:center; gap:16px; padding:12px; border-radius:6px; background:rgba(255,255,255,0.03); margin-bottom:8px; cursor:pointer; transition:background 0.2s;" onclick="location.href='watch.html?title=${encodeURIComponent(title || '单仓库架构演进史')}&ep=${item.ep}'">
          <div style="font-size:18px; font-weight:800; color:var(--nf-muted); width:24px;">${item.ep}</div>
          <div style="width:110px; height:62px; background:#222; border-radius:4px; display:flex; align-items:center; justify-content:center; font-size:24px; position:relative; overflow:hidden;">
            <div style="position:absolute; inset:0; background:linear-gradient(135deg, rgba(229,9,20,0.3), rgba(0,0,0,0.8));"></div>
            <span style="position:relative; z-index:2; color:#fff; font-size:16px;">▶</span>
          </div>
          <div style="flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <b style="color:#fff; font-size:14px;">${item.title}</b>
              <span style="color:var(--nf-muted); font-size:12px;">${item.dur}</span>
            </div>
            <p style="margin:0; font-size:12px; color:var(--nf-muted); line-height:1.4;">${item.desc}</p>
          </div>
        </div>
      `).join('');
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  window.closeModal = function() {
    const modal = document.getElementById('nfModalBackdrop');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  };

  // 点击遮罩关闭
  const modalBackdrop = document.getElementById('nfModalBackdrop');
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) {
        closeModal();
      }
    });
  }

  // 3. 片单收藏交互
  window.toggleMyList = function(btn) {
    if (btn.innerText === '+' || btn.innerHTML.includes('+')) {
      btn.innerHTML = '✓';
      btn.style.background = '#46D369';
      btn.style.color = '#000';
      showToast('已成功添加到我的片单');
    } else {
      btn.innerHTML = '+';
      btn.style.background = '';
      btn.style.color = '';
      showToast('已从我的片单移除');
    }
  };

  // 4. 点赞点踩交互
  window.likeMovie = function(btn) {
    btn.style.transform = 'scale(1.2)';
    btn.style.color = '#38bdf8';
    setTimeout(() => { btn.style.transform = 'scale(1)'; }, 200);
    showToast('感谢你的好评反馈！');
  };

  // 5. 轻量 Toast 提示条
  function showToast(msg) {
    let t = document.getElementById('nfToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'nfToast';
      t.style.position = 'fixed';
      t.style.bottom = '30px';
      t.style.right = '30px';
      t.style.background = 'rgba(20,20,20,0.95)';
      t.style.border = '1px solid rgba(255,255,255,0.2)';
      t.style.color = '#fff';
      t.style.padding = '12px 20px';
      t.style.borderRadius = '8px';
      t.style.zIndex = '999999';
      t.style.boxShadow = '0 8px 24px rgba(0,0,0,0.6)';
      t.style.fontSize = '13px';
      t.style.fontWeight = '600';
      t.style.transition = 'all 0.3s ease';
      document.body.appendChild(t);
    }
    t.innerText = msg;
    t.style.opacity = '1';
    t.style.transform = 'translateY(0)';
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateY(10px)';
    }, 2500);
  }

  window.toggleMyList = function(title) {
    const list = JSON.parse(localStorage.getItem('pems_netflix_list') || '[]');
    const idx = list.indexOf(title);
    if (idx >= 0) {
      list.splice(idx, 1);
      window.showToast(`已从「我的片单」中移除《${title}》`);
    } else {
      list.push(title);
      window.showToast(`已将《${title}》加入「我的片单」`);
    }
    localStorage.setItem('pems_netflix_list', JSON.stringify(list));
  };

  // 6. 顶栏交互绑定 (搜索、通知面板、个人资料下拉)
  document.addEventListener('DOMContentLoaded', () => {
    const searchBtn = document.querySelector('.nf-icon-btn[title="搜索"]');
    if (searchBtn) {
      searchBtn.style.cursor = 'pointer';
      searchBtn.addEventListener('click', () => {
        location.href = 'search.html';
      });
    }

    const notifBtn = document.querySelector('.nf-icon-btn[title="通知"]');
    if (notifBtn) {
      const wrap = document.createElement('div');
      wrap.className = 'nf-nav-item-wrap';
      notifBtn.parentNode.insertBefore(wrap, notifBtn);
      wrap.appendChild(notifBtn);

      const notifMenu = document.createElement('div');
      notifMenu.className = 'nf-dropdown-menu nf-notif-menu';
      notifMenu.innerHTML = `
        <div style="padding:10px 16px; font-weight:800; font-size:13px; border-bottom:1px solid rgba(255,255,255,0.1); color:var(--nf-red);">
          🔔 最新技术特辑上线
        </div>
        <div class="nf-notif-item" onclick="location.href='watch.html?title=单仓库架构演进史'">
          <div class="nf-notif-thumb" style="background:#e50914; color:#fff; font-weight:800;">EP.08</div>
          <div class="nf-notif-body">
            <div class="nf-notif-title">《单仓库架构演进史》大结局上线</div>
            <div class="nf-notif-time">2 小时前 · 4K 杜比视界</div>
          </div>
        </div>
        <div class="nf-notif-item" onclick="location.href='watch.html?title=PostgreSQL 8000 TPS 攻坚之夜'">
          <div class="nf-notif-thumb" style="background:#1e3a8a; color:#fff; font-weight:800;">TOP 1</div>
          <div class="nf-notif-body">
            <div class="nf-notif-title">《PostgreSQL 8000 TPS 攻坚》登顶热播榜</div>
            <div class="nf-notif-time">昨天 · 真实工程复盘</div>
          </div>
        </div>
      `;
      wrap.appendChild(notifMenu);

      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        notifMenu.classList.toggle('active');
      });
    }

    const avatar = document.querySelector('.nf-avatar');
    if (avatar) {
      const wrap = document.createElement('div');
      wrap.className = 'nf-nav-item-wrap';
      avatar.parentNode.insertBefore(wrap, avatar);
      wrap.appendChild(avatar);

      const menu = document.createElement('div');
      menu.className = 'nf-dropdown-menu';
      menu.innerHTML = `
        <a class="nf-dropdown-item" href="profile.html">👤 个人主页与观影历史</a>
        <a class="nf-dropdown-item" href="my-list.html">🔖 我的片单 (收藏)</a>
        <div style="height:1px; background:rgba(255,255,255,0.1); margin:4px 0;"></div>
        <a class="nf-dropdown-item" href="../index.html">🧭 返回 PEMS 首页</a>
      `;
      wrap.appendChild(menu);

      avatar.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.classList.toggle('active');
      });
    }

    document.addEventListener('click', () => {
      document.querySelectorAll('.nf-dropdown-menu.active').forEach(m => m.classList.remove('active'));
    });
  });
})();

