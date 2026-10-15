# -*- coding: utf-8 -*-
"""
生成 PEMS 全域高价值企业级核心业务页面扩展集 (精确路径与统一设计规范版本)
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static"

# ==================== 1. AdminWeb 页面 ====================

def make_admin_page(filename, title, eyebrow, heading, desc, active_name, inner_content):
    sidebar_items = [
        ("../index.html", "总览", "ERP / 供应链"),
        ("master-data.html", "基础物料", "ERP / 供应链"),
        ("order-detail.html", "业务单据", "ERP / 供应链"),
        ("workflow.html", "流程办理", "ERP / 供应链"),
        
        ("users-permissions.html", "组织与权限", "运营与治理"),
        ("tenant-management.html", "SaaS多租户", "运营与治理"),
        ("api-tokens.html", "API开放密钥", "运营与治理"),
        ("mall-ops.html", "商城运营", "运营与治理"),
        ("content-audit.html", "内容风控", "运营与治理"),
        ("notification-center.html", "消息与告警", "运营与治理"),
        ("reports.html", "经营报表", "运营与治理"),
        ("system-logs.html", "审计与日志", "运营与治理")
    ]
    
    # 构造侧边栏
    side_html = """
    <aside class="admin-side">
      <a class="aster-brand" href="../index.html">
        <span class="aster-mark">a</span>
        <span><strong>Aster Admin</strong><small>管理与运营中台</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label">ERP / 供应链</div>
        <a class="nav-item {act_index}" href="../index.html"><i class="nav-dot"></i><span>总览</span></a>
        <a class="nav-item {act_master}" href="master-data.html"><i class="nav-dot"></i><span>基础物料</span></a>
        <a class="nav-item {act_order}" href="order-detail.html"><i class="nav-dot"></i><span>业务单据</span></a>
        <a class="nav-item {act_workflow}" href="workflow.html"><i class="nav-dot"></i><span>流程办理</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">运营与治理</div>
        <a class="nav-item {act_rbac}" href="users-permissions.html"><i class="nav-dot"></i><span>组织与权限</span></a>
        <a class="nav-item {act_tenant}" href="tenant-management.html"><i class="nav-dot"></i><span>SaaS多租户</span></a>
        <a class="nav-item {act_tokens}" href="api-tokens.html"><i class="nav-dot"></i><span>API开放密钥</span></a>
        <a class="nav-item {act_mall}" href="mall-ops.html"><i class="nav-dot"></i><span>商城运营</span></a>
        <a class="nav-item {act_audit}" href="content-audit.html"><i class="nav-dot"></i><span>内容风控</span></a>
        <a class="nav-item {act_notif}" href="notification-center.html"><i class="nav-dot"></i><span>消息与告警</span></a>
        <a class="nav-item {act_reports}" href="reports.html"><i class="nav-dot"></i><span>经营报表</span></a>
        <a class="nav-item {act_logs}" href="system-logs.html"><i class="nav-dot"></i><span>审计与日志</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">快速跳转</div>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏</span></a>
        <a class="nav-item" href="../../Netflix/index.html"><i class="nav-dot"></i><span>🎬 Netflix影院</span></a>
      </div>
    </aside>
    """.replace("{act_" + active_name + "}", "active")
    
    # 清理其他占位
    for tag in ["index", "master", "order", "workflow", "rbac", "tenant", "tokens", "mall", "audit", "notif", "reports", "logs"]:
        side_html = side_html.replace("{act_" + tag + "}", "")

    full_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title} · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_html}
  <header class="admin-top">
    <span class="tag">福州总部核心集群</span>
    <span class="tag accent">PostgreSQL · aster</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>切换<span data-theme-label>深色</span></button>
    <div class="avatar" title="当前登录：系统超管 辉">辉</div>
  </header>
  
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">{title}</a>
  </nav>

  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">{eyebrow}</div>
        <h1>{heading}</h1>
        <p>{desc}</p>
      </div>
    </div>
    {inner_content}
  </main>
</div>
<script src="../../shared/switcher.js"></script>
<script src="../../shared/aster.js"></script>
</body>
</html>"""
    out_path = os.path.join(BASE_DIR, "AdminWeb", "pages", filename)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(full_html)

