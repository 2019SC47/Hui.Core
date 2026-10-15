# -*- coding: utf-8 -*-
"""
生成 PEMS 全域高价值企业级核心业务页面扩展集
包含：
1. AdminWeb: 多租户管控 (tenant-management.html), API凭据管理 (api-tokens.html), 告警通知中心 (notification-center.html)
2. Netflix: 即时联想搜索与磁贴过滤 (search.html), 视听实验室与用户中心 (profile.html)
3. PartnerPortal: 招投标与竞价大厅 (bidding.html), 财务对账结算台 (finance-settlement.html)
4. ExtJS: 多级物料清单树 (bom-tree.html), MRP运算与缺料分析 (mrp-run.html)
5. BigScreen: 网络安全与反爬风控大屏 (security-ops.html)
6. Web: 开发者API调试中心 (pages/docs/api-reference.html)
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static"

# ==================== 1. AdminWeb 页面 ====================

def get_admin_sidebar(active_name):
    menus = [
        ("index.html", "📊", "控制台总览"),
        ("users-permissions.html", "👥", "用户与权限 (RBAC)"),
        ("tenant-management.html", "🏢", "SaaS 多租户管理"),
        ("api-tokens.html", "🔑", "API 开放密钥"),
        ("mall-ops.html", "🛍️", "商城商品运营"),
        ("order-detail.html", "📦", "订单履约详情"),
        ("workflow.html", "⚡", "工作流与审批"),
        ("content-audit.html", "🛡️", "AI 内容机审"),
        ("notification-center.html", "🔔", "消息与告警规则"),
        ("reports.html", "📈", "财务报表与损益"),
        ("system-logs.html", "🔍", "全链路审计日志"),
        ("master-data.html", "🗄️", "主数据治理 (MDM)")
    ]
    html = '<div class="sidebar-menu">'
    for href, icon, title in menus:
        cls = "menu-item active" if href == active_name else "menu-item"
        html += f'<a class="{cls}" href="{href}"><span class="icon">{icon}</span> {title}</a>'
    html += '</div>'
    return html

def create_admin_tenant():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SaaS 多租户管理与资源配额 · PEMS Admin</title>
  <link rel="stylesheet" href="./assets/css/admin.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="admin-layout">
    <aside class="admin-sidebar">
      <div class="sidebar-header">
        <a class="brand-link" href="index.html">
          <span class="brand-logo">🔷</span>
          <span class="brand-title">PEMS Admin</span>
        </a>
      </div>
      {get_admin_sidebar("tenant-management.html")}
    </aside>

    <main class="admin-main">
      <header class="admin-header">
        <div class="breadcrumb">
          <span>系统管理</span>
          <span class="sep">/</span>
          <span class="current">多租户隔离与资源管控</span>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="AsterUI.openDrawer('新建租户', '<div class=\\'form-group\\'><label>租户名称</label><input class=\\'form-control\\' placeholder=\\'如：华东智能制造集团\\'></div><div class=\\'form-group\\'><label>租户编码 (Schema/DB)</label><input class=\\'form-control\\' placeholder=\\'tenant_hd_smart\\'></div><div class=\\'form-group\\'><label>套餐级别</label><select class=\\'form-control\\'><option>旗舰尊享版 (独立数据库)</option><option>专业版 (独立Schema)</option><option>基础版 (字段隔离)</option></select></div><div class=\\'form-group\\'><label>QPS 配额限流</label><input class=\\'form-control\\' value=\\'5000\\'></div>')">+ 新增独立租户</button>
          <button class="btn btn-primary" onclick="AsterUI.toast('已同步全网租户路由缓存与限流规则', 'success')">⚡ 同步路由网关</button>
        </div>
      </header>

      <div class="admin-content">
        <!-- 统计指标 -->
        <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-label">活跃入驻租户</div>
            <div class="stat-value">128 <span style="font-size:14px; color:#10b981;">↑ 12%</span></div>
            <div class="stat-hint">其中 32 家采用物理独立 DB 隔离</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">当前总计算配额消耗</div>
            <div class="stat-value">1,420 <span style="font-size:14px; color:#6b7280;">vCPU</span></div>
            <div class="stat-hint">集群水位 64.2% (安全阈值内)</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">分布式存储已分配</div>
            <div class="stat-value">84.6 <span style="font-size:14px; color:#6b7280;">TB</span></div>
            <div class="stat-hint">本月累计扩容 +8.4 TB</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">隔离异常拦截告警</div>
            <div class="stat-value" style="color:#10b981;">0 <span style="font-size:14px; color:#10b981;">次</span></div>
            <div class="stat-hint">行级安全策略 (RLS) 100% 拦截生效</div>
          </div>
        </div>

        <!-- 租户列表表格 -->
        <div class="panel">
          <div class="panel-header" style="display:flex; justify-content:space-between; align-items:center;">
            <div class="panel-title">租户矩阵与隔离级别 (Tenant Matrix)</div>
            <div style="display:flex; gap:10px;">
              <input type="text" class="form-control" placeholder="搜索租户名 / 编码 / 域名..." style="width:240px; padding:6px 12px; font-size:13px;">
              <select class="form-control" style="width:130px; padding:6px 12px; font-size:13px;">
                <option>全部隔离级别</option>
                <option>独立物理库</option>
                <option>独立 Schema</option>
                <option>共享字段隔离</option>
              </select>
            </div>
          </div>
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>租户标识</th>
                  <th>公司全称</th>
                  <th>隔离模式</th>
                  <th>数据源节点</th>
                  <th>用户数 / 上限</th>
                  <th>TPS 限额 (QPS)</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>tenant_aster_core</code></td>
                  <td><strong>Aster 集团核心制造中心</strong></td>
                  <td><span class="badge badge-success">独立物理库 (DB)</span></td>
                  <td><code>pg-master-01.internal:5432/aster_core</code></td>
                  <td>2,840 / 5,000</td>
                  <td>10,000 QPS</td>
                  <td><span class="badge badge-success">运行中</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已拉取 tenant_aster_core 实时性能探针', 'info')">监控</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
                  </td>
                </tr>
                <tr>
                  <td><code>tenant_sz_sensor</code></td>
                  <td><strong>苏州传感器精密电子股份有限公司</strong></td>
                  <td><span class="badge badge-primary">独立 Schema</span></td>
                  <td><code>pg-shared-cluster.internal:5432/sz_sensor</code></td>
                  <td>450 / 1,000</td>
                  <td>3,000 QPS</td>
                  <td><span class="badge badge-success">运行中</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已拉取 tenant_sz_sensor 监控', 'info')">监控</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
                  </td>
                </tr>
                <tr>
                  <td><code>tenant_nb_pneumatic</code></td>
                  <td><strong>宁波气动工控工业联合体</strong></td>
                  <td><span class="badge badge-primary">独立 Schema</span></td>
                  <td><code>pg-shared-cluster.internal:5432/nb_pneumatic</code></td>
                  <td>320 / 500</td>
                  <td>2,000 QPS</td>
                  <td><span class="badge badge-success">运行中</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已拉取监控', 'info')">监控</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
                  </td>
                </tr>
                <tr>
                  <td><code>tenant_wh_laser</code></td>
                  <td><strong>武汉光谷大族激光系统集成</strong></td>
                  <td><span class="badge badge-warning">共享字段隔离 (RLS)</span></td>
                  <td><code>pg-public-pool.internal:5432/aster_public</code></td>
                  <td>85 / 100</td>
                  <td>800 QPS</td>
                  <td><span class="badge badge-success">运行中</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已拉取监控', 'info')">监控</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
                  </td>
                </tr>
                <tr>
                  <td><code>tenant_cd_aviation</code></td>
                  <td><strong>成飞智能装备零部件试验区</strong></td>
                  <td><span class="badge badge-success">独立物理库 (DB)</span></td>
                  <td><code>pg-master-02.internal:5432/cd_aviation</code></td>
                  <td>1,120 / 2,000</td>
                  <td>5,000 QPS</td>
                  <td><span class="badge badge-secondary">维护窗口中</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('维护状态中，查看排期', 'info')">排期</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配额调整面板已就绪', 'info')">配额</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "AdminWeb", "tenant-management.html"), "w", encoding="utf-8") as f:
        f.write(content)

def create_admin_api_tokens():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>API 开放凭证与 Webhook 管控 · PEMS Admin</title>
  <link rel="stylesheet" href="./assets/css/admin.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="admin-layout">
    <aside class="admin-sidebar">
      <div class="sidebar-header">
        <a class="brand-link" href="index.html">
          <span class="brand-logo">🔷</span>
          <span class="brand-title">PEMS Admin</span>
        </a>
      </div>
      {get_admin_sidebar("api-tokens.html")}
    </aside>

    <main class="admin-main">
      <header class="admin-header">
        <div class="breadcrumb">
          <span>系统集成</span>
          <span class="sep">/</span>
          <span class="current">开放平台 API 凭证与 Webhook 回调</span>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="AsterUI.openDrawer('创建开发者 API Key', '<div class=\\'form-group\\'><label>应用标识 (AppName)</label><input class=\\'form-control\\' placeholder=\\'例如：ERP-SAP-Sync-Service\\'></div><div class=\\'form-group\\'><label>授权访问范围 (Scopes)</label><div style=\\'display:flex; flex-direction:column; gap:8px; margin-top:6px;\\'><label><input type=\\'checkbox\\' checked> aster.erp.purchase:read 采购订单只读</label><label><input type=\\'checkbox\\' checked> aster.erp.inventory:write 仓库出入库写入</label><label><input type=\\'checkbox\\'> aster.system.tenant:admin 租户管理特权</label></div></div><div class=\\'form-group\\'><label>IP 白名单 (CIDR 格式)</label><input class=\\'form-control\\' placeholder=\\'192.168.10.0/24, 10.0.1.20\\'></div><div class=\\'form-group\\'><label>有效时长</label><select class=\\'form-control\\'><option>90 天 (推荐)</option><option>180 天</option><option>永久 (需双人审批)</option></select></div>')">+ 生成新 API Key</button>
          <button class="btn btn-primary" onclick="AsterUI.toast('已下发最新 Token 撤销列表至全网反向代理', 'success')">🔄 刷新 CRL 撤销表</button>
        </div>
      </header>

      <div class="admin-content">
        <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-label">生效中的 API Key</div>
            <div class="stat-value">46 <span style="font-size:14px; color:#10b981;">个</span></div>
            <div class="stat-hint">外部系统集成对接 18 家</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">今日 OpenAPI 调用总量</div>
            <div class="stat-value">2,840,192 <span style="font-size:14px; color:#10b981;">req</span></div>
            <div class="stat-hint">平均响应时延 14.8 ms</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Webhook 投递成功率</div>
            <div class="stat-value">99.98%</div>
            <div class="stat-hint">指数退避自动补发机制守护中</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">鉴权拦截率</div>
            <div class="stat-value" style="color:#ef4444;">12 <span style="font-size:14px; color:#6b7280;">次非法签名</span></div>
            <div class="stat-hint">已自动加入灰产防护封禁池</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div class="panel-title">外部集成密钥列表 (Active Client Credentials)</div>
          </div>
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>客户端 ID (Client ID)</th>
                  <th>集成业务系统</th>
                  <th>权限范围 (Scopes)</th>
                  <th>IP 白名单约束</th>
                  <th>到期时间</th>
                  <th>今日调用量</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>ak_live_79a2f180be14</code></td>
                  <td><strong>SAP S/4HANA 生产制造直连总线</strong></td>
                  <td><span class="badge badge-primary">erp:read, erp:write, mes:sync</span></td>
                  <td><code>10.200.14.0/24</code></td>
                  <td>2027-01-15</td>
                  <td>1,420,890 次</td>
                  <td><span class="badge badge-success">正常轮换</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已触发密钥轮换，新密钥已通过加密通道下发', 'success')">轮换</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已重置速率限制计数器', 'info')">限流</button>
                  </td>
                </tr>
                <tr>
                  <td><code>ak_live_38d9a04cb991</code></td>
                  <td><strong>顺丰智能供应链快递物流路由</strong></td>
                  <td><span class="badge badge-primary">logistics:trace, asn:notify</span></td>
                  <td><code>116.228.89.12/32</code></td>
                  <td>2026-12-31</td>
                  <td>482,100 次</td>
                  <td><span class="badge badge-success">正常</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('密钥轮换准备中', 'info')">轮换</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配置已刷新', 'info')">设置</button>
                  </td>
                </tr>
                <tr>
                  <td><code>ak_live_21bf90e8a7c2</code></td>
                  <td><strong>金税四期数电发票直连开票网关</strong></td>
                  <td><span class="badge badge-primary">finance:invoice, tax:submit</span></td>
                  <td><code>120.245.10.88/32</code></td>
                  <td>2026-11-20</td>
                  <td>19,450 次</td>
                  <td><span class="badge badge-success">正常</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('发票网关通信正常', 'info')">测试</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('配置查看', 'info')">设置</button>
                  </td>
                </tr>
                <tr>
                  <td><code>ak_test_65a48d1c99f0</code></td>
                  <td><strong>第三方检测机构 8D 报告自动化上传</strong></td>
                  <td><span class="badge badge-secondary">quality:upload</span></td>
                  <td><code>任意来源 (需双向 mTLS)</code></td>
                  <td>2026-10-31</td>
                  <td>1,240 次</td>
                  <td><span class="badge badge-warning">即将过期 (24天)</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('续期申请已提交主管审批', 'info')">一键续期</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "AdminWeb", "api-tokens.html"), "w", encoding="utf-8") as f:
        f.write(content)

def create_admin_notifications():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>消息通知与系统告警中心 · PEMS Admin</title>
  <link rel="stylesheet" href="./assets/css/admin.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="admin-layout">
    <aside class="admin-sidebar">
      <div class="sidebar-header">
        <a class="brand-link" href="index.html">
          <span class="brand-logo">🔷</span>
          <span class="brand-title">PEMS Admin</span>
        </a>
      </div>
      {get_admin_sidebar("notification-center.html")}
    </aside>

    <main class="admin-main">
      <header class="admin-header">
        <div class="breadcrumb">
          <span>运维监控</span>
          <span class="sep">/</span>
          <span class="current">消息触达与告警路由中心</span>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="AsterUI.openDrawer('新建触达告警规则', '<div class=\\'form-group\\'><label>规则名称</label><input class=\\'form-control\\' value=\\'PostgreSQL 连接池水位预警\\'></div><div class=\\'form-group\\'><label>触发指标</label><select class=\\'form-control\\'><option>连接池占用率 > 85% 持续 2 分钟</option><option>单请求执行时延 > 1500ms</option><option>Redis 命中率 < 90%</option></select></div><div class=\\'form-group\\'><label>触达渠道</label><div style=\\'display:flex; flex-direction:column; gap:8px; margin-top:6px;\\'><label><input type=\\'checkbox\\' checked> 钉钉群机器人 Webhook</label><label><input type=\\'checkbox\\' checked> 企微应急值班群</label><label><input type=\\'checkbox\\'> 运维紧急语音电话</label></div></div>')">+ 新增告警规则</button>
          <button class="btn btn-primary" onclick="AsterUI.toast('已发送测试告警卡片至企业微信与钉钉运维群', 'success')">🔔 测试触达通道</button>
        </div>
      </header>

      <div class="admin-content">
        <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-label">今日告警触发</div>
            <div class="stat-value">3 <span style="font-size:14px; color:#10b981;">次 (低危)</span></div>
            <div class="stat-hint">平均认领恢复时长 4.2 分钟</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">短信与邮件触达率</div>
            <div class="stat-value">99.94%</div>
            <div class="stat-hint">运营商双通道热备冗余</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">静默抑制规则生效</div>
            <div class="stat-value">18 <span style="font-size:14px; color:#6b7280;">条收敛</span></div>
            <div class="stat-hint">避免告警风暴与重复打扰</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">通道健康度</div>
            <div class="stat-value" style="color:#10b981;">全绿 100%</div>
            <div class="stat-hint">Webhook/SMS/Mail/Push 全部正常</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div class="panel-title">实时告警事件与投递记录流 (Real-time Event Stream)</div>
          </div>
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>告警级别</th>
                  <th>事件源</th>
                  <th>告警摘要与 TraceId</th>
                  <th>触达渠道</th>
                  <th>发生时间</th>
                  <th>处置状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><span class="badge badge-warning">P3 警告</span></td>
                  <td><code>PostgreSQL-Master</code></td>
                  <td>连接池占用突破 82% (当前活动连接 410/500) <br><small style="color:#888;">TraceId: 8903a2c4-d5d5-4cf4-b867-574f308157fd</small></td>
                  <td>钉钉工单群, 邮件</td>
                  <td>10分钟前 (16:42:10)</td>
                  <td><span class="badge badge-success">已自动降级恢复</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('查看 Trace 链路拓扑', 'info')">链路详情</button>
                  </td>
                </tr>
                <tr>
                  <td><span class="badge badge-info">P4 提示</span></td>
                  <td><code>ERP-MRP-Worker</code></td>
                  <td>周度物料需求批量计算任务结束，耗时 48.2s，产出建议 1,840 条</td>
                  <td>企业微信业务群</td>
                  <td>35分钟前 (16:17:22)</td>
                  <td><span class="badge badge-secondary">正常归档</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('查看 MRP 计算报告', 'info')">查看报告</button>
                  </td>
                </tr>
                <tr>
                  <td><span class="badge badge-info">P4 提示</span></td>
                  <td><code>Audit-Security</code></td>
                  <td>用户 [chen.lei] 成功轮换了 SAP 直连集成 API 凭证</td>
                  <td>系统日志中心</td>
                  <td>1小时前 (15:50:00)</td>
                  <td><span class="badge badge-secondary">已确认</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('审计凭证合规', 'info')">审计记录</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "AdminWeb", "notification-center.html"), "w", encoding="utf-8") as f:
        f.write(content)

# ==================== 2. Netflix 页面 ====================

def create_netflix_search():
    content = '''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>搜索技术影片与大片 · Netflix PEMS</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  
  <nav class="nf-navbar">
    <div class="nf-nav-left">
      <a class="nf-brand-logo" href="index.html">NETFLIX</a>
      <ul class="nf-nav-links">
        <li><a class="nf-nav-link" href="index.html">首页</a></li>
        <li><a class="nf-nav-link" href="series.html">剧集</a></li>
        <li><a class="nf-nav-link" href="movies.html">电影特辑</a></li>
        <li><a class="nf-nav-link" href="latest.html">最新上线</a></li>
        <li><a class="nf-nav-link" href="my-list.html">我的片单</a></li>
      </ul>
    </div>
    <div class="nf-nav-right">
      <div style="position:relative; display:flex; align-items:center;">
        <span style="position:absolute; left:10px; color:#aaa; font-size:14px;">🔍</span>
        <input type="text" id="searchInput" placeholder="搜索剧名、架构演进、技术栈或导演..." 
               style="background:rgba(0,0,0,0.75); border:1px solid #fff; color:#fff; padding:6px 14px 6px 32px; border-radius:4px; font-size:13px; width:280px; outline:none;"
               oninput="filterMedia(this.value)">
      </div>
      <a href="profile.html" class="nf-avatar" title="个人中心" style="text-decoration:none; display:grid; place-items:center;">辉</a>
      <a href="../index.html" style="color:var(--nf-muted); text-decoration:none; font-size:12px; margin-left:10px; border:1px solid #444; padding:4px 10px; border-radius:4px;">
        返回 PEMS
      </a>
    </div>
  </nav>

  <div style="padding:100px 4% 60px;">
    <!-- 筛选标签分类 -->
    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:30px; align-items:center;">
      <span style="color:var(--nf-muted); font-size:14px; margin-right:8px;">分类探索:</span>
      <button class="nf-tag active" onclick="setCategory('all', this)">全部影视</button>
      <button class="nf-tag" onclick="setCategory('arch', this)">系统架构</button>
      <button class="nf-tag" onclick="setCategory('pg', this)">PostgreSQL 专精</button>
      <button class="nf-tag" onclick="setCategory('csharp', this)">.NET 10 / C#</button>
      <button class="nf-tag" onclick="setCategory('perf', this)">极限高并发性能</button>
      <button class="nf-tag" onclick="setCategory('mes', this)">工业互联与 MES</button>
    </div>

    <!-- 结果磁贴网格 -->
    <h2 style="font-size:24px; font-weight:700; margin:0 0 20px;" id="resultHeading">全库大片展示 (共 18 部硬核制作)</h2>
    <div id="mediaGrid" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(240px, 1fr)); gap:24px;">
      
      <div class="nf-card media-item" data-cat="arch" data-title="单仓库架构演进史" style="aspect-ratio:16/9; cursor:pointer;" onclick="location.href='watch.html'">
        <div class="nf-card-thumb" style="background:#2A1B4E; display:grid; place-items:center; font-size:36px; position:relative;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">🏛️</span>
        </div>
        <div style="padding:10px 0;">
          <b style="color:#fff; font-size:14px;">单仓库架构演进史</b>
          <div style="font-size:12px; color:var(--nf-muted);">连载剧集 · 10 集全 · 98% 匹配</div>
        </div>
      </div>

      <div class="nf-card media-item" data-cat="pg perf" data-title="PostgreSQL 8000 TPS 攻坚之夜" style="aspect-ratio:16/9; cursor:pointer;" onclick="location.href='watch.html'">
        <div class="nf-card-thumb" style="background:#1E293B; display:grid; place-items:center; font-size:36px; position:relative;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">🐘</span>
        </div>
        <div style="padding:10px 0;">
          <b style="color:#fff; font-size:14px;">PostgreSQL 8000 TPS 攻坚之夜</b>
          <div style="font-size:12px; color:var(--nf-muted);">纪录片 · 52 分钟 · 99% 匹配</div>
        </div>
      </div>

      <div class="nf-card media-item" data-cat="csharp" data-title=".NET 10 AOT 极限冷启动" style="aspect-ratio:16/9; cursor:pointer;" onclick="location.href='watch.html'">
        <div class="nf-card-thumb" style="background:#3B0764; display:grid; place-items:center; font-size:36px; position:relative;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">⚡</span>
        </div>
        <div style="padding:10px 0;">
          <b style="color:#fff; font-size:14px;">.NET 10 AOT 极限冷启动</b>
          <div style="font-size:12px; color:var(--nf-muted);">电影特辑 · 88 分钟 · 95% 匹配</div>
        </div>
      </div>

      <div class="nf-card media-item" data-cat="arch" data-title="微服务反思录：重返单体" style="aspect-ratio:16/9; cursor:pointer;" onclick="location.href='watch.html'">
        <div class="nf-card-thumb" style="background:#0F172A; display:grid; place-items:center; font-size:36px; position:relative;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">🧩</span>
        </div>
        <div style="padding:10px 0;">
          <b style="color:#fff; font-size:14px;">微服务反思录：重返单体</b>
          <div style="font-size:12px; color:var(--nf-muted);">特别策划 · 6 集全 · 97% 匹配</div>
        </div>
      </div>

      <div class="nf-card media-item" data-cat="mes" data-title="工业车间数控机床千万数据上云" style="aspect-ratio:16/9; cursor:pointer;" onclick="location.href='watch.html'">
        <div class="nf-card-thumb" style="background:#064E3B; display:grid; place-items:center; font-size:36px; position:relative;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">🏭</span>
        </div>
        <div style="padding:10px 0;">
          <b style="color:#fff; font-size:14px;">工业车间数控机床千万数据上云</b>
          <div style="font-size:12px; color:var(--nf-muted);">纪录片 · 78 分钟 · 96% 匹配</div>
        </div>
      </div>

      <div class="nf-card media-item" data-cat="perf arch" data-title="aster 跨系统命名白皮书：大电影" style="aspect-ratio:16/9; cursor:pointer;" onclick="location.href='watch.html'">
        <div class="nf-card-thumb" style="background:#831843; display:grid; place-items:center; font-size:36px; position:relative;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">🎬</span>
        </div>
        <div style="padding:10px 0;">
          <b style="color:#fff; font-size:14px;">aster 跨系统命名白皮书：大电影</b>
          <div style="font-size:12px; color:var(--nf-muted);">电影特辑 · 112 分钟 · 99% 匹配</div>
        </div>
      </div>

    </div>
  </div>

  <style>
    .nf-tag {
      background: rgba(255,255,255,0.1);
      color: #ccc;
      border: 1px solid rgba(255,255,255,0.15);
      padding: 6px 14px;
      border-radius: 20px;
      cursor: pointer;
      font-size: 13px;
      transition: all 0.2s ease;
    }
    .nf-tag:hover, .nf-tag.active {
      background: #fff;
      color: #000;
      border-color: #fff;
      font-weight: 600;
    }
  </style>

  <script>
    let currentCat = 'all';
    let currentText = '';

    function setCategory(cat, el) {
      document.querySelectorAll('.nf-tag').forEach(t => t.classList.remove('active'));
      el.classList.add('active');
      currentCat = cat;
      applyFilter();
    }

    function filterMedia(text) {
      currentText = text.trim().toLowerCase();
      applyFilter();
    }

    function applyFilter() {
      const items = document.querySelectorAll('.media-item');
      let visible = 0;
      items.forEach(it => {
        const cat = it.getAttribute('data-cat') || '';
        const title = (it.getAttribute('data-title') || '').toLowerCase();
        const matchesCat = currentCat === 'all' || cat.includes(currentCat);
        const matchesText = !currentText || title.includes(currentText);
        if (matchesCat && matchesText) {
          it.style.display = 'block';
          visible++;
        } else {
          it.style.display = 'none';
        }
      });
      document.getElementById('resultHeading').textContent = `搜索结果 (${visible} 部)`;
    }
  </script>
  <script src="../shared/switcher.js"></script>
  <script src="./assets/js/netflix.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "Netflix", "search.html"), "w", encoding="utf-8") as f:
        f.write(content)

def create_netflix_profile():
    content = '''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>个人中心与视听实验室 · Netflix PEMS</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  
  <nav class="nf-navbar">
    <div class="nf-nav-left">
      <a class="nf-brand-logo" href="index.html">NETFLIX</a>
      <ul class="nf-nav-links">
        <li><a class="nf-nav-link" href="index.html">首页</a></li>
        <li><a class="nf-nav-link" href="series.html">剧集</a></li>
        <li><a class="nf-nav-link" href="movies.html">电影特辑</a></li>
        <li><a class="nf-nav-link" href="latest.html">最新上线</a></li>
        <li><a class="nf-nav-link" href="my-list.html">我的片单</a></li>
      </ul>
    </div>
    <div class="nf-nav-right">
      <a href="search.html" class="nf-icon-btn" title="搜索">🔍</a>
      <div class="nf-avatar" title="当前用户: 辉">辉</div>
      <a href="../index.html" style="color:var(--nf-muted); text-decoration:none; font-size:12px; margin-left:10px; border:1px solid #444; padding:4px 10px; border-radius:4px;">
        返回 PEMS
      </a>
    </div>
  </nav>

  <div style="max-width:960px; margin:0 auto; padding:100px 24px 60px;">
    <div style="display:flex; align-items:center; gap:24px; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:32px; margin-bottom:40px;">
      <div style="width:96px; height:96px; border-radius:8px; background:var(--nf-red); color:#fff; display:grid; place-items:center; font-size:42px; font-weight:900;">
        辉
      </div>
      <div>
        <h1 style="font-size:32px; font-weight:800; margin:0 0 6px;">架构师会员 · 辉</h1>
        <div style="color:var(--nf-muted); font-size:14px; margin-bottom:12px;">订阅方案：Ultra 4K HDR 终身开发者大礼包 · 自动续费开启</div>
        <span style="background:rgba(229,9,20,0.2); color:#ff5252; padding:3px 10px; border-radius:4px; font-size:12px; font-weight:600; border:1px solid rgba(229,9,20,0.4);">PEMS 核心贡献者身份</span>
      </div>
    </div>

    <!-- 视听设置板块 -->
    <div style="margin-bottom:48px;">
      <h2 style="font-size:22px; font-weight:700; margin:0 0 20px;">视听画质与音频实验室 (Playback Settings)</h2>
      <div style="background:#181818; border-radius:8px; border:1px solid rgba(255,255,255,0.08); padding:24px; display:flex; flex-direction:column; gap:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:#fff; font-size:15px; display:block;">默认流式传输清晰度</b>
            <span style="color:var(--nf-muted); font-size:13px;">自动检测显示器色彩配置文件与带宽速度</span>
          </div>
          <select style="background:#222; color:#fff; border:1px solid #444; padding:6px 12px; border-radius:4px;">
            <option selected>4K 2160p (Ultra HD / HDR10+)</option>
            <option>1080p Full HD</option>
            <option>720p 节能模式</option>
          </select>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:#fff; font-size:15px; display:block;">空间音频与杜比全景声 (Dolby Atmos)</b>
            <span style="color:var(--nf-muted); font-size:13px;">针对立体声耳机提供头部追踪虚拟全景声场</span>
          </div>
          <input type="checkbox" checked style="width:20px; height:20px; accent-color:var(--nf-red);">
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:#fff; font-size:15px; display:block;">片头与片尾演职员表自动跳过</b>
            <span style="color:var(--nf-muted); font-size:13px;">连续追技术系列剧时自动进入核心代码分析正文</span>
          </div>
          <input type="checkbox" checked style="width:20px; height:20px; accent-color:var(--nf-red);">
        </div>
      </div>
    </div>

    <!-- 观看历史板块 -->
    <div>
      <h2 style="font-size:22px; font-weight:700; margin:0 0 20px;">近期观看历史与进度 (Watch History)</h2>
      <div style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; background:#181818; padding:16px 20px; border-radius:8px;">
          <div style="display:flex; align-items:center; gap:16px;">
            <div style="width:64px; height:36px; background:#2A1B4E; border-radius:4px; display:grid; place-items:center; font-size:16px;">▶</div>
            <div>
              <b style="color:#fff; font-size:14px; display:block;">单仓库架构演进史 · 第 2 集</b>
              <span style="color:var(--nf-muted); font-size:12px;">已观看至 41:20 / 52:00 (79%)</span>
            </div>
          </div>
          <button class="nf-btn nf-btn-primary" style="padding:6px 14px; font-size:13px;" onclick="location.href='watch.html'">继续观看</button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; background:#181818; padding:16px 20px; border-radius:8px;">
          <div style="display:flex; align-items:center; gap:16px;">
            <div style="width:64px; height:36px; background:#1E293B; border-radius:4px; display:grid; place-items:center; font-size:16px;">✓</div>
            <div>
              <b style="color:#fff; font-size:14px; display:block;">PostgreSQL 8000 TPS 攻坚之夜</b>
              <span style="color:var(--nf-muted); font-size:12px;">昨日完播 · 全程 52:00</span>
            </div>
          </div>
          <button class="nf-btn nf-btn-secondary" style="padding:6px 14px; font-size:13px;" onclick="location.href='watch.html'">重新播放</button>
        </div>
      </div>
    </div>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="./assets/js/netflix.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "Netflix", "profile.html"), "w", encoding="utf-8") as f:
        f.write(content)

# ==================== 3. PartnerPortal 供应商协同 ====================

def get_partner_sidebar(active_name):
    menus = [
        ("index.html", "📋", "协同首页"),
        ("asn-shipping.html", "🚚", "发货送货通知 (ASN)"),
        ("quality-reports.html", "🔍", "8D 质量整改报告"),
        ("certificates.html", "📜", "供应商资质准入"),
        ("contracts.html", "✍️", "电子框架合同"),
        ("bidding.html", "🏷️", "招投标与电子竞价"),
        ("finance-settlement.html", "💳", "财务对账与结算开票")
    ]
    html = '<div class="sidebar-menu">'
    for href, icon, title in menus:
        cls = "menu-item active" if href == active_name else "menu-item"
        html += f'<a class="{cls}" href="{href}"><span class="icon">{icon}</span> {title}</a>'
    html += '</div>'
    return html

def create_partner_bidding():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>招投标与电子竞价大厅 · PEMS 供应商协同平台</title>
  <link rel="stylesheet" href="./assets/css/partner.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="partner-layout">
    <aside class="partner-sidebar">
      <div class="sidebar-header">
        <a class="brand-link" href="index.html">
          <span class="brand-logo">🤝</span>
          <span class="brand-title">PEMS 协同平台</span>
        </a>
      </div>
      {get_partner_sidebar("bidding.html")}
    </aside>

    <main class="partner-main">
      <header class="partner-header">
        <div class="breadcrumb">
          <span>商机与寻源</span>
          <span class="sep">/</span>
          <span class="current">电子招投标与多轮逆向竞价</span>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="AsterUI.openDrawer('密封投标报价单提交', '<div class=\\'form-group\\'><label>标段编号</label><input class=\\'form-control\\' value=\\'BID-2026-Q4-089 (CNC五轴加工中心主轴轴承)\\' readonly></div><div class=\\'form-group\\'><label>密封初始总报价 (含13%税)</label><input class=\\'form-control\\' placeholder=\\'￥ 2,850,000.00\\'></div><div class=\\'form-group\\'><label>首期交期保障天数</label><input class=\\'form-control\\' value=\\'15 天\\'></div><div class=\\'form-group\\'><label>上传CA数字证书加密投标文件</label><input type=\\'file\\' class=\\'form-control\\'></div>')">📝 参与密封竞标</button>
          <button class="btn btn-primary" onclick="AsterUI.toast('已同步最新的实时竞价倒计时大厅', 'success')">⏱️ 刷新大厅时钟</button>
        </div>
      </header>

      <div class="partner-content">
        <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-label">正在竞标中的标段</div>
            <div class="stat-value">6 <span style="font-size:14px; color:#10b981;">个</span></div>
            <div class="stat-hint">当前可参与公开竞价 4 个</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">本年度中标总额</div>
            <div class="stat-value">￥ 18.4 <span style="font-size:14px; color:#6b7280;">M</span></div>
            <div class="stat-hint">较去年同期增长 +24.8%</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">竞标胜出率</div>
            <div class="stat-value">42.8%</div>
            <div class="stat-hint">行业基准值 31.5%</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">保证金已托管</div>
            <div class="stat-value">￥ 500,000</div>
            <div class="stat-hint">银行数字保函生效中</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div class="panel-title">公开招标与动态竞价项目矩阵 (Active Bidding Projects)</div>
          </div>
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>标段编号</th>
                  <th>标的物说明</th>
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
                  <td><strong>CNC 五轴精密数控机床 主轴轴承 300 套</strong></td>
                  <td>机械精密件</td>
                  <td>￥ 3,200,000.00</td>
                  <td><span class="badge badge-primary">密封递交 + 现场二次竞价</span></td>
                  <td><span style="color:#ef4444; font-weight:700;">2天 14小时 30分</span></td>
                  <td><span class="badge badge-warning">接收投标中</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('招标文件已下载', 'success')">下载标书</button>
                    <button class="btn btn-xs btn-primary" onclick="AsterUI.toast('进入竞价大厅', 'info')">投标</button>
                  </td>
                </tr>
                <tr>
                  <td><code>BID-2026-Q4-092</code></td>
                  <td><strong>工业级光伏逆变器控制芯片 50,000 片</strong></td>
                  <td>半导体元器件</td>
                  <td>￥ 12,500,000.00</td>
                  <td><span class="badge badge-primary">线上实时逆向竞价 (Dutch Auction)</span></td>
                  <td><span>5天 08小时</span></td>
                  <td><span class="badge badge-warning">资质预审通过</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('已查看标书要求', 'info')">查看标书</button>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('等待开标', 'info')">等开标</button>
                  </td>
                </tr>
                <tr>
                  <td><code>BID-2026-Q3-071</code></td>
                  <td><strong>伺服电机高强度铝合金压铸件模具</strong></td>
                  <td>模具与工装</td>
                  <td>￥ 880,000.00</td>
                  <td><span class="badge badge-secondary">综合评分法评标</span></td>
                  <td><span>已截止</span></td>
                  <td><span class="badge badge-success">恭喜！已中标公示</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('查看中标通知书 (LOA)', 'success')">通知书</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "PartnerPortal", "bidding.html"), "w", encoding="utf-8") as f:
        f.write(content)

def create_partner_finance():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>财务对账与线上开票结算 · PEMS 供应商协同平台</title>
  <link rel="stylesheet" href="./assets/css/partner.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="partner-layout">
    <aside class="partner-sidebar">
      <div class="sidebar-header">
        <a class="brand-link" href="index.html">
          <span class="brand-logo">🤝</span>
          <span class="brand-title">PEMS 协同平台</span>
        </a>
      </div>
      {get_partner_sidebar("finance-settlement.html")}
    </aside>

    <main class="partner-main">
      <header class="partner-header">
        <div class="breadcrumb">
          <span>财务协同</span>
          <span class="sep">/</span>
          <span class="current">应收账款对账单与数电发票直连结算</span>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="AsterUI.toast('已批量导出选中的待对账入库单明细 Excel', 'success')">📥 导出对账单</button>
          <button class="btn btn-primary" onclick="AsterUI.openDrawer('申请合并开票', '<div class=\\'form-group\\'><label>已勾选对账单金额</label><input class=\\'form-control\\' value=\\'￥ 1,284,500.00\\' readonly></div><div class=\\'form-group\\'><label>发票类型</label><select class=\\'form-control\\'><option>增值税专用发票 (电子)</option><option>增值税普通发票 (电子)</option></select></div><div class=\\'form-group\\'><label>金税直连开票代码</label><input class=\\'form-control\\' placeholder=\\'输入或选择受票方税号及开户行\\'></div>')">🧾 申请合并开票</button>
        </div>
      </header>

      <div class="partner-content">
        <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-label">待确认对账金额</div>
            <div class="stat-value">￥ 1.48 <span style="font-size:14px; color:#6b7280;">M</span></div>
            <div class="stat-hint">共 14 笔入库验收合格单</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">已开票待付款</div>
            <div class="stat-value">￥ 3.12 <span style="font-size:14px; color:#10b981;">M</span></div>
            <div class="stat-hint">预计 7 个工作日内银行打款</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">本月已结算入账</div>
            <div class="stat-value">￥ 4.95 <span style="font-size:14px; color:#6b7280;">M</span></div>
            <div class="stat-hint">无逾期与商业纠纷扣款</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">三单匹配成功率</div>
            <div class="stat-value" style="color:#10b981;">100%</div>
            <div class="stat-hint">PO订单 + 入库单 + 发票完全一致</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div class="panel-title">待对账入库单结算明细 (Unsettled Inbound Records)</div>
          </div>
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:40px;"><input type="checkbox" checked></th>
                  <th>入库验收单号</th>
                  <th>关联采购单 (PO)</th>
                  <th>物料名称与规格</th>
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
                  <td><span class="badge badge-success">IQC 全检合格</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('查看入库凭据', 'info')">查看凭证</button>
                  </td>
                </tr>
                <tr>
                  <td><input type="checkbox" checked></td>
                  <td><code>GR-20261006-0034</code></td>
                  <td><code>PO-20260928-912</code></td>
                  <td><strong>高精度光电旋转编码器</strong></td>
                  <td>1,000 件</td>
                  <td>￥ 380.00</td>
                  <td><strong>￥ 380,000.00</strong></td>
                  <td><span class="badge badge-success">IQC 抽检通过</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('查看入库凭据', 'info')">查看凭证</button>
                  </td>
                </tr>
                <tr>
                  <td><input type="checkbox" checked></td>
                  <td><code>GR-20261007-0003</code></td>
                  <td><code>PO-20261001-945</code></td>
                  <td><strong>高强度屏蔽信号线缆 (50m)</strong></td>
                  <td>2,500 卷</td>
                  <td>￥ 121.80</td>
                  <td><strong>￥ 304,500.00</strong></td>
                  <td><span class="badge badge-success">已入良品库</span></td>
                  <td>
                    <button class="btn btn-xs btn-outline" onclick="AsterUI.toast('查看入库凭据', 'info')">查看凭证</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "PartnerPortal", "finance-settlement.html"), "w", encoding="utf-8") as f:
        f.write(content)

# ==================== 4. ExtJS 制造 ERP ====================

def get_extjs_sidebar(active_name):
    menus = [
        ("index.html", "ERP 工作台总览"),
        ("purchase.html", "采购订单追踪 (PO)"),
        ("inventory.html", "多货位实时库存 (WMS)"),
        ("work-orders.html", "MES 生产车间工单"),
        ("dispatch.html", "APS 产线调度派工"),
        ("bom-tree.html", "多层物料清单树 (BOM)"),
        ("mrp-run.html", "物料需求计算 (MRP)"),
        ("sales-invoice.html", "金税四期发票台账"),
        ("asset-depreciation.html", "固定资产折旧矩阵")
    ]
    html = '<div class="extjs-tree">'
    for href, title in menus:
        cls = "extjs-tree-node selected" if href == active_name else "extjs-tree-node"
        html += f'<div class="{cls}" onclick="location.href=\\"{href}\\"">📁 {title}</div>'
    html += '</div>'
    return html

def create_extjs_bom():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>多层制造物料清单树 (BOM) · ExtJS ERP</title>
  <link rel="stylesheet" href="./assets/css/extjs.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="extjs-viewport">
    <div class="extjs-topbar">
      <span class="extjs-logo">🏭 ExtJS 7.8 Classic ERP</span>
      <span class="extjs-path">物料工程 / 多层结构 BOM 树形编辑器 / 成本试算</span>
      <div style="margin-left:auto; display:flex; gap:8px;">
        <button class="extjs-btn" onclick="AsterUI.openDrawer('新增子件物料', '<div class=\\'form-group\\'><label>父级总成</label><input class=\\'form-control\\' value=\\'BOM-PEMS-2026-X80 (五轴联动CNC铣削动力头)\\' readonly></div><div class=\\'form-group\\'><label>新增子物料编码</label><input class=\\'form-control\\' placeholder=\\'MAT-BRG-7208-P4\\'></div><div class=\\'form-group\\'><label>单机定额用量</label><input class=\\'form-control\\' value=\\'2.00\\'></div><div class=\\'form-group\\'><label>损耗率 (%)</label><input class=\\'form-control\\' value=\\'0.5\\'></div>')">+ 添加子件物料</button>
        <button class="extjs-btn" onclick="AsterUI.toast('已执行标准成本滚加试算，单台物料成本 ￥42,850.00', 'success')">🧮 成本滚加计算</button>
        <button class="extjs-btn" onclick="location.href='index.html'">返回工作台</button>
      </div>
    </div>

    <div class="extjs-body">
      <div class="extjs-nav">
        <div class="extjs-panel-header">ERP 导航树 (Navigation)</div>
        {get_extjs_sidebar("bom-tree.html")}
      </div>

      <div class="extjs-content">
        <div class="extjs-grid-panel">
          <div class="extjs-panel-header" style="display:flex; justify-content:space-between; align-items:center;">
            <span>层级 BOM 展开表 [产品模型: PEMS-X80 五轴联动加工中心]</span>
            <span style="font-size:12px; font-weight:normal; color:#666;">BOM 版本: Rev-3.2 (已审批生效)</span>
          </div>

          <div class="extjs-toolbar">
            <button class="extjs-btn" onclick="AsterUI.toast('全部节点已展开', 'info')">展开所有层级</button>
            <button class="extjs-btn" onclick="AsterUI.toast('已折叠至顶层总成', 'info')">收起全部</button>
            <input type="text" placeholder="快速过滤物料编码/品名..." style="padding:2px 8px; font-size:12px; border:1px solid #bbb; width:220px;">
          </div>

          <div style="overflow-x:auto;">
            <table class="extjs-table">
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
                <tr style="background:#f1f5f9; font-weight:bold;">
                  <td>0 (顶级成品)</td>
                  <td><code>PRD-CNC-X80</code></td>
                  <td>五轴联动立式加工中心总成</td>
                  <td>自制总装</td>
                  <td>1.00</td>
                  <td>台</td>
                  <td>￥ 380,000.00</td>
                  <td>-</td>
                  <td><button class="extjs-btn" style="padding:2px 6px; font-size:11px;">总览</button></td>
                </tr>
                <tr>
                  <td>├── 1.0 (总成)</td>
                  <td><code>ASM-SPDL-800</code></td>
                  <td>高速电主轴总成 (24000 RPM, HSK-A63)</td>
                  <td>关键自制件</td>
                  <td>1.00</td>
                  <td>套</td>
                  <td>￥ 45,000.00</td>
                  <td>-</td>
                  <td><button class="extjs-btn" style="padding:2px 6px; font-size:11px;">下钻</button></td>
                </tr>
                <tr>
                  <td>│   ├── 1.1 (零件)</td>
                  <td><code>MAT-MOT-75KW</code></td>
                  <td>永磁同步内置主轴电机定子/转子</td>
                  <td>外采件</td>
                  <td>1.00</td>
                  <td>套</td>
                  <td>￥ 18,500.00</td>
                  <td><code>SIEMENS-1FE1</code></td>
                  <td><button class="extjs-btn" style="padding:2px 6px; font-size:11px;">替换</button></td>
                </tr>
                <tr>
                  <td>│   ├── 1.2 (标准件)</td>
                  <td><code>MAT-BRG-7014C</code></td>
                  <td>角接触陶瓷超精密轴承 P4 级别</td>
                  <td>外采件 (SKF)</td>
                  <td>4.00</td>
                  <td>个</td>
                  <td>￥ 3,200.00</td>
                  <td><code>NSK-7014CTY</code></td>
                  <td><button class="extjs-btn" style="padding:2px 6px; font-size:11px;">替换</button></td>
                </tr>
                <tr>
                  <td>├── 2.0 (总成)</td>
                  <td><code>ASM-BED-M01</code></td>
                  <td>高刚性矿物铸件机身床身底座</td>
                  <td>外协铸件</td>
                  <td>1.00</td>
                  <td>件</td>
                  <td>￥ 68,000.00</td>
                  <td>-</td>
                  <td><button class="extjs-btn" style="padding:2px 6px; font-size:11px;">下钻</button></td>
                </tr>
                <tr>
                  <td>├── 3.0 (电气总成)</td>
                  <td><code>ASM-ELEC-CAB</code></td>
                  <td>数控电气控制柜总成 (内含CNC总线驱动)</td>
                  <td>电气组装</td>
                  <td>1.00</td>
                  <td>套</td>
                  <td>￥ 52,000.00</td>
                  <td>-</td>
                  <td><button class="extjs-btn" style="padding:2px 6px; font-size:11px;">下钻</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "ExtJS", "bom-tree.html"), "w", encoding="utf-8") as f:
        f.write(content)

def create_extjs_mrp():
    content = f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>物料需求计划 MRP 计算引擎 · ExtJS ERP</title>
  <link rel="stylesheet" href="./assets/css/extjs.css">
  <link rel="stylesheet" href="../shared/switcher.css">
  <link rel="stylesheet" href="../shared/aster.css">
</head>
<body>
  <div class="extjs-viewport">
    <div class="extjs-topbar">
      <span class="extjs-logo">🏭 ExtJS 7.8 Classic ERP</span>
      <span class="extjs-path">计划与供应链 / 物料需求计划 (MRP) 运算引擎与缺料追溯</span>
      <div style="margin-left:auto; display:flex; gap:8px;">
        <button class="extjs-btn" onclick="AsterUI.openDrawer('执行 MRP 批处理运算', '<div class=\\'form-group\\'><label>运算时间范围</label><input class=\\'form-control\\' value=\\'2026-10-08 至 2026-12-31\\' readonly></div><div class=\\'form-group\\'><label>需求来源</label><div style=\\'display:flex; flex-direction:column; gap:6px;\\'><label><input type=\\'checkbox\\' checked> 待交付销售订单 (SO)</label><label><input type=\\'checkbox\\' checked> 主生产计划 (MPS)</label><label><input type=\\'checkbox\\' checked> 安全库存维持阈值</label></div></div><div class=\\'form-group\\'><label>考虑现有在途采购单 (PO)</label><input type=\\'checkbox\\' checked></div>')">⚡ 执行 MRP 计算</button>
        <button class="extjs-btn" onclick="AsterUI.toast('已一键将 MRP 建议采购项转化为正式采购计划单 (PR)', 'success')">📋 一键转采购申请</button>
        <button class="extjs-btn" onclick="location.href='index.html'">返回工作台</button>
      </div>
    </div>

    <div class="extjs-body">
      <div class="extjs-nav">
        <div class="extjs-panel-header">ERP 导航树 (Navigation)</div>
        {get_extjs_sidebar("mrp-run.html")}
      </div>

      <div class="extjs-content">
        <div class="extjs-grid-panel">
          <div class="extjs-panel-header">MRP 计算结果与缺料预警 (MRP Calculation & Shortage Analysis)</div>

          <div class="extjs-toolbar">
            <span style="font-size:12px; color:#555; margin-right:12px;">本次运算耗时: <strong>14.2秒</strong> | 净需求物料: <strong>28 项</strong></span>
            <button class="extjs-btn" onclick="AsterUI.toast('已过滤仅显示缺料项', 'info')">仅看缺料红色预警</button>
            <button class="extjs-btn" onclick="AsterUI.toast('重置视图', 'info')">显示全部</button>
          </div>

          <div style="overflow-x:auto;">
            <table class="extjs-table">
              <thead>
                <tr>
                  <th>物料编码</th>
                  <th>物料名称规范</th>
                  <th>现有可用库存</th>
                  <th>在途订单量</th>
                  <th>毛需求 (Gross)</th>
                  <th>净需求 (Net)</th>
                  <th>建议补货量</th>
                  <th>需求最晚到货日</th>
                  <th>预警级别</th>
                  <th>建议处置</th>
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
                  <td>2026-10-18</td>
                  <td><span style="color:#b91c1c; font-weight:bold;">🚨 严重缺料阻断</span></td>
                  <td><button class="extjs-btn" onclick="AsterUI.toast('已生成加急采购申请单 PR-202610-098', 'success')">紧急下达PR</button></td>
                </tr>
                <tr style="background:#fef3c7;">
                  <td><code>MAT-MOT-75KW</code></td>
                  <td>永磁同步内置主轴电机</td>
                  <td>4 套</td>
                  <td>10 套</td>
                  <td>18 套</td>
                  <td><strong style="color:#b45309;">-4 套</strong></td>
                  <td><strong>5 套</strong></td>
                  <td>2026-10-25</td>
                  <td><span style="color:#b45309; font-weight:bold;">⚠️ 紧平衡临界</span></td>
                  <td><button class="extjs-btn" onclick="AsterUI.toast('已催办在途采购单', 'info')">催促交期</button></td>
                </tr>
                <tr>
                  <td><code>MAT-SCR-M12X45</code></td>
                  <td>12.9 级高强度镀镍内六角螺栓</td>
                  <td>1,400 件</td>
                  <td>0 件</td>
                  <td>800 件</td>
                  <td>+600 件 (裕量充足)</td>
                  <td>无需采购</td>
                  <td>2026-11-15</td>
                  <td><span style="color:#10b981;">安全</span></td>
                  <td>-</td>
                </tr>
                <tr>
                  <td><code>MAT-OIL-VG68</code></td>
                  <td>美孚导轨抗磨润滑油 (200L 桶)</td>
                  <td>18 桶</td>
                  <td>10 桶</td>
                  <td>12 桶</td>
                  <td>+16 桶</td>
                  <td>无需采购</td>
                  <td>2026-11-30</td>
                  <td><span style="color:#10b981;">安全</span></td>
                  <td>-</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script src="../shared/switcher.js"></script>
  <script src="../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "ExtJS", "mrp-run.html"), "w", encoding="utf-8") as f:
        f.write(content)

# ==================== 5. BigScreen 网络安全风控大屏 ====================

def create_bigscreen_security():
    content = '''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>集团网络安全与反爬风控大屏 · PEMS BigScreen</title>
  <link rel="stylesheet" href="./assets/css/bigscreen.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  <div class="screen-container">
    <header class="screen-header">
      <div class="screen-title">PEMS 集团网络安全与全局风控态势中心</div>
      <div class="screen-subtitle">ASTER THREAT INTELLIGENCE & ZERO-TRUST SECURITY MONITOR</div>
      <div class="screen-time" id="screenTime">2026-10-07 16:55:00</div>
      <div style="position:absolute; right:20px; top:20px; display:flex; gap:10px;">
        <a href="index.html" style="color:#00ffff; text-decoration:none; font-size:13px; border:1px solid #00ffff; padding:4px 10px; border-radius:4px;">返回大屏主屏</a>
        <a href="../index.html" style="color:#888; text-decoration:none; font-size:13px; border:1px solid #444; padding:4px 10px; border-radius:4px;">返回 PEMS</a>
      </div>
    </header>

    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-value" style="color:#00ff88;">0 <small style="font-size:16px;">件</small></div>
        <div class="kpi-label">高危渗透入侵事件</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:#00e5ff;">1,840,290 <small style="font-size:16px;">次</small></div>
        <div class="kpi-label">今日 WAF 防护请求拦截</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:#ffb703;">4,280 <small style="font-size:16px;">个</small></div>
        <div class="kpi-label">恶意爬虫自动熔断 IP</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:#10b981;">100%</div>
        <div class="kpi-label">零信任设备证书合规率</div>
      </div>
    </div>

    <div class="screen-grid" style="grid-template-columns: 2fr 1fr;">
      <div class="panel">
        <div class="panel-header">全局分布式反向代理与抗 DDOS 流量波形</div>
        <div style="height:320px; display:flex; flex-direction:column; justify-content:center; align-items:center; position:relative; overflow:hidden;">
          <svg viewBox="0 0 800 240" style="width:100%; height:100%;">
            <defs>
              <linearGradient id="secGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#00ffff" stop-opacity="0.6"/>
                <stop offset="100%" stop-color="#00ffff" stop-opacity="0.0"/>
              </linearGradient>
            </defs>
            <path d="M 0,180 Q 100,120 200,150 T 400,90 T 600,130 T 800,70 L 800,240 L 0,240 Z" fill="url(#secGrad)"/>
            <path d="M 0,180 Q 100,120 200,150 T 400,90 T 600,130 T 800,70" fill="none" stroke="#00ffff" stroke-width="3"/>
            <!-- 告警点 -->
            <circle cx="400" cy="90" r="6" fill="#ff0055"/>
            <text x="415" y="85" fill="#ff0055" font-size="12">CC 瞬时拦截 25,000 QPS</text>
          </svg>
          <div style="position:absolute; bottom:12px; left:20px; color:#aaa; font-size:12px;">实时流量峰值: 48,200 req/s | 正常业务流量与恶意探测自动分类</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">最新威胁拦截情报流 (Threat Log)</div>
        <div style="display:flex; flex-direction:column; gap:10px; font-size:12px;">
          <div style="padding:10px; background:rgba(255,255,255,0.03); border-left:3px solid #ff0055; border-radius:2px;">
            <div style="color:#ff0055; font-weight:bold;">[SQL注入拦截] 来源: 45.154.255.12</div>
            <div style="color:#888;">URI: /api/v1/auth/login?u=' OR 1=1--</div>
            <div style="color:#666;">策略: WAF 规则库 #942100 自动阻断</div>
          </div>
          <div style="padding:10px; background:rgba(255,255,255,0.03); border-left:3px solid #ffb703; border-radius:2px;">
            <div style="color:#ffb703; font-weight:bold;">[高频爬虫限流] 来源: 194.26.29.110</div>
            <div style="color:#888;">URI: /api/v1/mall/products/sku-batch</div>
            <div style="color:#666;">频率: 180 req/s 突破阈值，封禁 24 小时</div>
          </div>
          <div style="padding:10px; background:rgba(255,255,255,0.03); border-left:3px solid #00ff88; border-radius:2px;">
            <div style="color:#00ff88; font-weight:bold;">[零信任鉴权成功] 来源: 219.143.18.2</div>
            <div style="color:#888;">用户: 集团高级副总裁 (chen.lei)</div>
            <div style="color:#666;">状态: 设备指纹与 FIDO2 硬件密钥校验通过</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    function updateClock() {
      const now = new Date();
      document.getElementById('screenTime').textContent = now.getFullYear() + '-' + 
        String(now.getMonth()+1).padStart(2,'0') + '-' + 
        String(now.getDate()).padStart(2,'0') + ' ' + 
        String(now.getHours()).padStart(2,'0') + ':' + 
        String(now.getMinutes()).padStart(2,'0') + ':' + 
        String(now.getSeconds()).padStart(2,'0');
    }
    setInterval(updateClock, 1000);
    updateClock();
  </script>
  <script src="../shared/switcher.js"></script>
</body>
</html>'''
    with open(os.path.join(BASE_DIR, "BigScreen", "security-ops.html"), "w", encoding="utf-8") as f:
        f.write(content)

# ==================== 6. Web 开发者 API 文档 ====================

def create_web_api_docs():
    dir_path = os.path.join(BASE_DIR, "Web", "pages", "docs")
    os.makedirs(dir_path, exist_ok=True)
    content = '''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>开发者中心与交互式 API 调试文档 · PEMS 开发者门户</title>
  <link rel="stylesheet" href="../../assets/css/web.css">
  <link rel="stylesheet" href="../../../shared/switcher.css">
  <link rel="stylesheet" href="../../../shared/aster.css">
</head>
<body>
  <div class="web-navbar">
    <div class="web-nav-inner">
      <a class="web-logo" href="../../index.html">PEMS Developer</a>
      <div class="web-nav-links">
        <a href="../../index.html" class="web-nav-item">首页</a>
        <a href="../commerce/cart.html" class="web-nav-item">企业商城</a>
        <a href="api-reference.html" class="web-nav-item active">OpenAPI 规范</a>
        <a href="../creator/editor.html" class="web-nav-item">文档共创</a>
      </div>
      <div style="margin-left:auto; display:flex; gap:10px;">
        <button class="web-btn" onclick="AsterUI.toast('已复制全局 Authorization 认证 Header 示例', 'success')">📋 复制 Token</button>
        <a href="../../../index.html" class="web-btn web-btn-primary">返回 PEMS 导航</a>
      </div>
    </div>
  </div>

  <div style="max-width:1200px; margin:40px auto; padding:0 24px; display:grid; grid-template-columns:260px 1fr; gap:40px;">
    <!-- 左侧 API 目录 -->
    <div>
      <div style="font-weight:700; margin-bottom:12px; color:var(--text-primary);">ASTER 核心 API 组</div>
      <div style="display:flex; flex-direction:column; gap:4px; font-size:14px;">
        <a href="#auth" style="padding:8px 12px; background:rgba(0,0,0,0.05); border-radius:4px; text-decoration:none; color:inherit; font-weight:600;">🔐 认证与租户路由 (Auth)</a>
        <a href="#erp" style="padding:8px 12px; border-radius:4px; text-decoration:none; color:var(--text-secondary);">📦 ERP 采购与库存 (ERP)</a>
        <a href="#mes" style="padding:8px 12px; border-radius:4px; text-decoration:none; color:var(--text-secondary);">🏭 MES 车间工单排产 (MES)</a>
        <a href="#mall" style="padding:8px 12px; border-radius:4px; text-decoration:none; color:var(--text-secondary);">🛍️ 会员商城与支付 (Mall)</a>
      </div>
    </div>

    <!-- 右侧 API 调试交互台 -->
    <div>
      <div id="auth" style="margin-bottom:40px;">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
          <span style="background:#10b981; color:#fff; padding:3px 10px; border-radius:4px; font-weight:bold; font-size:12px;">POST</span>
          <code style="font-size:18px; font-weight:700;">/api/v1/auth/token</code>
        </div>
        <p style="color:var(--text-secondary); margin:0 0 16px;">获取或刷新 JWT 访问凭据，支持账号密码、OAuth2 客户端凭据与单点登录回调。</p>

        <div style="background:#1e1e1e; color:#d4d4d4; padding:20px; border-radius:8px; font-family:monospace; font-size:13px; margin-bottom:16px;">
          <div style="color:#6a9955;">// 请求参数示例 (JSON)</div>
          <div>&#123;</div>
          <div style="padding-left:20px;"><span style="color:#9cdcfe;">"grant_type"</span>: <span style="color:#ce9178;">"client_credentials"</span>,</div>
          <div style="padding-left:20px;"><span style="color:#9cdcfe;">"client_id"</span>: <span style="color:#ce9178;">"ak_live_79a2f180be14"</span>,</div>
          <div style="padding-left:20px;"><span style="color:#9cdcfe;">"client_secret"</span>: <span style="color:#ce9178;">"sk_live_aster_9921b7"</span></div>
          <div>&#125;</div>
        </div>

        <button class="web-btn web-btn-primary" onclick="testApi(this)">⚡ 立即发送测试请求 (Live Try)</button>
        <div id="apiResult" style="display:none; margin-top:16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:16px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
            <strong style="color:#10b981;">HTTP 200 OK (耗时: 12ms)</strong>
            <span style="color:#888; font-size:12px;">TraceId: 8903a2c4-d5d5-4cf4</span>
          </div>
          <pre style="margin:0; font-size:12px; color:#333;">&#123;
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 7200,
  "scope": "aster.erp.purchase:read aster.erp.inventory:write"
&#125;</pre>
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
      }, 350);
    }
  </script>
  <script src="../../../shared/switcher.js"></script>
  <script src="../../../shared/aster.js"></script>
</body>
</html>'''
    with open(os.path.join(dir_path, "api-reference.html"), "w", encoding="utf-8") as f:
        f.write(content)

def main():
    print("=== 开始批量生成扩展核心业务页面 ===")
    create_admin_tenant()
    create_admin_api_tokens()
    create_admin_notifications()
    create_netflix_search()
    create_netflix_profile()
    create_partner_bidding()
    create_partner_finance()
    create_extjs_bom()
    create_extjs_mrp()
    create_bigscreen_security()
    create_web_api_docs()
    print("[SUCCESS] 11 个全新高价值业务页面生成完毕！")

if __name__ == "__main__":
    main()
