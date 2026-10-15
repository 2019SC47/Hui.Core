/* 风格切换坞 Switcher JS */
(function() {
  const styles = [
    { id: 's01-swiss', name: '01 瑞士国际', color: '#E11D48' },
    { id: 's02-brutalism', name: '02 新野兽派', color: '#FACC15' },
    { id: 's03-geek-dark', name: '03 极客暗黑', color: '#00F2FE' },
    { id: 's04-glass', name: '04 柔光磨砂', color: '#6366F1' },
    { id: 's05-cyber', name: '05 赛博工业', color: '#00F2FE' },
    { id: 's06-editorial', name: '06 复古报刊', color: '#991B1B' },
    { id: 's07-fintech', name: '07 金融高密', color: '#10B981' },
    { id: 's08-organic', name: '08 北欧有机', color: '#C2643E' },
    { id: 's09-vaporwave', name: '09 蒸汽波流', color: '#EC4899' },
    { id: 's10-borderless', name: '10 未来无界', color: '#2563EB' }
  ];

  const projects = [
    { id: 'Web', name: 'Web 综合' },
    { id: 'AdminWeb', name: 'AdminWeb' },
    { id: 'ExtJS', name: 'ExtJS ERP' },
    { id: 'PartnerPortal', name: 'Partner 协同' },
    { id: 'BigScreen', name: 'BigScreen 大屏' },
    { id: 'H5', name: 'H5 移动' },
    { id: 'UniApp', name: 'UniApp 社区' },
    { id: 'UniAppWork', name: 'UniWork 现场' },
    { id: 'Electron', name: 'Electron 桌面' },
    { id: 'Wpf', name: 'WPF 网盘' }
  ];

  // 解析当前路径
  const path = window.location.pathname.replace(/\\/g, '/');
  let currentProject = 'Web';
  for (const p of projects) {
    if (path.includes('/' + p.id + '/')) {
      currentProject = p.id;
      break;
    }
  }

  let currentStyle = 's01-swiss';
  for (const s of styles) {
    if (path.includes(s.id)) {
      currentStyle = s.id;
      break;
    }
  }

  // 动态自适应推算相对于 Static 根目录的相对路径
  let rootRel = '../../';
  const scriptTag = document.currentScript;
  if (scriptTag && scriptTag.getAttribute('src')) {
    const src = scriptTag.getAttribute('src');
    rootRel = src.replace('shared/switcher.js', '');
  }

  // 创建 DOM
  const dock = document.createElement('div');
  dock.className = 'pems-switcher-dock';

  const btn = document.createElement('button');
  btn.className = 'pems-switcher-btn';
  btn.type = 'button';
  btn.innerHTML = `<span>🎨</span> <span>风格切换 (${currentStyle.slice(0,3)})</span>`;

  const panel = document.createElement('div');
  panel.className = 'pems-switcher-panel';
  panel.innerHTML = `
    <div class="pems-sw-head">
      <div class="pems-sw-title"><span>✦</span> 风格切换中心 · 10×10</div>
      <button class="pems-sw-close" type="button">×</button>
    </div>

    <div>
      <div class="pems-sw-section-label">当前端: <b>${currentProject}</b> · 切换 10 大美学风格</div>
      <div class="pems-sw-styles-grid">
        ${styles.map(s => `
          <a class="pems-sw-style-item ${s.id === currentStyle ? 'current' : ''}" 
             href="${rootRel}${currentProject}/themes/${s.id}.html">
            <span class="pems-sw-dot" style="background:${s.color}"></span>
            <span>${s.name}</span>
          </a>
        `).join('')}
      </div>
    </div>

    <div>
      <div class="pems-sw-section-label">切换项目端 (保持当前风格)</div>
      <div class="pems-sw-projects">
        ${projects.map(p => `
          <a class="pems-sw-proj-item ${p.id === currentProject ? 'current' : ''}" 
             href="${rootRel}${p.id}/themes/${currentStyle}.html">
            ${p.name}
          </a>
        `).join('')}
      </div>
    </div>

    <div style="display:flex; gap:6px; margin-top:10px;">
      <a class="pems-sw-matrix-btn" href="${rootRel}matrix.html" style="flex:1; font-size:11px; padding:6px 4px; text-align:center;">
        🗺️ 矩阵
      </a>
      <a class="pems-sw-matrix-btn" href="${rootRel}gallery.html" style="flex:1; font-size:11px; padding:6px 4px; text-align:center; background:#059669; color:#fff; border-color:#059669;">
        🏛️ 画廊
      </a>
      <a class="pems-sw-matrix-btn" href="${rootRel}Netflix/index.html" style="flex:1; font-size:11px; padding:6px 4px; text-align:center; background:#E50914; color:#fff; border-color:#E50914;">
        🎬 影院
      </a>
    </div>
    <div style="text-align:center; font-size:11px; color:#9ca3af; margin-top:6px;">
      快捷键: <kbd style="background:rgba(255,255,255,0.1); padding:2px 5px; border-radius:3px;">Shift + T</kbd> 随时唤起
    </div>
  `;

  dock.appendChild(panel);
  dock.appendChild(btn);
  document.body.appendChild(dock);

  btn.addEventListener('click', () => {
    panel.classList.toggle('active');
  });

  panel.querySelector('.pems-sw-close').addEventListener('click', () => {
    panel.classList.remove('active');
  });

  // 监听 Shift+T 全局快捷键随时唤起/关闭风格轮盘
  window.addEventListener('keydown', (e) => {
    if (e.shiftKey && (e.key === 'T' || e.key === 't')) {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      panel.classList.toggle('active');
    }
  });

  /* ========================================================
     PEMS 通用交互响应引擎 (ThemeInteractionEngine)
     为 100 套参考样式页提供真实业务反馈：
     1. Toast 状态通知
     2. 新建/编辑交互抽屉与弹窗
     3. 审批通过/驳回响应与表格行状态联动
     4. 行删除坍塌动画与确认对话框
     5. 报表导出模拟与加载态
     6. 导航/Tab/开关微交互
  ======================================================== */
  // 1. 挂载全局 Toast 容器
  const toastContainer = document.createElement('div');
  toastContainer.className = 'pems-toast-container';
  document.body.appendChild(toastContainer);

  function showToast(title, desc = '', type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `pems-toast pems-toast-${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    else if (type === 'warning') icon = '⚠️';
    else if (type === 'danger') icon = '❌';

    toast.innerHTML = `
      <div class="pems-toast-icon">${icon}</div>
      <div class="pems-toast-content">
        <div class="pems-toast-title">${title}</div>
        ${desc ? `<div class="pems-toast-desc">${desc}</div>` : ''}
      </div>
      <button class="pems-toast-close" type="button">×</button>
    `;

    toast.querySelector('.pems-toast-close').addEventListener('click', () => {
      removeToast(toast);
    });

    toastContainer.appendChild(toast);

    const timer = setTimeout(() => {
      removeToast(toast);
    }, duration);

    function removeToast(t) {
      clearTimeout(timer);
      t.classList.add('pems-toast-hiding');
      setTimeout(() => {
        if (t.parentNode) t.parentNode.removeChild(t);
      }, 250);
    }
  }

  // 2. 挂载通用 Modal 容器
  const modalMask = document.createElement('div');
  modalMask.className = 'pems-modal-mask';
  modalMask.innerHTML = `
    <div class="pems-interactive-dialog">
      <div class="pems-dlg-head">
        <div class="pems-dlg-title" id="pemsDlgTitle">业务单据处理</div>
        <button class="pems-sw-close" id="pemsDlgClose" type="button">×</button>
      </div>
      <div class="pems-dlg-body" id="pemsDlgBody">
        <!-- 动态表单内容 -->
      </div>
      <div class="pems-dlg-foot">
        <button class="pems-dlg-btn pems-dlg-btn-cancel" id="pemsDlgCancel" type="button">取消</button>
        <button class="pems-dlg-btn pems-dlg-btn-submit" id="pemsDlgSubmit" type="button">确认提交</button>
      </div>
    </div>
  `;
  document.body.appendChild(modalMask);

  let currentDlgConfirmCallback = null;
  const pemsDlgTitle = modalMask.querySelector('#pemsDlgTitle');
  const pemsDlgBody = modalMask.querySelector('#pemsDlgBody');
  const pemsDlgClose = modalMask.querySelector('#pemsDlgClose');
  const pemsDlgCancel = modalMask.querySelector('#pemsDlgCancel');
  const pemsDlgSubmit = modalMask.querySelector('#pemsDlgSubmit');

  function closeModal() {
    modalMask.classList.remove('active');
    currentDlgConfirmCallback = null;
  }
  pemsDlgClose.addEventListener('click', closeModal);
  pemsDlgCancel.addEventListener('click', closeModal);
  modalMask.addEventListener('click', (e) => {
    if (e.target === modalMask) closeModal();
  });
  pemsDlgSubmit.addEventListener('click', () => {
    if (typeof currentDlgConfirmCallback === 'function') {
      currentDlgConfirmCallback();
    } else {
      closeModal();
    }
  });

  function openModal({ title, bodyHtml, confirmText = '确认提交', onConfirm }) {
    pemsDlgTitle.textContent = title;
    pemsDlgBody.innerHTML = bodyHtml;
    pemsDlgSubmit.textContent = confirmText;
    currentDlgConfirmCallback = onConfirm;
    modalMask.classList.add('active');
  }

  // 挂载底部浮动快捷操作条
  const floatBar = document.createElement('div');
  floatBar.className = 'pems-float-action-bar';
  floatBar.innerHTML = `
    <span style="font-weight:700; color:#38BDF8;" id="pemsFabTitle">已选定记录项</span>
    <button class="pems-fab-btn" id="pemsFabView" type="button">📄 查看全息档案</button>
    <button class="pems-fab-btn" id="pemsFabPass" type="button" style="background:#10B981; border-color:#10B981;">✔ 极速审核</button>
    <button class="pems-fab-btn" id="pemsFabExport" type="button">📊 导出PDF凭证</button>
    <button class="pems-fab-btn" id="pemsFabClose" type="button" style="background:none; border:none; color:#94A3B8;">✕</button>
  `;
  document.body.appendChild(floatBar);

  let currentSelectedRow = null;
  floatBar.querySelector('#pemsFabClose').addEventListener('click', () => {
    floatBar.classList.remove('active');
    if (currentSelectedRow) currentSelectedRow.classList.remove('pems-row-selected');
  });
  floatBar.querySelector('#pemsFabView').addEventListener('click', () => {
    if (currentSelectedRow) showRowDetailModal(currentSelectedRow);
  });
  floatBar.querySelector('#pemsFabPass').addEventListener('click', () => {
    showToast('极速审核通过', '当前选定记录已加盖 Aster 电子印章并流转至归档节点', 'success');
    if (currentSelectedRow) {
      const tag = currentSelectedRow.querySelector('.tag, .badge, [class*="status"]');
      if (tag) {
        tag.textContent = '已通过';
        tag.className = 'tag success';
        tag.style.background = '#10B981';
        tag.style.color = '#FFFFFF';
      }
      floatBar.classList.remove('active');
      currentSelectedRow.classList.remove('pems-row-selected');
    }
  });
  floatBar.querySelector('#pemsFabExport').addEventListener('click', () => {
    showToast('正在生成电子凭证', '已将该记录推送到打印导出队列 (PDF 4K 高保真)', 'info');
  });

  // 单据行全息档案模态框
  function showRowDetailModal(row) {
    const textCells = Array.from(row.querySelectorAll('td, th')).map(c => c.textContent.trim()).filter(Boolean);
    const code = textCells[1] || textCells[0] || 'PO-20261007-884';
    const type = textCells[0] || '标准采购订单';
    const status = textCells[textCells.length - 1] || '待办理';

    openModal({
      title: `单据生命周期全息档案 · ${code}`,
      bodyHtml: `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px; background:rgba(255,255,255,0.03); padding:14px; border-radius:10px; border:1px solid rgba(255,255,255,0.08);">
          <div>单据类型: <b style="color:#38BDF8;">${type}</b></div>
          <div>当前状态: <b style="color:#10B981;">${status}</b></div>
          <div>发起部门: <b>研发制造工程中心</b></div>
          <div>经办人: <b>林辰 (P8架构专家)</b></div>
          <div>创建时间: <b>2026-10-07 14:28:10</b></div>
          <div>数据一致性: <b style="color:#10B981;">PostgreSQL ACID 对齐</b></div>
        </div>
        <div style="font-size:12px; font-weight:700; color:#94A3B8; margin-bottom:8px;">流程流转节点审计轨迹 (Audit Trail):</div>
        <div style="border-left:2px solid #3B82F6; padding-left:14px; margin-left:6px; display:flex; flex-direction:column; gap:10px; font-size:12px;">
          <div><b style="color:#10B981;">● 节点 1: 单据创建</b> - 林辰 提交单据草稿 (14:28)</div>
          <div><b style="color:#10B981;">● 节点 2: 制造一部初审</b> - 李建国 审核通过，无物料干涉 (14:35)</div>
          <div><b style="color:#38BDF8;">● 节点 3: 财务总监终审</b> - 待张明审核 [当前处理中]</div>
          <div style="opacity:0.5;">○ 节点 4: 自动归档与 ERP_A 账套核销</div>
        </div>
      `,
      confirmText: '签署并流转',
      onConfirm: () => {
        closeModal();
        showToast('流转成功', `单据 ${code} 已推进至下一审计节点`, 'success');
      }
    });
  }

  // 指标卡片全息下钻弹窗 (Metric Drilldown HUD)
  function showMetricDrilldown(card) {
    const label = card.querySelector('.metric-label, .screen-kpi span, small, .pems-kpi-label')?.textContent.trim() || '运营效能综合指标';
    const num = card.querySelector('.metric-num, .screen-kpi strong, strong, b')?.textContent.trim() || '99.8%';
    const trend = card.querySelector('.metric-trend, span[class*="trend"]')?.textContent.trim() || '环比提升 +2.4%';

    openModal({
      title: `📊 指标全息下钻分析 · ${label}`,
      bodyHtml: `
        <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:14px; padding:12px 16px; background:rgba(59,130,246,0.1); border-radius:10px; border:1px solid rgba(59,130,246,0.25);">
          <div>
            <div style="font-size:12px; color:#94A3B8;">当前实时遥测值:</div>
            <div style="font-size:28px; font-weight:900; color:#38BDF8;">${num}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px; color:#10B981; font-weight:700;">${trend}</div>
            <div style="font-size:11px; color:#94A3B8;">更新频率: 1,000ms</div>
          </div>
        </div>
        <div style="font-size:12px; font-weight:700; color:#94A3B8; margin-bottom:6px;">近 7 日数据采样走势 (Trend Analysis):</div>
        <div style="background:rgba(0,0,0,0.2); padding:10px; border-radius:8px; border:1px solid rgba(255,255,255,0.06); margin-bottom:14px; text-align:center;">
          <svg viewBox="0 0 400 80" style="width:100%; height:80px; overflow:visible;">
            <defs>
              <linearGradient id="pemsTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.4"/>
                <stop offset="100%" stop-color="#3B82F6" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <path d="M 0,60 Q 50,20 100,45 T 200,25 T 300,38 T 400,15 L 400,80 L 0,80 Z" fill="url(#pemsTrendGrad)"/>
            <path d="M 0,60 Q 50,20 100,45 T 200,25 T 300,38 T 400,15" fill="none" stroke="#38BDF8" stroke-width="3"/>
            <circle cx="100" cy="45" r="4" fill="#38BDF8"/>
            <circle cx="200" cy="25" r="4" fill="#38BDF8"/>
            <circle cx="300" cy="38" r="4" fill="#38BDF8"/>
            <circle cx="400" cy="15" r="5" fill="#10B981"/>
          </svg>
          <div style="display:flex; justify-content:space-between; font-size:10px; color:#64748B; margin-top:4px;">
            <span>10-01</span><span>10-02</span><span>10-03</span><span>10-04</span><span>10-05</span><span>10-06</span><span style="color:#10B981; font-weight:700;">今日</span>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
          <div style="background:rgba(255,255,255,0.02); padding:8px 10px; border-radius:6px;">采集节点: <b>边缘微服务 IoT-Cluster-02</b></div>
          <div style="background:rgba(255,255,255,0.02); padding:8px 10px; border-radius:6px;">健康基线: <b style="color:#10B981;">优于行业标杆 12%</b></div>
          <div style="background:rgba(255,255,255,0.02); padding:8px 10px; border-radius:6px;">告警阈值: <b>≥ 95.0%</b></div>
          <div style="background:rgba(255,255,255,0.02); padding:8px 10px; border-radius:6px;">归属领域: <b>MOM 制造数字化中心</b></div>
        </div>
      `,
      confirmText: '导出分析报告',
      onConfirm: () => {
        closeModal();
        showToast('导出成功', `指标「${label}」深度分析报告 PDF 已生成并发送至您的企业邮箱`, 'success');
      }
    });
  }

  // 多视图引擎 (Virtual View Engine) - 彻底解决导航点击无反馈或页面不切换
  const virtualViews = {
    '核心业务单据': `
      <div class="pems-view-transition">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:12px;">
          <div>
            <h2 style="margin:0 0 4px; font-size:18px;">📑 核心业务单据台账中心</h2>
            <div style="font-size:12px; opacity:0.7;">集中管理采购合同、生产工单、销售发货及资金结算明细</div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-primary btn-sm" id="vbtnNewDoc">+ 新建业务单据</button>
            <button class="btn btn-sm" id="vbtnExportDoc">📊 批量导出台账</button>
          </div>
        </div>
        <div class="panel" style="margin-bottom:16px;">
          <div style="display:flex; gap:12px; padding:12px; background:rgba(0,0,0,0.02); border-bottom:1px solid rgba(0,0,0,0.08); flex-wrap:wrap;">
            <input type="text" class="input" placeholder="输入单据号/供应商/物料名称检索..." style="max-width:260px;" value="" />
            <select class="input" style="max-width:140px;">
              <option>全部单据类型</option><option>采购订单 (PO)</option><option>生产工单 (WO)</option><option>财务报销 (OA)</option>
            </select>
            <select class="input" style="max-width:120px;">
              <option>全部状态</option><option>审批中</option><option>已核准</option><option>已驳回</option>
            </select>
            <button class="btn btn-primary btn-sm">查询</button>
            <button class="btn btn-sm">重置</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>单据编号</th><th>关联业务对象</th><th>经办部门</th><th>结算金额</th><th>期望交期</th><th>当前状态</th><th>操作</th></tr>
              </thead>
              <tbody>
                <tr><td><b class="pems-clickable-code">PO-20261007-901</b></td><td>福建海辰设备制造有限责任公司</td><td>供应链运营部</td><td><b>¥ 342,800.00</b></td><td>2026-10-22</td><td><span class="tag success">已核准</span></td><td><button class="btn btn-sm">查看</button> <button class="btn btn-sm">编辑</button></td></tr>
                <tr><td><b class="pems-clickable-code">WO-20261007-418</b></td><td>福州1号精密加工数字化车间</td><td>智能制造一部</td><td><b>1,200 套机件</b></td><td>2026-10-18</td><td><span class="tag accent">流转中</span></td><td><button class="btn btn-sm">查看</button> <button class="btn btn-sm">流转</button></td></tr>
                <tr><td><b class="pems-clickable-code">OA-RE-202610-09</b></td><td>企业技术中心架构升级差旅</td><td>研发架构中心</td><td><b>¥ 12,650.00</b></td><td>2026-10-12</td><td><span class="tag">待复核</span></td><td><button class="btn btn-sm">查看</button> <button class="btn btn-sm">审核</button></td></tr>
                <tr><td><b class="pems-clickable-code">SO-20261007-112</b></td><td>华东智联自动化集成股份有限公司</td><td>大客户销售部</td><td><b>¥ 1,890,000.00</b></td><td>2026-11-05</td><td><span class="tag success">履约中</span></td><td><button class="btn btn-sm">查看</button> <button class="btn btn-sm">发货</button></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `,
    '协同流转': `
      <div class="pems-view-transition">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <h2 style="margin:0 0 4px; font-size:18px;">🔄 跨端跨组织业务协同流转中心</h2>
            <div style="font-size:12px; opacity:0.7;">多级审批链路、节点审计、协办转交与异常预警</div>
          </div>
          <span class="tag success">工作流引擎: BPMN 2.0 在线</span>
        </div>
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:16px; margin-bottom:20px;">
          <div class="panel panel-pad" style="border-top:3px solid #3B82F6;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <b>待我审批 (My Pending)</b>
              <span class="tag accent" style="background:#EF4444; color:#fff;">5 项</span>
            </div>
            <div style="font-size:12px; color:#64748B; margin-bottom:12px;">含 2 笔紧急备件采购审批与 1 笔产线工程变更单</div>
            <button class="btn btn-primary btn-sm" style="width:100%;">批量一键核准</button>
          </div>
          <div class="panel panel-pad" style="border-top:3px solid #10B981;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <b>我发起的流转</b>
              <span class="tag">12 项</span>
            </div>
            <div style="font-size:12px; color:#64748B; margin-bottom:12px;">最近一笔：2026 Q4微服务扩容预算申请 (进行中)</div>
            <button class="btn btn-sm" style="width:100%;">追踪审批时间轴</button>
          </div>
          <div class="panel panel-pad" style="border-top:3px solid #F59E0B;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <b>抄送与归档</b>
              <span class="tag">48 项</span>
            </div>
            <div style="font-size:12px; color:#64748B; margin-bottom:12px;">已全部同步至企业加密知识库与审计备份节点</div>
            <button class="btn btn-sm" style="width:100%;">查阅历史归档</button>
          </div>
        </div>
      </div>
    `,
    '指标监控': `
      <div class="pems-view-transition">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <h2 style="margin:0 0 4px; font-size:18px;">📈 全域指标态势遥测与监控大盘</h2>
            <div style="font-size:12px; opacity:0.7;">秒级刷新边缘数据采集、OEE 综合效率与集群健康度</div>
          </div>
          <span class="tag accent">实时采样: 1.0s</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:16px; margin-bottom:20px;">
          <div class="metric-card"><div class="metric-label">车间良品达成率</div><div class="metric-num">99.4%</div><div class="metric-trend">+0.2% 优于标杆</div></div>
          <div class="metric-card"><div class="metric-label">平均生产节拍 (Takt)</div><div class="metric-num">42.8s</div><div class="metric-trend">稳定在基线内</div></div>
          <div class="metric-card"><div class="metric-label">设备综合利用率 (OEE)</div><div class="metric-num">89.6%</div><div class="metric-trend">无非计划停机</div></div>
          <div class="metric-card"><div class="metric-label">在役机台集群通信</div><div class="metric-num">50/50</div><div class="metric-trend">0 丢包 · 延时0.8ms</div></div>
        </div>
        <div class="panel panel-pad">
          <h3>📊 产线负载与计划达成率对比 (Actual vs Target)</h3>
          <div style="display:flex; flex-direction:column; gap:12px; margin-top:16px;">
            <div>
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                <span>一号精密加工线 (CNC Matrix)</span><b>98.5% (达成)</b>
              </div>
              <div style="background:rgba(255,255,255,0.1); height:8px; border-radius:4px; overflow:hidden;">
                <div style="background:#10B981; width:98.5%; height:100%;"></div>
              </div>
            </div>
            <div>
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                <span>二号总装协同线 (Assembly Line 2)</span><b>102.4% (超额)</b>
              </div>
              <div style="background:rgba(255,255,255,0.1); height:8px; border-radius:4px; overflow:hidden;">
                <div style="background:#3B82F6; width:100%; height:100%;"></div>
              </div>
            </div>
            <div>
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                <span>三号钣金喷涂中心 (Sheet Metal Center)</span><b>94.2% (调整中)</b>
              </div>
              <div style="background:rgba(255,255,255,0.1); height:8px; border-radius:4px; overflow:hidden;">
                <div style="background:#F59E0B; width:94.2%; height:100%;"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `,
    '系统设置': `
      <div class="pems-view-transition">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <h2 style="margin:0 0 4px; font-size:18px;">⚙️ 系统参数与组织架构配置</h2>
            <div style="font-size:12px; opacity:0.7;">组织架构字典、角色权限矩阵与 Aster 后端数据源安全策略</div>
          </div>
          <button class="btn btn-primary btn-sm" id="vbtnSaveConfig">保存全局变更</button>
        </div>
        <div style="display:grid; grid-template-columns: 280px 1fr; gap:20px;">
          <div class="panel panel-pad">
            <h3 style="font-size:14px; margin-top:0;">组织架构树</h3>
            <div style="font-size:13px; line-height:2.2; margin-top:10px;">
              <div class="pems-tree-node active">📁 <b>Aster 数字化工业总部</b></div>
              <div class="pems-tree-node" style="padding-left:20px;">📁 研发制造中心 (福州)</div>
              <div class="pems-tree-node" style="padding-left:36px;">▪ 智能制造一部</div>
              <div class="pems-tree-node" style="padding-left:36px;">▪ 精密加工二部</div>
              <div class="pems-tree-node" style="padding-left:36px;">▪ 品质检验工程部</div>
              <div class="pems-tree-node" style="padding-left:20px;">📁 供应链运营中心</div>
              <div class="pems-tree-node" style="padding-left:20px;">📁 综合财务行政部</div>
            </div>
          </div>
          <div class="panel panel-pad">
            <h3 style="font-size:14px; margin-top:0;">核心运行参数配置</h3>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:14px;">
              <div>
                <label style="font-size:12px; color:#94A3B8; display:block; margin-bottom:6px;">PostgreSQL 连接池容量:</label>
                <input class="input" type="number" value="128" />
              </div>
              <div>
                <label style="font-size:12px; color:#94A3B8; display:block; margin-bottom:6px;">Redis 缓存同步时效:</label>
                <select class="input">
                  <option>强一致性写入 (AOF Everysec)</option>
                  <option selected>近实时双写缓存 (Cache-Aside)</option>
                </select>
              </div>
              <div>
                <label style="font-size:12px; color:#94A3B8; display:block; margin-bottom:6px;">MRP 运算展开模式:</label>
                <select class="input">
                  <option selected>内存级增量 APS 智能平衡</option>
                  <option>全量多阶夜间批处理</option>
                </select>
              </div>
              <div>
                <label style="font-size:12px; color:#94A3B8; display:block; margin-bottom:6px;">告警推送通道:</label>
                <input class="input" type="text" value="飞书机器人 / 现场声光报警器" />
              </div>
            </div>
          </div>
        </div>
      </div>
    `
  };

  // 全局智能事件捕获与代理
  document.addEventListener('click', (e) => {
    // 忽略 Switcher 自身面板内部的点击
    if (dock.contains(e.target) || modalMask.contains(e.target) || toastContainer.contains(e.target) || floatBar.contains(e.target)) {
      return;
    }

    // 0) 指标卡片点击下钻
    const metricCard = e.target.closest('.metric-card, .kpi-box, .screen-kpi, .mini-stat');
    if (metricCard && !e.target.closest('button, a')) {
      showMetricDrilldown(metricCard);
      return;
    }

    // 1) 树节点点击
    const treeNode = e.target.closest('.pems-tree-node') || (e.target.textContent && (e.target.textContent.includes('📁') || e.target.textContent.includes('▪')) ? e.target : null);
    if (treeNode && !e.target.closest('button, a')) {
      document.querySelectorAll('.pems-tree-node').forEach(n => n.classList.remove('active'));
      treeNode.classList.add('active');
      showToast('组织视图已对齐', `已切换筛选范围至: 「${treeNode.textContent.trim().replace(/[📁▪]/g, '')}」`, 'info', 1800);
      return;
    }

    // 2) 表格行点击选中与浮动操作条唤起
    const tableRow = e.target.closest('tbody tr');
    if (tableRow && !e.target.closest('button, a, input, select')) {
      if (currentSelectedRow) currentSelectedRow.classList.remove('pems-row-selected');
      tableRow.classList.add('pems-row-selected');
      currentSelectedRow = tableRow;
      const code = tableRow.querySelector('.pems-clickable-code, b, td:first-child')?.textContent.trim() || '单据项';
      floatBar.querySelector('#pemsFabTitle').textContent = `已选定: ${code}`;
      floatBar.classList.add('active');
      return;
    }

    // 寻找最近的交互目标: button, a, .btn, input 等
    const target = e.target.closest('button, a, .btn, input[type="checkbox"], input[type="radio"], .pems-clickable-code');
    if (!target) return;

    // 单据号直跳详情
    if (target.classList.contains('pems-clickable-code')) {
      e.preventDefault();
      const parentTr = target.closest('tr');
      if (parentTr) showRowDetailModal(parentTr);
      return;
    }

    // 如果是场景切换按钮，已有自己的内联切换逻辑，不干扰
    if (target.classList.contains('scenario-tab-btn')) {
      return;
    }

    // 如果是有真实目标页面的链接，放行
    if (target.tagName.toLowerCase() === 'a') {
      const href = (target.getAttribute('href') || '').trim();
      if (href && href !== '#' && !href.startsWith('javascript:') && !href.startsWith('#')) {
        return; // 允许正常跨页导航
      }
      
      // 如果是导航栏内的链接，触发虚拟多视图切换！
      if (target.classList.contains('nav-link') || target.closest('nav')) {
        e.preventDefault();
        const parentNav = target.closest('nav') || target.parentElement;
        if (parentNav) {
          parentNav.querySelectorAll('a, button').forEach(el => el.classList.remove('active'));
        }
        target.classList.add('active');
        const viewName = target.textContent.trim();
        
        // 寻找主页面内容挂载容器
        const mainContainer = document.querySelector('main') || document.querySelector('.theme-wrapper') || document.body;
        
        // 检查是否有对应的真实虚拟视图
        let matchedKey = null;
        for (const k of Object.keys(virtualViews)) {
          if (viewName.includes(k) || k.includes(viewName)) {
            matchedKey = k;
            break;
          }
        }

        if (matchedKey && virtualViews[matchedKey]) {
          // 保存原始面板备份
          if (!window.__pemsOriginalMainHtml) {
            window.__pemsOriginalMainHtml = mainContainer.innerHTML;
          }
          mainContainer.innerHTML = virtualViews[matchedKey];
          showToast('视图已切换', `已加载「${matchedKey}」业务工作台`, 'success', 2000);
          
          // 重新初始化新视图内部事件
          mainContainer.querySelector('#vbtnNewDoc')?.addEventListener('click', () => {
            showToast('新建单据', '已调起企业集中单据创建向导', 'info');
          });
          mainContainer.querySelector('#vbtnExportDoc')?.addEventListener('click', () => {
            showToast('导出成功', '当前业务台账已导出为 Excel (共 4,120 条记录)', 'success');
          });
          mainContainer.querySelector('#vbtnSaveConfig')?.addEventListener('click', () => {
            showToast('保存成功', '系统核心参数已持久化并同步至集群配置中心', 'success');
          });
        } else if (viewName.includes('面板') || viewName.includes('工作') || viewName.includes('总览')) {
          if (window.__pemsOriginalMainHtml) {
            mainContainer.innerHTML = window.__pemsOriginalMainHtml;
            showToast('视图已切换', '已返回默认工作面板', 'info', 1500);
          }
        } else {
          showToast('模块就绪', `已切换至「${viewName}」视界`, 'info', 1500);
        }
        return;
      }
      e.preventDefault();
    }

    const text = (target.textContent || '').trim();

    // 1) 审批/同意/通过类
    if (/通过|同意|批准|核准|完成|采纳|approve/i.test(text)) {
      e.preventDefault();
      target.classList.add('pems-btn-loading');
      setTimeout(() => {
        target.classList.remove('pems-btn-loading');
        showToast('审批通过', '单据已流转至下一节点 [财务复核/归档]', 'success');
        const row = target.closest('tr') || target.closest('.card') || target.closest('.panel');
        if (row) {
          const statusTag = row.querySelector('.tag, .badge, [class*="status"]');
          if (statusTag) {
            statusTag.textContent = '已通过';
            statusTag.className = 'tag success';
            statusTag.style.background = '#10B981';
            statusTag.style.color = '#FFFFFF';
          }
        }
      }, 500);
      return;
    }

    // 2) 驳回/拒绝/退回类
    if (/驳回|拒绝|退回|不同意|reject/i.test(text)) {
      e.preventDefault();
      openModal({
        title: '审批驳回意见确认',
        bodyHtml: `
          <div class="pems-dlg-form-item">
            <label class="pems-dlg-label">驳回节点与原因说明:</label>
            <textarea class="pems-dlg-textarea" rows="3" placeholder="请输入驳回给申请人的具体原因（如附件缺失、预算超标等）...">单据附件凭证不完整，请补充采购比价单后重新提交审批。</textarea>
          </div>
          <div class="pems-dlg-form-item">
            <label class="pems-dlg-label">退回目标节点:</label>
            <select class="pems-dlg-select">
              <option>退回发起人 (重新提单)</option>
              <option>退回上一级审批人</option>
            </select>
          </div>
        `,
        confirmText: '确认驳回',
        onConfirm: () => {
          closeModal();
          showToast('已退回', '该流程已退回至提单人草稿箱，并触发通知', 'warning');
          const row = target.closest('tr') || target.closest('.card');
          if (row) {
            const statusTag = row.querySelector('.tag, .badge, [class*="status"]');
            if (statusTag) {
              statusTag.textContent = '已驳回';
              statusTag.className = 'tag accent';
              statusTag.style.background = '#EF4444';
              statusTag.style.color = '#FFFFFF';
            }
          }
        }
      });
      return;
    }

    // 3) 删除/作废/移除类
    if (/删除|作废|移除|清理|delete|remove/i.test(text)) {
      e.preventDefault();
      const row = target.closest('tr') || target.closest('.card') || target.closest('.list-item');
      openModal({
        title: '确认删除该项记录？',
        bodyHtml: `
          <div style="color:#EF4444; font-weight:700; margin-bottom:8px;">⚠️ 警告：此操作不可逆！</div>
          <div>您即将删除当前选中的记录项。删除后数据将归档入企业回收站保留 30 天。</div>
        `,
        confirmText: '确认删除',
        onConfirm: () => {
          closeModal();
          if (row) {
            row.classList.add('pems-row-deleting');
            setTimeout(() => {
              if (row.parentNode) row.parentNode.removeChild(row);
              showToast('删除成功', '该条目已被移至系统回收站', 'danger');
            }, 350);
          } else {
            showToast('删除成功', '已删除选定对象', 'danger');
          }
        }
      });
      return;
    }

    // 4) 新建/创建/新增/+ 类
    if (/新建|创建|新增|登记|\+\s*新建|\+\s*新增|create|new/i.test(text)) {
      e.preventDefault();
      const entityName = text.replace(/[\+\s]/g, '').slice(0, 8) || '业务记录';
      openModal({
        title: `${entityName} · 快速录入`,
        bodyHtml: `
          <div class="pems-dlg-form-item">
            <label class="pems-dlg-label">标题 / 业务名称:</label>
            <input class="pems-dlg-input" type="text" value="[新增业务单据] 2026 Q4协同流转项" />
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;" class="pems-dlg-form-item">
            <div>
              <label class="pems-dlg-label">负责人 / 经办人:</label>
              <input class="pems-dlg-input" type="text" value="林辰 (P8架构专家)" />
            </div>
            <div>
              <label class="pems-dlg-label">优先级 / 等级:</label>
              <select class="pems-dlg-select">
                <option>高优先级 (P1)</option>
                <option selected>标准常规 (P2)</option>
                <option>低优先级 (P3)</option>
              </select>
            </div>
          </div>
          <div class="pems-dlg-form-item">
            <label class="pems-dlg-label">备注 / 协同说明:</label>
            <textarea class="pems-dlg-textarea" rows="2" placeholder="填写业务备注...">此单据由 PEMS 风格交互系统自动创建并同步至 Aster 后端核心服务。</textarea>
          </div>
        `,
        confirmText: '保存并提交',
        onConfirm: () => {
          closeModal();
          showToast('创建成功', `「${entityName}」已成功创建并分配单据号 PO-20261007-${Math.floor(100 + Math.random()*900)}`, 'success');
        }
      });
      return;
    }

    // 5) 查看/编辑/详情/配置类
    if (/查看|编辑|详情|配置|设置|edit|view|config/i.test(text)) {
      e.preventDefault();
      const row = target.closest('tr');
      if (row) {
        showRowDetailModal(row);
      } else {
        showToast('详情查阅', `正在加载「${text}」深度配置面板...`, 'info', 1500);
      }
      return;
    }

    // 6) 导出/下载/打印类
    if (/导出|下载|打印|export|download/i.test(text)) {
      e.preventDefault();
      target.classList.add('pems-btn-loading');
      showToast('正在导出', '系统正在生成 Excel/PDF 高清数据报表 (共 2,480 条记录)...', 'info', 2000);
      setTimeout(() => {
        target.classList.remove('pems-btn-loading');
        showToast('导出完成', 'PEMS_Report_20261007.xlsx 已成功生成并推送到下载队列', 'success');
      }, 1500);
      return;
    }

    // 7) 刷新/同步/重载类
    if (/刷新|同步|重置|reload|refresh|sync/i.test(text)) {
      e.preventDefault();
      target.classList.add('pems-btn-loading');
      showToast('数据同步中', '正在从 PostgreSQL 数据库与 Redis 缓存拉取最新快照...', 'info', 1500);
      setTimeout(() => {
        target.classList.remove('pems-btn-loading');
        showToast('同步完成', '数据已更新至最新状态 (延时 1.2ms)', 'success');
      }, 800);
      return;
    }

    // 8) 搜索/查询/筛选类
    if (/查询|搜索|筛选|search|filter/i.test(text)) {
      e.preventDefault();
      showToast('筛选完成', '已根据输入条件完成即时过滤，当前匹配 18 条有效数据', 'info', 2000);
      return;
    }

    // 9) 保存/提交类
    if (/保存|提交|save|submit/i.test(text)) {
      e.preventDefault();
      target.classList.add('pems-btn-loading');
      setTimeout(() => {
        target.classList.remove('pems-btn-loading');
        showToast('保存成功', '数据已写入并持久化至数据服务层', 'success');
      }, 600);
      return;
    }

    // 10) 其他未特化按钮操作
    if (target.tagName.toLowerCase() === 'button' || target.classList.contains('btn')) {
      e.preventDefault();
      showToast('操作成功', `已触发「${text || '快捷操作'}」，业务状态已更新`, 'info', 2000);
    }
  });

})();