# 1.1 SaaS 多租户管理
def gen_admin_tenant():
    inner = """
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div style="display:flex; gap:10px;">
          <input type="text" class="input" placeholder="按租户名称/编码/域名模糊搜索..." style="width:260px;">
          <select class="input" style="width:140px;">
            <option>全部隔离级别</option>
            <option>独立物理库 (DB)</option>
            <option>独立 Schema</option>
            <option>共享字段隔离 (RLS)</option>
          </select>
          <button class="btn primary" onclick="AsterUI.toast('已过滤匹配租户 128 家', 'info')">查询</button>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn secondary" onclick="AsterUI.openDrawer('新建租户', '<div style=\\'display:flex; flex-direction:column; gap:12px;\\'><label>租户全称: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'无锡工业微电机试验基地\\'></label><label>租户Schema: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'tenant_wx_motor\\'></label><label>配额 QPS: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'3000\\'></label></div>')">+ 新增租户</button>
          <button class="btn primary" onclick="AsterUI.toast('已下发最新租户路由至全网网关与负载均衡', 'success')">⚡ 同步路由表</button>
        </div>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>租户编码</th>
            <th>企业全称</th>
            <th>隔离模式</th>
            <th>数据源节点与连接池</th>
            <th>用户数 / 配额</th>
            <th>峰值 TPS</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>tenant_aster_core</code></td>
            <td><strong>Aster 核心智能制造基地</strong></td>
            <td><span class="tag accent">独立物理库 (DB)</span></td>
            <td><code>pg-master-01.internal:5432/aster_core (42/500)</code></td>
            <td>2,840 / 5,000</td>
            <td>10,000 QPS</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常运行</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('已拉取物理集群健康度', 'info')">监控</button>
              <button class="btn small" onclick="AsterUI.toast('配额策略已调优', 'success')">配额</button>
            </td>
          </tr>
          <tr>
            <td><code>tenant_sz_sensor</code></td>
            <td><strong>苏州传感器精密电子有限责任公司</strong></td>
            <td><span class="tag">独立 Schema</span></td>
            <td><code>pg-shared-cluster.internal:5432/sz_sensor (12/100)</code></td>
            <td>450 / 1,000</td>
            <td>3,000 QPS</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常运行</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('已拉取监控', 'info')">监控</button>
              <button class="btn small" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
            </td>
          </tr>
          <tr>
            <td><code>tenant_nb_pneumatic</code></td>
            <td><strong>宁波气动工控产业联合体</strong></td>
            <td><span class="tag">独立 Schema</span></td>
            <td><code>pg-shared-cluster.internal:5432/nb_pneumatic (8/100)</code></td>
            <td>320 / 500</td>
            <td>2,000 QPS</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常运行</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('监控就绪', 'info')">监控</button>
              <button class="btn small" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
            </td>
          </tr>
          <tr>
            <td><code>tenant_wh_laser</code></td>
            <td><strong>武汉光谷大族激光系统集成</strong></td>
            <td><span class="tag" style="background:#fef3c7; color:#b45309;">共享字段隔离 (RLS)</span></td>
            <td><code>pg-public-pool.internal:5432/aster_public (15/200)</code></td>
            <td>85 / 100</td>
            <td>800 QPS</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常运行</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('监控就绪', 'info')">监控</button>
              <button class="btn small" onclick="AsterUI.toast('升级为独立Schema已提交', 'success')">升配</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_admin_page("tenant-management.html", "SaaS 多租户管理", "Multi-Tenancy Isolation", "SaaS 多租户隔离与资源管控", "按企业租户分库分表或行级隔离，保障严格数据边界与动态流量限额。", "tenant", inner)

# 1.2 API 开放密钥
def gen_admin_tokens():
    inner = """
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; gap:10px;">
          <input type="text" class="input" placeholder="输入客户端 AppName 或 ClientId..." style="width:280px;">
          <button class="btn primary" onclick="AsterUI.toast('查询完成', 'info')">筛选</button>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn secondary" onclick="AsterUI.openDrawer('生成开发者密钥', '<div style=\\'display:flex; flex-direction:column; gap:12px;\\'><label>集成应用名: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'ERP-SAP-Sync-Daemon\\'></label><label>授权范围: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'aster.erp.purchase:read aster.erp.inventory:write\\'></label><label>IP白名单: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'10.200.14.0/24\\'></label></div>')">+ 生成新 API Key</button>
          <button class="btn primary" onclick="AsterUI.toast('已下发全网 CRL 证书与密钥撤销清单', 'success')">🔄 刷新 CRL 撤销表</button>
        </div>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>客户端 Client ID</th>
            <th>集成应用名称</th>
            <th>权限范围 (Scopes)</th>
            <th>IP 白名单网段</th>
            <th>到期时间</th>
            <th>今日请求量</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>ak_live_79a2f180be14</code></td>
            <td><strong>SAP S/4HANA 生产制造直连总线</strong></td>
            <td><span class="tag accent">erp:read, erp:write, mes:sync</span></td>
            <td><code>10.200.14.0/24</code></td>
            <td>2027-01-15</td>
            <td>1,420,890 次</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常轮换中</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('密钥已在安全信道轮换', 'success')">轮换</button>
              <button class="btn small" onclick="AsterUI.toast('已重置速率限制计数器', 'info')">限流</button>
            </td>
          </tr>
          <tr>
            <td><code>ak_live_38d9a04cb991</code></td>
            <td><strong>顺丰智能供应链快递物流路由</strong></td>
            <td><span class="tag">logistics:trace, asn:notify</span></td>
            <td><code>116.228.89.12/32</code></td>
            <td>2026-12-31</td>
            <td>482,100 次</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常生效</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('密钥准备轮换', 'info')">轮换</button>
            </td>
          </tr>
          <tr>
            <td><code>ak_live_21bf90e8a7c2</code></td>
            <td><strong>金税四期数电发票直连开票网关</strong></td>
            <td><span class="tag accent">finance:invoice, tax:submit</span></td>
            <td><code>120.245.10.88/32</code></td>
            <td>2026-11-20</td>
            <td>19,450 次</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">正常生效</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('发票网关握手正常', 'success')">测试</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_admin_page("api-tokens.html", "API 开放密钥", "Open Platform & Credentials", "API 开放平台凭证与 Webhook 管控", "OAuth2.0 客户端密钥颁发、权限范围裁决、调用限流与双向数字证书绑定。", "tokens", inner)

# 1.3 告警通知中心
def gen_admin_notif():
    inner = """
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; gap:10px;">
          <input type="text" class="input" placeholder="按告警摘要或 TraceId 查询..." style="width:280px;">
          <button class="btn primary" onclick="AsterUI.toast('过滤完成', 'info')">查询</button>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn secondary" onclick="AsterUI.openDrawer('配置触达规则', '<div style=\\'display:flex; flex-direction:column; gap:12px;\\'><label>规则名称: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'PostgreSQL 连接池高水位\\'></label><label>阈值条件: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'pool_active_percent > 85%\\'></label><label>通知渠道: 企业微信、钉钉机器人</label></div>')">+ 新增告警规则</button>
          <button class="btn primary" onclick="AsterUI.toast('已下发测试消息卡片至钉钉运维群', 'success')">🔔 测试触达通道</button>
        </div>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>级别</th>
            <th>事件来源</th>
            <th>告警摘要与 TraceId</th>
            <th>触达渠道</th>
            <th>发生时间</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="tag" style="background:#fef3c7; color:#b45309;">P3 警告</span></td>
            <td><code>PostgreSQL-Master-01</code></td>
            <td>连接池占用突破 82% (活动连接 410/500) <br><small style="color:#888;">TraceId: 8903a2c4-d5d5-4cf4-b867-574f308157fd</small></td>
            <td>钉钉工单群, 运维邮件</td>
            <td>16:42:10</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">已自动恢复</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('查看 TraceId 调用链全景', 'info')">链路详情</button>
            </td>
          </tr>
          <tr>
            <td><span class="tag">P4 提示</span></td>
            <td><code>ERP-MRP-Worker</code></td>
            <td>周度物料需求批量计算任务结束，耗时 48.2s，产出建议 1,840 条</td>
            <td>企业微信群</td>
            <td>16:17:22</td>
            <td><span class="tag">已归档</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('查看 MRP 运算报表', 'info')">报告</button>
            </td>
          </tr>
          <tr>
            <td><span class="tag">P4 提示</span></td>
            <td><code>Audit-Security</code></td>
            <td>用户 [chen.lei] 成功轮换了 SAP 直连集成 API 凭证</td>
            <td>日志审计中心</td>
            <td>15:50:00</td>
            <td><span class="tag">已审计</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('合规审计通过', 'success')">凭单</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_admin_page("notification-center.html", "消息与告警", "Message & Alert Routing", "消息触达通道与系统告警中心", "钉钉、企业微信、邮件多通道冗余触达，自动告警收敛抑制与故障回溯。", "notif", inner)


# ==================== 2. PartnerPortal 供应商协同 ====================

def make_partner_page(filename, title, heading, desc, active_name, inner_content):
    side_html = """
    <aside class="admin-side">
      <a class="aster-brand" href="../index.html">
        <span class="aster-mark" style="background:#2563eb;">S</span>
        <span><strong>Partner Portal</strong><small>供应商协同服务网</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label">业务协同</div>
        <a class="nav-item {act_rfq}" href="rfq.html"><i class="nav-dot"></i><span>寻价与报价单 (RFQ)</span></a>
        <a class="nav-item {act_po}" href="po.html"><i class="nav-dot"></i><span>采购订单确认</span></a>
        <a class="nav-item {act_asn}" href="asn-shipping.html"><i class="nav-dot"></i><span>发货通知单 (ASN)</span></a>
        <a class="nav-item {act_bidding}" href="bidding.html"><i class="nav-dot"></i><span>招投标与电子竞价</span></a>
        <a class="nav-item {act_finance}" href="finance.html"><i class="nav-dot"></i><span>财务对账与开票</span></a>
        <a class="nav-item {act_settle}" href="finance-settlement.html"><i class="nav-dot"></i><span>数电发票直连结算</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">质量与合规准入</div>
        <a class="nav-item {act_quality}" href="quality-reports.html"><i class="nav-dot"></i><span>来料质检与8D整改</span></a>
        <a class="nav-item {act_certs}" href="certificates.html"><i class="nav-dot"></i><span>企业资质证照</span></a>
        <a class="nav-item {act_contracts}" href="contracts.html"><i class="nav-dot"></i><span>采购框架合同</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">多端导航</div>
        <a class="nav-item" href="../../AdminWeb/index.html"><i class="nav-dot"></i><span>AdminWeb 中台</span></a>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏总控</span></a>
        <a class="nav-item" href="../../Netflix/index.html"><i class="nav-dot"></i><span>🎬 Netflix 影院</span></a>
      </div>
    </aside>
    """.replace("{act_" + active_name + "}", "active")
    
    for tag in ["rfq", "po", "asn", "bidding", "finance", "settle", "quality", "certs", "contracts"]:
        side_html = side_html.replace("{act_" + tag + "}", "")

    full_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title} · 供应商协同门户</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_html}
  <header class="admin-top">
    <span class="tag">苏州德尔精密模具有限公司 (VND-8820)</span>
    <span class="tag accent">星级：AAAA 战略伙伴</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>切换<span data-theme-label>深色</span></button>
    <div class="avatar" title="供方代表：李经理">李</div>
  </header>
  
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">协同首页</a>
    <a class="work-tab active">{title}</a>
  </nav>

  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Supplier Collaboration & Sourcing</div>
        <h1>{heading}</h1>
        <p>{desc}</p>
      </div>
    </div>
    {inner_content}
  </main>
</div>
<script src="../../shared/switcher.js"></script>
<script src="../../shared/aster.js"></script>
</body>
</html>"""
    out_path = os.path.join(BASE_DIR, "PartnerPortal", "pages", filename)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(full_html)

def gen_partner_bidding():
    inner = """
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; gap:10px;">
          <input type="text" class="input" placeholder="输入标段编号或物资品名..." style="width:260px;">
          <button class="btn primary" onclick="AsterUI.toast('标段检索完毕', 'info')">搜索标段</button>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn secondary" onclick="AsterUI.openDrawer('密封投标报价递交', '<div style=\\'display:flex; flex-direction:column; gap:12px;\\'><label>标段编号: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'BID-2026-Q4-089 (CNC五轴加工中心精密主轴)\\' readonly></label><label>投标总报价 (含税): <input class=\\'input\\' style=\\'width:100%;\\' value=\\'￥ 2,850,000.00\\'></label><label>首期交期保障: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'15 个日历天\\'></label></div>')">📝 参与密封竞标</button>
          <button class="btn primary" onclick="AsterUI.toast('已同步最新的实时竞价倒计时大厅', 'success')">⏱️ 刷新大厅时钟</button>
        </div>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>标段编号</th>
            <th>标的物资说明</th>
            <th>采购品类</th>
            <th>预算上限</th>
            <th>竞标模式</th>
            <th>剩余截止时间</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>BID-2026-Q4-089</code></td>
            <td><strong>CNC 五轴立式精密数控加工中心 主轴轴承 300 套</strong></td>
            <td>机械精密件</td>
            <td>￥ 3,200,000.00</td>
            <td><span class="tag accent">密封递交 + 现场二次竞价</span></td>
            <td><span style="color:#ef4444; font-weight:bold;">2天 14小时 30分</span></td>
            <td><span class="tag" style="background:#fef3c7; color:#b45309;">投标受理中</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('标书文件下载成功', 'success')">标书下载</button>
              <button class="btn small" onclick="AsterUI.toast('已进入密封投标室', 'info')">投标</button>
            </td>
          </tr>
          <tr>
            <td><code>BID-2026-Q4-092</code></td>
            <td><strong>工业级光伏逆变器主控芯片 50,000 片</strong></td>
            <td>半导体元器件</td>
            <td>￥ 12,500,000.00</td>
            <td><span class="tag">线上实时逆向竞价</span></td>
            <td>5天 08小时</td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">准入预审通过</span></td>
            <td>
              <button class="btn small" onclick="AsterUI.toast('查看标书要求', 'info')">查看</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_partner_page("bidding.html", "招投标与电子竞价", "电子招投标与多轮逆向竞价大厅", "企业采购标段在线公开招标、双向CA证书加密投标与荷兰式逆向竞价拍卖。", "bidding", inner)

def gen_partner_settle():
    inner = """
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; gap:10px;">
          <input type="text" class="input" placeholder="输入入库单号 GR 或采购单 PO..." style="width:260px;">
          <button class="btn primary" onclick="AsterUI.toast('单据检索完毕', 'info')">查询</button>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn secondary" onclick="AsterUI.toast('已导出对账单 Excel', 'success')">📥 导出对账单</button>
          <button class="btn primary" onclick="AsterUI.openDrawer('申请合并开票', '<div style=\\'display:flex; flex-direction:column; gap:12px;\\'><label>勾选结算总额: <input class=\\'input\\' style=\\'width:100%;\\' value=\\'￥ 1,284,500.00\\' readonly></label><label>数电发票类型: <select class=\\'input\\' style=\\'width:100%;\\'><option>增值税专用发票 (电子)</option><option>增值税普通发票 (电子)</option></select></label></div>')">🧾 申请合并开票</button>
        </div>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th style="width:40px;"><input type="checkbox" checked></th>
            <th>入库验收单号</th>
            <th>关联采购单 (PO)</th>
            <th>物料名称与技术规范</th>
            <th>验收数量</th>
            <th>含税单价</th>
            <th>应结金额</th>
            <th>质检状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><input type="checkbox" checked></td>
            <td><code>GR-20261005-0012</code></td>
            <td><code>PO-20260920-881</code></td>
            <td><strong>工业伺服驱动板卡 Rev-C</strong></td>
            <td>500 套</td>
            <td>￥ 1,200.00</td>
            <td><strong>￥ 600,000.00</strong></td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">IQC合格</span></td>
            <td><button class="btn small" onclick="AsterUI.toast('已打开入库质检详情单', 'info')">详情</button></td>
          </tr>
          <tr>
            <td><input type="checkbox" checked></td>
            <td><code>GR-20261006-0034</code></td>
            <td><code>PO-20260928-912</code></td>
            <td><strong>高精度光电旋转编码器</strong></td>
            <td>1,000 件</td>
            <td>￥ 380.00</td>
            <td><strong>￥ 380,000.00</strong></td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">IQC合格</span></td>
            <td><button class="btn small" onclick="AsterUI.toast('已打开入库质检详情单', 'info')">详情</button></td>
          </tr>
          <tr>
            <td><input type="checkbox" checked></td>
            <td><code>GR-20261007-0003</code></td>
            <td><code>PO-20261001-945</code></td>
            <td><strong>高强度屏蔽信号线缆 (50m)</strong></td>
            <td>2,500 卷</td>
            <td>￥ 121.80</td>
            <td><strong>￥ 304,500.00</strong></td>
            <td><span class="tag" style="background:#dcfce7; color:#15803d;">入良品库</span></td>
            <td><button class="btn small" onclick="AsterUI.toast('已打开入库质检详情单', 'info')">详情</button></td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_partner_page("finance-settlement.html", "数电发票直连结算", "应收账款对账单与数电发票直连结算", "入库验收合格单自动三单匹配（PO+GR+INV），直连金税四期生成数电发票并认领打款流水。", "settle", inner)


# ==================== 3. ExtJS 制造 ERP ====================

def make_extjs_page(filename, title, active_name, inner_content):
    side_html = """
    <aside class="ext-side" style="background:#1e293b; color:#cbd5e1; border-right:1px solid #334155;">
      <a class="aster-brand" href="../index.html" style="color:#f8fafc;">
        <span class="aster-mark" style="background:#0ea5e9;">E</span>
        <span><strong>ExtJS Enterprise</strong><small>重度桌面 ERP / MES</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">制造与执行 (MES)</div>
        <a class="nav-item {act_work}" href="work-orders.html"><i class="nav-dot"></i><span>生产排产工单</span></a>
        <a class="nav-item {act_dispatch}" href="dispatch.html"><i class="nav-dot"></i><span>车间派工看板</span></a>
        <a class="nav-item {act_bom}" href="bom-tree.html"><i class="nav-dot"></i><span>多层物料清单 (BOM)</span></a>
        <a class="nav-item {act_mrp}" href="mrp-run.html"><i class="nav-dot"></i><span>物料需求计划 (MRP)</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">供应链与仓储</div>
        <a class="nav-item {act_po}" href="purchase.html"><i class="nav-dot"></i><span>采购计划与订单</span></a>
        <a class="nav-item {act_inv}" href="inventory.html"><i class="nav-dot"></i><span>仓储物料库存</span></a>
        <a class="nav-item {act_sales}" href="sales-invoice.html"><i class="nav-dot"></i><span>财务开票与对账</span></a>
        <a class="nav-item {act_asset}" href="asset-depreciation.html"><i class="nav-dot"></i><span>固定资产与折旧</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">其他端与矩阵</div>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏</span></a>
        <a class="nav-item" href="../../Netflix/index.html"><i class="nav-dot"></i><span>🎬 Netflix 影院</span></a>
      </div>
    </aside>
    """.replace("{act_" + active_name + "}", "active")
    
    for tag in ["work", "dispatch", "bom", "mrp", "po", "inv", "sales", "asset"]:
        side_html = side_html.replace("{act_" + tag + "}", "")

    full_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title} · ExtJS Enterprise ERP</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {side_html}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">ExtJS 7.8 Classic ERP</span>
    <span class="tag">{title}</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅主题</button>
    <a href="../index.html" class="btn small" style="background:#334155; color:#fff;">返回工作台</a>
  </header>
  
  <main class="admin-main" style="padding:16px;">
    {inner_content}
  </main>
</div>
<script src="../../shared/switcher.js"></script>
<script src="../../shared/aster.js"></script>
</body>
</html>"""
    out_path = os.path.join(BASE_DIR, "ExtJS", "pages", filename)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(full_html)

def gen_extjs_bom():
    inner = """
    <div class="card" style="margin-bottom:12px; display:flex; justify-content:space-between; align-items:center;">
      <div style="display:flex; gap:10px; align-items:center;">
        <strong>BOM 结构树 [产品模型: PEMS-X80 五轴联动加工中心]</strong>
        <span class="tag accent">版本: Rev-3.2 (生效中)</span>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="btn small" onclick="AsterUI.toast('已执行标准成本滚加计算，单台综合成本 ￥42,850.00', 'success')">🧮 成本滚加运算</button>
        <button class="btn small primary" onclick="AsterUI.openDrawer('新增子件', '<div style=\\'display:flex; flex-direction:column; gap:10px;\\'><label>父级: ASM-SPDL-800</label><label>子件物料: MAT-BRG-7208</label><label>单台用量: 2.00</label></div>')">+ 添加子件物料</button>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>层级 (Level)</th>
            <th>物料编码 (Part No)</th>
            <th>物料名称与技术规范</th>
            <th>制造属性</th>
            <th>基准单台用量</th>
            <th>单位</th>
            <th>标准单价 (元)</th>
            <th>替代料方案</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr style="background:#f8fafc; font-weight:bold;">
            <td>0 (顶级成品)</td>
            <td><code>PRD-CNC-X80</code></td>
            <td>五轴联动立式加工中心总成</td>
            <td>自制总装</td>
            <td>1.00</td>
            <td>台</td>
            <td>￥ 380,000.00</td>
            <td>-</td>
            <td><button class="btn small" onclick="AsterUI.toast('查看全景模型', 'info')">总览</button></td>
          </tr>
          <tr>
            <td>├── 1.0 (关键总成)</td>
            <td><code>ASM-SPDL-800</code></td>
            <td>高速电主轴总成 (24000 RPM, HSK-A63)</td>
            <td>关键自制件</td>
            <td>1.00</td>
            <td>套</td>
            <td>￥ 45,000.00</td>
            <td>-</td>
            <td><button class="btn small" onclick="AsterUI.toast('展开主轴装配结构', 'info')">展开</button></td>
          </tr>
          <tr>
            <td>│   ├── 1.1 (零件)</td>
            <td><code>MAT-MOT-75KW</code></td>
            <td>永磁同步内置主轴电机定子/转子</td>
            <td>外采关键件</td>
            <td>1.00</td>
            <td>套</td>
            <td>￥ 18,500.00</td>
            <td><code>SIEMENS-1FE1</code></td>
            <td><button class="btn small" onclick="AsterUI.toast('查看替代料映射', 'info')">替代料</button></td>
          </tr>
          <tr>
            <td>│   ├── 1.2 (标准件)</td>
            <td><code>MAT-BRG-7014C</code></td>
            <td>角接触陶瓷超精密轴承 P4 级别</td>
            <td>外采标准件 (SKF)</td>
            <td>4.00</td>
            <td>个</td>
            <td>￥ 3,200.00</td>
            <td><code>NSK-7014CTY</code></td>
            <td><button class="btn small" onclick="AsterUI.toast('查看替代料映射', 'info')">替代料</button></td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_extjs_page("bom-tree.html", "多层物料清单 (BOM)", "bom", inner)

def gen_extjs_mrp():
    inner = """
    <div class="card" style="margin-bottom:12px; display:flex; justify-content:space-between; align-items:center;">
      <div style="display:flex; gap:10px; align-items:center;">
        <strong>MRP 运算引擎与缺料分析 (Material Requirements Planning)</strong>
        <span class="tag">上次运算耗时: 14.2s</span>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="btn small" onclick="AsterUI.toast('正在后台执行多阶需求计划展算...', 'info')">⚡ 重新执行运算</button>
        <button class="btn small primary" onclick="AsterUI.toast('已一键将缺料项转化为正式采购申请单 (PR)', 'success')">📋 一键转采购申请</button>
      </div>
    </div>

    <div class="card">
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>物料编码</th>
            <th>物料名称规范</th>
            <th>现有可用库存</th>
            <th>在途订单量</th>
            <th>毛需求 (Gross)</th>
            <th>净需求 (Net)</th>
            <th>建议补货量</th>
            <th>预警级别</th>
            <th>处置动作</th>
          </tr>
        </thead>
        <tbody>
          <tr style="background:#fee2e2;">
            <td><code>MAT-BRG-7014C</code></td>
            <td>角接触陶瓷超精密轴承 P4</td>
            <td>12 个</td>
            <td>20 个</td>
            <td>80 个</td>
            <td><strong style="color:#b91c1c;">-48 个</strong></td>
            <td><strong>60 个 (整箱装)</strong></td>
            <td><span style="color:#b91c1c; font-weight:bold;">🚨 严重缺料阻断</span></td>
            <td><button class="btn small primary" onclick="AsterUI.toast('已下达加急采购申请 PR-202610-098', 'success')">加急采购</button></td>
          </tr>
          <tr style="background:#fef3c7;">
            <td><code>MAT-MOT-75KW</code></td>
            <td>永磁同步内置主轴电机</td>
            <td>4 套</td>
            <td>10 套</td>
            <td>18 套</td>
            <td><strong style="color:#b45309;">-4 套</strong></td>
            <td><strong>5 套</strong></td>
            <td><span style="color:#b45309; font-weight:bold;">⚠️ 紧平衡临界</span></td>
            <td><button class="btn small" onclick="AsterUI.toast('已催办在途采购单 PO-881', 'info')">催促交期</button></td>
          </tr>
          <tr>
            <td><code>MAT-SCR-M12X45</code></td>
            <td>12.9 级高强度镀镍内六角螺栓</td>
            <td>1,400 件</td>
            <td>0 件</td>
            <td>800 件</td>
            <td>+600 件 (裕量充足)</td>
            <td>无需采购</td>
            <td><span style="color:#10b981;">安全</span></td>
            <td>-</td>
          </tr>
        </tbody>
      </table>
    </div>
    """
    make_extjs_page("mrp-run.html", "物料需求计划 (MRP)", "mrp", inner)


# ==================== 4. BigScreen 网络安全大屏 ====================

def gen_bigscreen_security():
    content = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>集团网络安全与反爬风控态势中心 · BigScreen</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
  <style>
    body { background: #030712; color: #f3f4f6; }
    .screen-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; padding: 16px; }
    .card-dark { background: rgba(17, 24, 39, 0.85); border: 1px solid #1f2937; border-radius: 8px; padding: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
    .big-num { font-size: 32px; font-weight: 800; color: #38bdf8; font-family: monospace; }
  </style>
</head>
<body>
  
  <div style="background:#0b0f19; border-bottom:1px solid #1f293d; padding:10px 24px; display:flex; align-items:center; justify-content:space-between; color:#fff;">
    <div style="display:flex; align-items:center; gap:16px;">
      <span style="font-size:16px; font-weight:800; background:linear-gradient(90deg, #38bdf8, #818cf8); -webkit-background-clip:text; -webkit-text-fill-color:transparent;">
        ★ ASTER SECURITY COMMAND
      </span>
      <div style="display:flex; gap:8px;">
        <a href="manufacturing.html" class="tag" style="text-decoration:none;">制造指挥屏</a>
        <a href="executive.html" class="tag" style="text-decoration:none;">高管驾驶舱</a>
        <a href="logistics.html" class="tag" style="text-decoration:none;">全国智能物流</a>
        <a href="energy.html" class="tag" style="text-decoration:none;">零碳园区能耗</a>
        <a href="iot-sensors.html" class="tag" style="text-decoration:none;">IoT 设备态势</a>
        <a href="security-ops.html" class="tag accent" style="text-decoration:none;">网络安全风控</a>
      </div>
    </div>
    <div style="display:flex; align-items:center; gap:12px;">
      <span style="font-size:12px; color:#94a3b8;">刷新时间: 16:55:00 (秒级告警)</span>
      <a href="../../matrix.html" class="btn small" style="background:#1e293b; color:#38bdf8; border:1px solid #334155;">🧭 分屏矩阵</a>
      <a href="../index.html" class="btn small" style="background:#1e293b; color:#fff; border:1px solid #334155;">返回大屏总览</a>
    </div>
  </div>

  <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:16px; padding:16px 16px 0;">
    <div class="card-dark">
      <div style="color:#94a3b8; font-size:12px;">高危攻击渗透阻断</div>
      <div class="big-num" style="color:#10b981;">0 <small style="font-size:14px;">次</small></div>
      <div style="font-size:12px; color:#6b7280;">全网主机与容器 100% 安全运行</div>
    </div>
    <div class="card-dark">
      <div style="color:#94a3b8; font-size:12px;">今日 WAF 拦截恶意请求</div>
      <div class="big-num">1,840,290 <small style="font-size:14px;">req</small></div>
      <div style="font-size:12px; color:#6b7280;">包含 SQLi, XSS, 路径穿越</div>
    </div>
    <div class="card-dark">
      <div style="color:#94a3b8; font-size:12px;">恶意爬虫动态黑名单 IP</div>
      <div class="big-num" style="color:#f59e0b;">4,280 <small style="font-size:14px;">IP</small></div>
      <div style="font-size:12px; color:#6b7280;">自动化速率限制与滑动验证拦截</div>
    </div>
    <div class="card-dark">
      <div style="color:#94a3b8; font-size:12px;">零信任证书合规鉴权</div>
      <div class="big-num" style="color:#38bdf8;">100%</div>
      <div style="font-size:12px; color:#6b7280;">mTLS 双向硬件加密握手</div>
    </div>
  </div>

  <main class="screen-grid">
    <div class="card-dark">
      <div style="font-weight:700; margin-bottom:12px; color:#e2e8f0;">全局反向代理 WAF 实时拦截流量波形 (7×24H)</div>
      <div style="height:280px; position:relative;">
        <svg viewBox="0 0 800 240" style="width:100%; height:100%;">
          <defs>
            <linearGradient id="secGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.6"/>
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0"/>
            </linearGradient>
          </defs>
          <path d="M 0,180 Q 100,120 200,150 T 400,90 T 600,130 T 800,70 L 800,240 L 0,240 Z" fill="url(#secGrad)"/>
          <path d="M 0,180 Q 100,120 200,150 T 400,90 T 600,130 T 800,70" fill="none" stroke="#38bdf8" stroke-width="3"/>
          <circle cx="400" cy="90" r="6" fill="#ef4444"/>
          <text x="415" y="85" fill="#ef4444" font-size="12">CC 瞬时熔断 25,000 QPS</text>
        </svg>
      </div>
    </div>

    <div class="card-dark">
      <div style="font-weight:700; margin-bottom:12px; color:#e2e8f0;">威胁事件实时情报流 (Threat Feed)</div>
      <div style="display:flex; flex-direction:column; gap:10px; font-size:12px;">
        <div style="padding:10px; background:rgba(255,255,255,0.03); border-left:3px solid #ef4444; border-radius:2px;">
          <div style="color:#ef4444; font-weight:bold;">[SQL注入拦截] 45.154.255.12</div>
          <div style="color:#94a3b8;">/api/v1/auth/login?u=' OR 1=1--</div>
          <div style="color:#64748b;">策略: WAF 规则库 #942100 自动封禁</div>
        </div>
        <div style="padding:10px; background:rgba(255,255,255,0.03); border-left:3px solid #f59e0b; border-radius:2px;">
          <div style="color:#f59e0b; font-weight:bold;">[高频爬虫限流] 194.26.29.110</div>
          <div style="color:#94a3b8;">/api/v1/mall/products/sku-batch</div>
          <div style="color:#64748b;">频率: 180 req/s 突破阈值，熔断 24 小时</div>
        </div>
      </div>
    </div>
  </main>

  <script src="../../shared/switcher.js"></script>
</body>
</html>"""
    out_path = os.path.join(BASE_DIR, "BigScreen", "pages", "security-ops.html")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(content)


# ==================== 5. Web 开发者 API 文档 ====================

def gen_web_api_docs():
    content = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>开发者中心与交互式 API 调试文档 · PEMS 门户</title>
  <link rel="stylesheet" href="../../../../shared/aster.css">
  <link rel="stylesheet" href="../../../../shared/switcher.css">
</head>
<body>
<div style="min-height:100vh; background:var(--bg-main, #f8fafc);">
  <div style="background:#fff; border-bottom:1px solid #e2e8f0; padding:12px 24px; display:flex; justify-content:space-between; align-items:center;">
    <div style="display:flex; align-items:center; gap:16px;">
      <a href="../../../index.html" style="font-weight:900; font-size:18px; color:#0f172a; text-decoration:none;">Aster OpenAPI</a>
      <span class="tag accent">v1.4.0 (AOT Enabled)</span>
      <a href="../../../index.html" style="text-decoration:none; color:#64748b; font-size:14px;">首页</a>
      <a href="../commerce/cart.html" style="text-decoration:none; color:#64748b; font-size:14px;">企业商城</a>
      <a href="api-reference.html" style="text-decoration:none; color:#2563eb; font-weight:600; font-size:14px;">API 调试中心</a>
    </div>
    <div style="display:flex; gap:10px;">
      <button class="btn small" onclick="AsterUI.toast('已复制全局 Bearer Token 凭证', 'success')">📋 复制 Token</button>
      <a href="../../../../index.html" class="btn small primary">返回 PEMS 导航</a>
    </div>
  </div>

  <div style="max-width:1200px; margin:32px auto; padding:0 24px; display:grid; grid-template-columns:260px 1fr; gap:32px;">
    <!-- 左侧目录 -->
    <div class="card" style="padding:16px;">
      <div style="font-weight:700; margin-bottom:12px; color:#0f172a;">API 领域分组</div>
      <div style="display:flex; flex-direction:column; gap:6px; font-size:13px;">
        <a href="#auth" style="padding:8px 12px; background:#eff6ff; color:#1d4ed8; border-radius:6px; text-decoration:none; font-weight:600;">🔐 认证与租户 (Auth)</a>
        <a href="#erp" style="padding:8px 12px; border-radius:6px; text-decoration:none; color:#475569;">📦 ERP 采购与库存 (ERP)</a>
        <a href="#mes" style="padding:8px 12px; border-radius:6px; text-decoration:none; color:#475569;">🏭 MES 车间排产 (MES)</a>
        <a href="#mall" style="padding:8px 12px; border-radius:6px; text-decoration:none; color:#475569;">🛍️ 会员商城 (Mall)</a>
      </div>
    </div>

    <!-- 右侧调试台 -->
    <div class="card" style="padding:24px;">
      <div id="auth">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:8px;">
          <span class="tag" style="background:#10b981; color:#fff; font-weight:bold;">POST</span>
          <code style="font-size:16px; font-weight:700;">/api/v1/auth/token</code>
        </div>
        <p style="color:#64748b; font-size:14px; margin-bottom:16px;">获取或刷新 JWT 访问凭据，支持 OAuth2 客户端凭据与双因子多租户识别。</p>

        <div style="background:#1e1e1e; color:#d4d4d4; padding:16px; border-radius:8px; font-family:monospace; font-size:13px; margin-bottom:16px;">
          <div style="color:#6a9955;">// 请求参数示例 (JSON)</div>
          <div>{</div>
          <div style="padding-left:16px;"><span style="color:#9cdcfe;">"grant_type"</span>: <span style="color:#ce9178;">"client_credentials"</span>,</div>
          <div style="padding-left:16px;"><span style="color:#9cdcfe;">"client_id"</span>: <span style="color:#ce9178;">"ak_live_79a2f180be14"</span>,</div>
          <div style="padding-left:16px;"><span style="color:#9cdcfe;">"client_secret"</span>: <span style="color:#ce9178;">"sk_live_aster_9921b7"</span></div>
          <div>}</div>
        </div>

        <button class="btn primary" onclick="testApi(this)">⚡ 立即发送测试请求 (Live Try)</button>

        <div id="apiResult" style="display:none; margin-top:16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:16px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
            <strong style="color:#10b981;">HTTP 200 OK (耗时: 11ms)</strong>
            <span style="color:#888; font-size:12px;">TraceId: 8903a2c4-d5d5-4cf4</span>
          </div>
          <pre style="margin:0; font-size:12px; color:#333;">{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 7200,
  "scope": "aster.erp.purchase:read aster.erp.inventory:write"
}</pre>
        </div>
      </div>
    </div>
  </div>
</div>

<script>
  function testApi(btn) {
    btn.textContent = "⏳ 正在请求中...";
    setTimeout(() => {
      btn.textContent = "⚡ 再次测试";
      document.getElementById('apiResult').style.display = 'block';
      AsterUI.toast('API 调用成功！返回 200 OK', 'success');
    }, 280);
  }
</script>
<script src="../../../../shared/switcher.js"></script>
<script src="../../../../shared/aster.js"></script>
</body>
</html>"""
    out_dir = os.path.join(BASE_DIR, "Web", "pages", "docs")
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "api-reference.html"), "w", encoding="utf-8") as f:
        f.write(content)


def main():
    print("=== 精确路径全域企业核心业务页面生成 ===")
    gen_admin_tenant()
    gen_admin_tokens()
    gen_admin_notif()
    gen_partner_bidding()
    gen_partner_settle()
    gen_extjs_bom()
    gen_extjs_mrp()
    gen_bigscreen_security()
    gen_web_api_docs()
    print("[SUCCESS] 生成完毕！")

if __name__ == "__main__":
    main()
