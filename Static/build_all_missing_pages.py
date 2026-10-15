# -*- coding: utf-8 -*-
"""
PEMS 静态站点扩展生成器
补齐 AdminWeb, ExtJS, PartnerPortal, BigScreen, Electron, Wpf, H5, UniApp, UniAppWork 的重要业务子页面
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static"

def save_html(rel_path, content):
    full_path = os.path.join(BASE_DIR, rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, "w", encoding="utf-8") as f:
        f.write(content.strip())
    print(f"[OK] Generated: {rel_path}")

# ==========================================
# 1. AdminWeb 补齐
# ==========================================

def build_adminweb_pages():
    side_nav = """
    <aside class="admin-side">
      <a class="aster-brand" href="../index.html">
        <span class="aster-mark">a</span>
        <span><strong>Aster Admin</strong><small>管理与运营中台</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label">ERP / 供应链</div>
        <a class="nav-item {act_overview}" href="../index.html"><i class="nav-dot"></i><span>总览</span></a>
        <a class="nav-item {act_master}" href="master-data.html"><i class="nav-dot"></i><span>基础物料</span></a>
        <a class="nav-item {act_order}" href="order-detail.html"><i class="nav-dot"></i><span>业务单据</span></a>
        <a class="nav-item {act_workflow}" href="workflow.html"><i class="nav-dot"></i><span>流程办理</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">运营与治理</div>
        <a class="nav-item {act_users}" href="users-permissions.html"><i class="nav-dot"></i><span>组织与权限</span></a>
        <a class="nav-item {act_mall}" href="mall-ops.html"><i class="nav-dot"></i><span>商城运营</span></a>
        <a class="nav-item {act_audit}" href="content-audit.html"><i class="nav-dot"></i><span>内容风控</span></a>
        <a class="nav-item {act_reports}" href="reports.html"><i class="nav-dot"></i><span>经营报表</span></a>
        <a class="nav-item {act_logs}" href="system-logs.html"><i class="nav-dot"></i><span>审计与日志</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">快速跳转</div>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏</span></a>
        <a class="nav-item" href="../../Netflix/index.html"><i class="nav-dot"></i><span>🎬 Netflix影院</span></a>
      </div>
    </aside>
    """

    top_header = """
    <header class="admin-top">
      <span class="tag">福州总部</span>
      <span class="tag accent">PostgreSQL · aster</span>
      <div class="grow"></div>
      <button class="btn small" data-theme-toggle>切换<span data-theme-label>深色</span></button>
      <div class="avatar" title="当前登录：系统超管 辉">辉</div>
    </header>
    """

    # 1.1 组织与权限
    users_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>组织与权限 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_nav.format(act_overview="", act_master="", act_order="", act_workflow="", act_users="active", act_mall="", act_audit="", act_reports="", act_logs="")}
  {top_header}
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">组织与权限 (RBAC)</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Organization & RBAC Security</div>
        <h1>组织架构与多租户权限矩阵</h1>
        <p>基于 RBAC + 数据范围策略的统一权限管理，支持细粒度按钮级鉴权与行级安全规则。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="导入组织架构">同步企业微信组织</button>
        <button class="btn primary" data-mock-action="新增用户或角色">＋ 新增用户 / 角色</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>企业成员总数</small><strong>1,482</strong><span class="trend">本月新增 38 人</span></div>
      <div class="metric"><small>定义系统角色</small><strong>24</strong><span class="muted">含 5 个内置角色</span></div>
      <div class="metric"><small>活跃租户数</small><strong>16</strong><span class="tag success">全部正常</span></div>
      <div class="metric"><small>权限异常审计</small><strong>0</strong><span class="muted">实时合规基线合格</span></div>
    </section>

    <div style="display:grid; grid-template-columns: 280px 1fr; gap:20px;">
      <!-- 左侧部门组织树 -->
      <div class="panel panel-pad" style="background:var(--surface);">
        <div class="panel-title">
          <h3>部门架构树</h3>
          <span class="tag small">5 层级</span>
        </div>
        <div style="margin:12px 0;">
          <input class="input" placeholder="过滤部门或负责人..." style="width:100%;">
        </div>
        <ul style="list-style:none; padding:0; margin:0; font-size:13px; line-height:2.2;">
          <li style="font-weight:700; cursor:pointer;">📁 福建星辉实业集团 (总部)
            <ul style="list-style:none; padding-left:18px; font-weight:normal;">
              <li style="color:var(--accent); font-weight:600;">├─ 🏢 集团行政与人力资源部 (32人)</li>
              <li>├─ 💰 集团财务与资金结算中心 (18人)</li>
              <li>├─ 🏭 智能制造事业部 (860人)
                <ul style="list-style:none; padding-left:18px; color:var(--muted);">
                  <li>├─ 一分厂 / 精密冲压车间 (310人)</li>
                  <li>├─ 二分厂 / 表面电镀车间 (280人)</li>
                  <li>└─ 三分厂 / 智能组装车间 (270人)</li>
                </ul>
              </li>
              <li>├─ 📦 供应链与外部协同采购部 (42人)</li>
              <li>└─ 💻 数字信息与架构研发中心 (120人)</li>
            </ul>
          </li>
        </ul>
      </div>

      <!-- 右侧成员与角色权限矩阵 -->
      <div>
        <div class="filter-strip" style="margin-top:0;">
          <input class="input" placeholder="输入姓名 / 工号 / 手机号..." style="width:220px;">
          <select class="select">
            <option>全部角色</option>
            <option>超级管理员 (SysAdmin)</option>
            <option>财务审核主管 (FinanceMgr)</option>
            <option>供应链工程师 (ScmEngineer)</option>
            <option>车间调度员 (MesDispatcher)</option>
          </select>
          <select class="select">
            <option>数据权限范围: 全部</option>
            <option>仅本人数据</option>
            <option>本部门及下级部门</option>
            <option>全部机构数据</option>
          </select>
          <button class="btn">查询</button>
          <div class="grow"></div>
          <button class="btn small">批量授权</button>
          <button class="btn small">导出清单</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>工号</th>
                <th>姓名</th>
                <th>所属部门</th>
                <th>业务角色</th>
                <th>数据权限</th>
                <th>最近登录</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>EMP-00101</strong></td>
                <td>林辰 <span class="tag small accent">超管</span></td>
                <td>数字信息中心</td>
                <td><span class="tag">SysAdmin</span></td>
                <td>全部集团机构</td>
                <td>10-07 15:42 (福州)</td>
                <td><span class="tag success">正常</span></td>
                <td><button class="btn small" data-mock-action="配置权限">配权</button></td>
              </tr>
              <tr>
                <td><strong>EMP-00214</strong></td>
                <td>沈念</td>
                <td>财务与资金结算中心</td>
                <td><span class="tag">FinanceMgr</span></td>
                <td>本部门及下属账套</td>
                <td>10-07 14:18 (厦门)</td>
                <td><span class="tag success">正常</span></td>
                <td><button class="btn small" data-mock-action="配置权限">配权</button></td>
              </tr>
              <tr>
                <td><strong>EMP-00508</strong></td>
                <td>陈明辉</td>
                <td>智能制造一分厂</td>
                <td><span class="tag">MesDispatcher</span></td>
                <td>仅限一分厂车间</td>
                <td>10-07 11:30 (福清)</td>
                <td><span class="tag success">正常</span></td>
                <td><button class="btn small" data-mock-action="配置权限">配权</button></td>
              </tr>
              <tr>
                <td><strong>EMP-00892</strong></td>
                <td>黄子涵</td>
                <td>供应链与采购部</td>
                <td><span class="tag">ScmEngineer</span></td>
                <td>本部门供应商范围</td>
                <td>昨天 18:22 (福州)</td>
                <td><span class="tag success">正常</span></td>
                <td><button class="btn small" data-mock-action="配置权限">配权</button></td>
              </tr>
              <tr>
                <td><strong>EMP-00913</strong></td>
                <td>刘伟强</td>
                <td>精密冲压车间</td>
                <td><span class="tag">Operator</span></td>
                <td>仅本人报工</td>
                <td>09-28 09:12 (泉州)</td>
                <td><span class="tag warning">已冻结</span></td>
                <td><button class="btn small" data-mock-action="配置权限">解冻</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("AdminWeb/pages/users-permissions.html", users_html)

    # 1.2 商城运营
    mall_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>商城运营 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_nav.format(act_overview="", act_master="", act_order="", act_workflow="", act_users="", act_mall="active", act_audit="", act_reports="", act_logs="")}
  {top_header}
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">商城与会员营销</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">E-Commerce & Marketing Center</div>
        <h1>商城商品运营与促销活动</h1>
        <p>B2B 企业级商品上架、价格梯度体系、满减/秒杀营销券与积分兑换闭环。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="营销活动日历">营销日历</button>
        <button class="btn primary" data-mock-action="发布新商品">＋ 发布商品 SKU</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>今日商城 GMV</small><strong>¥ 842,600</strong><span class="trend">+18.4% 环比昨日</span></div>
      <div class="metric"><small>待发货订单数</small><strong>156</strong><span class="tag warning">24 单加急</span></div>
      <div class="metric"><small>在线 SKU 数量</small><strong>3,419</strong><span class="muted">低库存预警 12 款</span></div>
      <div class="metric"><small>优惠券核销率</small><strong>42.8%</strong><span class="trend">提升 5.2%</span></div>
    </section>

    <div class="filter-strip">
      <input class="input" placeholder="输入商品名称 / SKU / 条码..." style="width:240px;">
      <select class="select">
        <option>全部分类</option>
        <option>工业标准件 / 螺丝紧固</option>
        <option>高分子密封材料</option>
        <option>工业测量检测仪器</option>
        <option>工厂劳保安防用品</option>
      </select>
      <select class="select">
        <option>全部上架状态</option>
        <option>在售中 (Active)</option>
        <option>已下架 (Draft)</option>
        <option>缺货下架 (Out of Stock)</option>
      </select>
      <button class="btn">筛选</button>
      <div class="grow"></div>
      <button class="btn small">批量调价</button>
      <button class="btn small">一键补货通知</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>商品图/SKU</th>
            <th>商品名称</th>
            <th>品类</th>
            <th>B端阶梯指导价</th>
            <th>当前可用库存</th>
            <th>月销量</th>
            <th>营销活动</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>SKU-8921-A</strong></td>
            <td><strong>高强度内六角螺栓 M12×40 (304不锈钢)</strong></td>
            <td>标准紧固件</td>
            <td>¥ 1.85 ~ ¥ 2.20 / 件</td>
            <td><strong>182,000 件</strong></td>
            <td>45,000 件</td>
            <td><span class="tag accent">阶梯返点 3%</span></td>
            <td><span class="tag success">销售中</span></td>
            <td><button class="btn small" data-mock-action="编辑商品">编辑</button> <button class="btn small" data-mock-action="下架">下架</button></td>
          </tr>
          <tr>
            <td><strong>SKU-9940-C</strong></td>
            <td><strong>工业级耐高温氟橡胶密封圈 (O型圈 50mm)</strong></td>
            <td>密封材料</td>
            <td>¥ 8.50 ~ ¥ 10.00 / 条</td>
            <td><strong style="color:var(--danger, #ef4444);">450 条 (警戒)</strong></td>
            <td>8,200 条</td>
            <td><span class="tag warning">满 5000 减 300</span></td>
            <td><span class="tag success">销售中</span></td>
            <td><button class="btn small" data-mock-action="编辑商品">编辑</button> <button class="btn small" data-mock-action="快速入库补货">加急补货</button></td>
          </tr>
          <tr>
            <td><strong>SKU-1049-F</strong></td>
            <td><strong>激光测距测厚一体传感器 (RS485通信)</strong></td>
            <td>智能传感</td>
            <td>¥ 1,280.00 / 台</td>
            <td><strong>38 台</strong></td>
            <td>14 台</td>
            <td><span class="tag">企业专享 95 折</span></td>
            <td><span class="tag success">销售中</span></td>
            <td><button class="btn small" data-mock-action="编辑商品">编辑</button></td>
          </tr>
          <tr>
            <td><strong>SKU-0041-X</strong></td>
            <td><strong>重型防砸防穿刺透气劳保鞋 (国标四级)</strong></td>
            <td>安防劳保</td>
            <td>¥ 89.00 / 双</td>
            <td><strong>0 双 (已售罄)</strong></td>
            <td>1,200 双</td>
            <td><span class="tag muted">无</span></td>
            <td><span class="tag">缺货下架</span></td>
            <td><button class="btn small" data-mock-action="上架">重新上架</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("AdminWeb/pages/mall-ops.html", mall_html)

    # 1.3 内容风控与合规治理
    audit_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>内容风控 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_nav.format(act_overview="", act_master="", act_order="", act_workflow="", act_users="", act_mall="", act_audit="active", act_reports="", act_logs="")}
  {top_header}
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">内容风控与合规治理</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Content Security & Compliance</div>
        <h1>社区与社交内容审核工作台</h1>
        <p>集成多模态 AI 自动机审过滤与人工二次复核机制，全面保障企业知识社区与问答合规安全。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="敏感词词库管理">敏感词黑白名单 (1,240条)</button>
        <button class="btn primary" data-mock-action="一键批量通过待审项">批量合规放行</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>今日机审拦截</small><strong>128 件</strong><span class="trend">准确率 99.2%</span></div>
      <div class="metric"><small>待人工复核队列</small><strong>9 件</strong><span class="tag warning">2 件超 30 分钟</span></div>
      <div class="metric"><small>用户恶意举报数</small><strong>4 起</strong><span class="muted">已驳回 3 起</span></div>
      <div class="metric"><small>账号处罚记录</small><strong>3 人</strong><span class="tag danger">禁言 7 天</span></div>
    </section>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>工单单号</th>
            <th>内容类型</th>
            <th>发布作者</th>
            <th>文本/图片摘要</th>
            <th>AI 风控命中规则</th>
            <th>置信度</th>
            <th>送审时间</th>
            <th>操作处置</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>AUD-202610-091</strong></td>
            <td><span class="tag">论坛帖子</span></td>
            <td>张工 (模具设计部)</td>
            <td>《关于新批次冲压件模具公差参数的内部疑虑与调整建议...》</td>
            <td><span class="tag warning">涉密敏感词 (图纸公差密级)</span></td>
            <td><strong>88.4%</strong></td>
            <td>10-07 15:30</td>
            <td><button class="btn small success" data-mock-action="通过">通过发布</button> <button class="btn small" data-mock-action="打回修改">打回要求脱敏</button></td>
          </tr>
          <tr>
            <td><strong>AUD-202610-088</strong></td>
            <td><span class="tag accent">知识库评论</span></td>
            <td>供应商代表-德尔精密</td>
            <td>“此供应商结算周期存在不实情况，请采购部林经理尽快私下联系我微信...”</td>
            <td><span class="tag danger">诱导私下交易 / 手机微信引流</span></td>
            <td><strong>96.8%</strong></td>
            <td>10-07 14:10</td>
            <td><button class="btn small danger" data-mock-action="直接删除并警告">删帖并警告</button> <button class="btn small" data-mock-action="禁言">禁言3天</button></td>
          </tr>
          <tr>
            <td><strong>AUD-202610-072</strong></td>
            <td><span class="tag">用户头像</span></td>
            <td>新入职学员-王浩</td>
            <td>[用户上传 JPG 图片: 带有外站非官方第三方二维码]</td>
            <td><span class="tag warning">OCR 识别外链二维码</span></td>
            <td><strong>99.1%</strong></td>
            <td>10-07 11:22</td>
            <td><button class="btn small" data-mock-action="重置为默认头像">重置头像</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("AdminWeb/pages/content-audit.html", audit_html)

    # 1.4 经营报表与分析
    reports_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>经营报表 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_nav.format(act_overview="", act_master="", act_order="", act_workflow="", act_users="", act_mall="", act_audit="", act_reports="active", act_logs="")}
  {top_header}
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">多维经营报表与财务对账</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Financial Analytics & BI Reports</div>
        <h1>集团多维经营指标与财务损益分析</h1>
        <p>集成 ERP 生产成本、采购支出、应收应付结算及各事业部利润贡献综合分析大表。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="导出PDF简报">导出董事会简报 (PDF)</button>
        <button class="btn primary" data-mock-action="导出Excel明细">导出原始数据 (Excel)</button>
      </div>
    </div>

    <div class="filter-strip">
      <select class="select">
        <option>核算期间: 2026年 第三季度 (Q3)</option>
        <option>2026年 9月份</option>
        <option>2026年 8月份</option>
        <option>2026年 全年累计</option>
      </select>
      <select class="select">
        <option>业务单元: 全部事业部</option>
        <option>智能制造事业部</option>
        <option>海外出口业务部</option>
        <option>供应链服务中心</option>
      </select>
      <button class="btn">更新报表</button>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>季度营业总收入</small><strong>¥ 124,580,000</strong><span class="trend">同比增长 14.6%</span></div>
      <div class="metric"><small>综合毛利率</small><strong>28.4%</strong><span class="trend">+1.2% 优化</span></div>
      <div class="metric"><small>生产制造成本</small><strong>¥ 89,200,000</strong><span class="muted">单位能耗下降 4.3%</span></div>
      <div class="metric"><small>应收账款周转天数</small><strong>41 天</strong><span class="tag success">优于行业均值 55 天</span></div>
    </section>

    <div class="panel panel-pad" style="background:var(--surface); margin-bottom:24px;">
      <div class="panel-title">
        <h3>各事业部核心指标分解明细 (单位：万元)</h3>
        <span class="tag">未经审计参考值</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>事业部 / 分支</th>
              <th>营业收入</th>
              <th>主营业务成本</th>
              <th>毛利</th>
              <th>毛利率</th>
              <th>研发投入</th>
              <th>净利润</th>
              <th>预算达成率</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>智能制造一分厂 (冲压)</strong></td>
              <td>¥ 4,820.0</td>
              <td>¥ 3,420.0</td>
              <td>¥ 1,400.0</td>
              <td>29.0%</td>
              <td>¥ 240.0</td>
              <td><strong>¥ 980.0</strong></td>
              <td><span class="tag success">108.4%</span></td>
            </tr>
            <tr>
              <td><strong>智能制造二分厂 (电镀)</strong></td>
              <td>¥ 3,650.0</td>
              <td>¥ 2,710.0</td>
              <td>¥ 940.0</td>
              <td>25.8%</td>
              <td>¥ 180.0</td>
              <td><strong>¥ 620.0</strong></td>
              <td><span class="tag success">102.1%</span></td>
            </tr>
            <tr>
              <td><strong>智能制造三分厂 (组装)</strong></td>
              <td>¥ 2,980.0</td>
              <td>¥ 2,050.0</td>
              <td>¥ 930.0</td>
              <td>31.2%</td>
              <td>¥ 310.0</td>
              <td><strong>¥ 580.0</strong></td>
              <td><span class="tag">98.5%</span></td>
            </tr>
            <tr>
              <td><strong>供应链与电商中心</strong></td>
              <td>¥ 1,008.0</td>
              <td>¥ 740.0</td>
              <td>¥ 268.0</td>
              <td>26.6%</td>
              <td>¥ 90.0</td>
              <td><strong>¥ 150.0</strong></td>
              <td><span class="tag success">112.0%</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("AdminWeb/pages/reports.html", reports_html)

    # 1.5 审计与系统日志
    logs_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>系统审计与日志 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side_nav.format(act_overview="", act_master="", act_order="", act_workflow="", act_users="", act_mall="", act_audit="", act_reports="", act_logs="active")}
  {top_header}
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">系统审计与链路日志</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Serilog & Distributed Trace Observability</div>
        <h1>统一审计日志与分布式链路追踪</h1>
        <p>基于 TraceId 全链路透传监控，实时抓取 ASP.NET Core API、SqlSugar ORM 与 Redis 缓存性能指标。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="清理历史临时日志">日志归档策略</button>
        <button class="btn primary" data-mock-action="刷新实时流">⟳ 刷新实时流</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>API 平均响应耗时 (P95)</small><strong>28 ms</strong><span class="tag success">极速运行</span></div>
      <div class="metric"><small>PostgreSQL 慢查询 (>200ms)</small><strong>0 次</strong><span class="muted">索引覆盖率 99.4%</span></div>
      <div class="metric"><small>Redis 缓存命中率</small><strong>97.8%</strong><span class="trend">内存占用 412 MB</span></div>
      <div class="metric"><small>未处理 Unhandled Exception</small><strong>0</strong><span class="tag success">稳定运行 42 天</span></div>
    </section>

    <div class="filter-strip">
      <input class="input" placeholder="按 TraceId 过滤 (如: 00-4bf92f35...)" style="width:280px;">
      <select class="select">
        <option>日志级别: Information 及以上</option>
        <option>Warning (告警)</option>
        <option>Error (严重错误)</option>
        <option>Debug / Trace</option>
      </select>
      <select class="select">
        <option>来源模块: 全部</option>
        <option>Core.Auth.Jwt</option>
        <option>Core.Erp.WorkOrder</option>
        <option>Core.Scm.Purchase</option>
        <option>Core.Host.Middleware</option>
      </select>
      <button class="btn">查询日志</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>时间戳 (UTC+8)</th>
            <th>级别</th>
            <th>TraceId</th>
            <th>耗时</th>
            <th>操作人员</th>
            <th>请求路由 / 事件描述</th>
            <th>状态码</th>
          </tr>
        </thead>
        <tbody style="font-family:monospace; font-size:12px;">
          <tr>
            <td>16:24:12.802</td>
            <td><span class="tag success">INFO</span></td>
            <td><span title="TraceId">00-9a8f21e8-7821</span></td>
            <td>14ms</td>
            <td>林辰 (SysAdmin)</td>
            <td>GET /api/v1/erp/work-orders?page=1&size=20</td>
            <td><span class="tag success">200 OK</span></td>
          </tr>
          <tr>
            <td>16:23:55.120</td>
            <td><span class="tag success">INFO</span></td>
            <td><span title="TraceId">00-8b1034f2-9901</span></td>
            <td>38ms</td>
            <td>沈念 (Finance)</td>
            <td>POST /api/v1/finance/invoice/verify</td>
            <td><span class="tag success">200 OK</span></td>
          </tr>
          <tr>
            <td>16:21:40.054</td>
            <td><span class="tag warning">WARN</span></td>
            <td><span title="TraceId">00-3cc7121b-6410</span></td>
            <td>182ms</td>
            <td>系统定时器 (Cron)</td>
            <td>aster:cache:sync 出现短暂网络重试抖动，第 2 次重试成功</td>
            <td><span class="tag warning">RETRY</span></td>
          </tr>
          <tr>
            <td>16:19:02.941</td>
            <td><span class="tag success">INFO</span></td>
            <td><span title="TraceId">00-fa098231-1029</span></td>
            <td>22ms</td>
            <td>陈明辉 (MES)</td>
            <td>PUT /api/v1/mes/work-order/status (WO-202610-001 -> 生产中)</td>
            <td><span class="tag success">200 OK</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("AdminWeb/pages/system-logs.html", logs_html)

# ==========================================
# 2. ExtJS 补齐 (高密工业级 ERP/MES/财务表格)
# ==========================================

def build_extjs_pages():
    extjs_side = """
    <aside class="admin-side" style="background:#1e293b; color:#cbd5e1; border-right:1px solid #334155;">
      <a class="aster-brand" href="../index.html" style="color:#f8fafc;">
        <span class="aster-mark" style="background:#0ea5e9;">E</span>
        <span><strong>ExtJS Enterprise</strong><small>重度桌面 ERP / MES</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">制造与执行 (MES)</div>
        <a class="nav-item {act_inv}" href="inventory.html"><i class="nav-dot"></i><span>仓储物料库存</span></a>
        <a class="nav-item {act_wo}" href="work-orders.html"><i class="nav-dot"></i><span>生产排产工单</span></a>
        <a class="nav-item {act_disp}" href="dispatch.html"><i class="nav-dot"></i><span>车间派工看板</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">供应链与财务</div>
        <a class="nav-item {act_po}" href="purchase.html"><i class="nav-dot"></i><span>采购计划与订单</span></a>
        <a class="nav-item {act_invc}" href="sales-invoice.html"><i class="nav-dot"></i><span>财务开票与对账</span></a>
        <a class="nav-item {act_asset}" href="asset-depreciation.html"><i class="nav-dot"></i><span>固定资产与折旧</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">其他端</div>
        <a class="nav-item" href="../../AdminWeb/index.html"><i class="nav-dot"></i><span>AdminWeb 中台</span></a>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏工作台</span></a>
      </div>
    </aside>
    """

    # 2.1 MES 生产工单
    wo_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>生产排产工单 · ExtJS Enterprise</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {extjs_side.format(act_inv="", act_wo="active", act_disp="", act_po="", act_invc="", act_asset="")}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">ExtJS 7.7 Classic Mode</span>
    <span class="tag">MES 引擎就绪</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar" style="background:#0284c7;">工</div>
  </header>
  <nav class="admin-tabs" style="background:#1e293b; border-bottom:1px solid #334155;">
    <a class="work-tab" href="../index.html">ExtJS工作台</a>
    <a class="work-tab active">MES 生产工单流转台账</a>
  </nav>
  <main class="admin-main" style="padding:16px;">
    <div style="background:var(--surface); border:1px solid var(--border); padding:10px 14px; margin-bottom:12px; display:flex; align-items:center; gap:12px; border-radius:4px;">
      <b style="font-size:14px;">[Ext.grid.Panel] 生产执行工单主视图</b>
      <div class="grow"></div>
      <button class="btn small primary" data-mock-action="下发工单">＋ 下发新排产单</button>
      <button class="btn small" data-mock-action="锁机维护">报工数据锁定</button>
      <button class="btn small" data-mock-action="导出CSV">导出 Ext.data.Store (CSV)</button>
    </div>

    <div class="filter-strip" style="padding:8px; margin-bottom:12px;">
      <input class="input" placeholder="输入工单号 (WO-...)" style="width:160px; font-size:12px;">
      <select class="select" style="font-size:12px;">
        <option>全部车间 (冲压/电镀/装配)</option>
        <option>一车间 (精密冲压)</option>
        <option>二车间 (表面电镀)</option>
        <option>三车间 (总成装配)</option>
      </select>
      <select class="select" style="font-size:12px;">
        <option>工单状态: 全部</option>
        <option>已排产 (Scheduled)</option>
        <option>生产中 (In Progress)</option>
        <option>质检中 (IQC/FQC)</option>
        <option>已完工 (Completed)</option>
      </select>
      <button class="btn small">执行过滤</button>
    </div>

    <div class="table-wrap" style="border:1px solid var(--border); max-height:600px; overflow:auto;">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead style="background:var(--surface); position:sticky; top:0;">
          <tr>
            <th>工单编号</th>
            <th>产品物料号</th>
            <th>产品规格描述</th>
            <th>计划数量</th>
            <th>实际投产</th>
            <th>已完成量</th>
            <th>合格率</th>
            <th>主操工号</th>
            <th>计划交期</th>
            <th>工序状态</th>
            <th>动作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>WO-202610-001</strong></td>
            <td>PRD-304-BOX</td>
            <td>不锈钢精密配电箱外壳 (防水IP67)</td>
            <td>2,000 套</td>
            <td>2,050 套</td>
            <td>1,840 套</td>
            <td><strong style="color:#10b981;">99.4%</strong></td>
            <td>EMP-00508 (陈明辉)</td>
            <td>2026-10-12</td>
            <td><span class="tag accent">冲压成型中</span></td>
            <td><button class="btn small" data-mock-action="报工详情">报工</button></td>
          </tr>
          <tr>
            <td><strong>WO-202610-002</strong></td>
            <td>PRD-CU-BRACKET</td>
            <td>高导电无氧铜折弯支架 (镀银表面)</td>
            <td>5,000 件</td>
            <td>5,100 件</td>
            <td>5,000 件</td>
            <td><strong style="color:#10b981;">99.8%</strong></td>
            <td>EMP-00512 (张勇)</td>
            <td>2026-10-08</td>
            <td><span class="tag warning">FQC终检中</span></td>
            <td><button class="btn small" data-mock-action="报工详情">检验</button></td>
          </tr>
          <tr>
            <td><strong>WO-202610-003</strong></td>
            <td>PRD-M12-SCREW</td>
            <td>定制高强度双头螺柱 (M12×120)</td>
            <td>10,000 根</td>
            <td>10,000 根</td>
            <td>10,000 根</td>
            <td><strong>100.0%</strong></td>
            <td>EMP-00533 (周强)</td>
            <td>2026-10-05</td>
            <td><span class="tag success">已入库完工</span></td>
            <td><button class="btn small" data-mock-action="报工详情">归档</button></td>
          </tr>
          <tr>
            <td><strong>WO-202610-004</strong></td>
            <td>PRD-ROBOT-ARM</td>
            <td>六轴协作机械臂底座铸铝加工</td>
            <td>300 件</td>
            <td>300 件</td>
            <td>45 件</td>
            <td><strong>97.8%</strong></td>
            <td>EMP-00599 (王亮)</td>
            <td>2026-10-20</td>
            <td><span class="tag">CNC初切削</span></td>
            <td><button class="btn small" data-mock-action="报工详情">报工</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("ExtJS/pages/work-orders.html", wo_html)

    # 2.2 销售开票与对账
    invoice_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>财务开票与应收对账 · ExtJS Enterprise</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {extjs_side.format(act_inv="", act_wo="", act_disp="", act_po="", act_invc="active", act_asset="")}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">金税四期直连模块</span>
    <span class="tag">应收账款总额: ¥ 28,400,000</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar" style="background:#059669;">财</div>
  </header>
  <nav class="admin-tabs" style="background:#1e293b; border-bottom:1px solid #334155;">
    <a class="work-tab" href="../index.html">ExtJS工作台</a>
    <a class="work-tab active">增值税专用发票开具与对账认领</a>
  </nav>
  <main class="admin-main" style="padding:16px;">
    <div class="filter-strip" style="padding:8px; margin-bottom:12px;">
      <input class="input" placeholder="输入发票代码 / 客户全称..." style="width:220px; font-size:12px;">
      <select class="select" style="font-size:12px;">
        <option>发票状态: 全部</option>
        <option>已开具待寄送</option>
        <option>对方已确认签收</option>
        <option>款项已全额核销</option>
        <option>红冲作废</option>
      </select>
      <button class="btn small">检索开票台账</button>
      <div class="grow"></div>
      <button class="btn small primary" data-mock-action="批量申请开票">批量金税开票</button>
      <button class="btn small" data-mock-action="对账函生成">生成往来对账函</button>
    </div>

    <div class="table-wrap" style="border:1px solid var(--border);">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead>
          <tr>
            <th>发票号码</th>
            <th>购买方客户名称</th>
            <th>纳税人识别号</th>
            <th>价税合计 (元)</th>
            <th>税率</th>
            <th>关联出库单</th>
            <th>开票日期</th>
            <th>款项认领</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>263520000012</strong></td>
            <td>比亚迪汽车工业有限公司 (常州基地)</td>
            <td>91440300795412891K</td>
            <td><strong>¥ 1,428,500.00</strong></td>
            <td>13%</td>
            <td>CK-202610-091</td>
            <td>2026-10-06</td>
            <td><span class="tag success">已全额到账核销</span></td>
            <td><button class="btn small" data-mock-action="查看发票PDF">电子发票</button></td>
          </tr>
          <tr>
            <td><strong>263520000013</strong></td>
            <td>宁德时代新能源科技股份有限公司</td>
            <td>91350900587529188M</td>
            <td><strong>¥ 3,890,200.00</strong></td>
            <td>13%</td>
            <td>CK-202610-098</td>
            <td>2026-10-05</td>
            <td><span class="tag warning">承兑汇票锁定中 (90天)</span></td>
            <td><button class="btn small" data-mock-action="查看发票PDF">电子发票</button></td>
          </tr>
          <tr>
            <td><strong>263520000014</strong></td>
            <td>阳光电源股份有限公司</td>
            <td>91340100704938190X</td>
            <td><strong>¥ 820,000.00</strong></td>
            <td>13%</td>
            <td>CK-202610-104</td>
            <td>2026-10-02</td>
            <td><span class="tag">未到款 (信用期内)</span></td>
            <td><button class="btn small" data-mock-action="催收通知">催款函</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("ExtJS/pages/sales-invoice.html", invoice_html)

    # 2.3 固定资产与折旧
    asset_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>固定资产与折旧测算 · ExtJS Enterprise</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {extjs_side.format(act_inv="", act_wo="", act_disp="", act_po="", act_invc="", act_asset="active")}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">企业固定资产账卡物一致性管理</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar" style="background:#475569;">资</div>
  </header>
  <nav class="admin-tabs" style="background:#1e293b; border-bottom:1px solid #334155;">
    <a class="work-tab" href="../index.html">ExtJS工作台</a>
    <a class="work-tab active">固定资产卡片与平均年限折旧测算</a>
  </nav>
  <main class="admin-main" style="padding:16px;">
    <div class="filter-strip" style="padding:8px; margin-bottom:12px;">
      <input class="input" placeholder="输入资产编号 (AST-...) / 资产名称" style="width:240px; font-size:12px;">
      <select class="select" style="font-size:12px;">
        <option>资产大类: 全部</option>
        <option>生产专用大型机械设备</option>
        <option>高精度检测与计量仪器</option>
        <option>运输装卸车辆与叉车</option>
        <option>电子信息与服务器集群</option>
      </select>
      <button class="btn small">检索资产</button>
      <div class="grow"></div>
      <button class="btn small primary" data-mock-action="计提本月折旧">计提本月折旧 (2026-10)</button>
      <button class="btn small" data-mock-action="资产盘点标签">打印 RFID 资产标签</button>
    </div>

    <div class="table-wrap" style="border:1px solid var(--border);">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead>
          <tr>
            <th>资产卡片编号</th>
            <th>固定资产名称</th>
            <th>资产类别</th>
            <th>购置原值 (元)</th>
            <th>预计使用年限</th>
            <th>残值率</th>
            <th>已计提折旧</th>
            <th>当前净值 (元)</th>
            <th>责任人/部门</th>
            <th>存放物理地点</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>AST-2023-0012</strong></td>
            <td>瑞士 Bystronic 12000W 光纤激光切割机</td>
            <td>专用机械</td>
            <td>¥ 3,600,000.00</td>
            <td>10 年</td>
            <td>5.0%</td>
            <td>¥ 1,140,000.00</td>
            <td><strong>¥ 2,460,000.00</strong></td>
            <td>陈明辉 (一分厂)</td>
            <td>福州总部 · 一分厂A区01号工位</td>
          </tr>
          <tr>
            <td><strong>AST-2024-0048</strong></td>
            <td>德国 Zeiss 蔡司三坐标精密测量机</td>
            <td>检测仪器</td>
            <td>¥ 1,850,000.00</td>
            <td>8 年</td>
            <td>5.0%</td>
            <td>¥ 439,375.00</td>
            <td><strong>¥ 1,410,625.00</strong></td>
            <td>王琳 (质检部)</td>
            <td>中央检测中心 · 恒温测量室</td>
          </tr>
          <tr>
            <td><strong>AST-2022-0005</strong></td>
            <td>林德 3.5吨 电动平衡重叉车 (锂电版)</td>
            <td>运输车辆</td>
            <td>¥ 180,000.00</td>
            <td>5 年</td>
            <td>5.0%</td>
            <td>¥ 136,800.00</td>
            <td><strong>¥ 43,200.00</strong></td>
            <td>赵海 (物流仓)</td>
            <td>原料立体仓 · 充电专用车位 02</td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("ExtJS/pages/asset-depreciation.html", asset_html)

    # 2.4 车间智能调度与工序派工
    disp_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>车间智能调度看板 · ExtJS Enterprise</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {extjs_side.format(act_inv="", act_wo="", act_disp="active", act_po="", act_invc="", act_asset="")}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">APS 智能高级计划排产</span>
    <span class="tag success">产线 OEE 平均: 88.6%</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar" style="background:#e11d48;">调</div>
  </header>
  <nav class="admin-tabs" style="background:#1e293b; border-bottom:1px solid #334155;">
    <a class="work-tab" href="../index.html">ExtJS工作台</a>
    <a class="work-tab active">车间机台负载与实时派工</a>
  </nav>
  <main class="admin-main" style="padding:16px;">
    <div class="grid-4" style="margin-bottom:16px;">
      <div class="metric"><small>运行机台数</small><strong>32 / 34</strong><span class="tag success">正常运转</span></div>
      <div class="metric"><small>计划停机维保</small><strong>2 台</strong><span class="muted">换刀磨具保养中</span></div>
      <div class="metric"><small>物料齐套率</small><strong>98.2%</strong><span class="trend">备料充足</span></div>
      <div class="metric"><small>今日交单达成率</small><strong>100%</strong><span class="tag success">零延期</span></div>
    </div>

    <div class="table-wrap" style="border:1px solid var(--border);">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead>
          <tr>
            <th>产线/机台编号</th>
            <th>当前加工工单</th>
            <th>产品型号</th>
            <th>当前班次</th>
            <th>操作工</th>
            <th>今日目标/已完工</th>
            <th>模具状态</th>
            <th>机台稼动率</th>
            <th>调度操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>LINE-01-CNC</strong></td>
            <td>WO-202610-001</td>
            <td>高精度冲压配电箱</td>
            <td>早班 (08:00 - 16:30)</td>
            <td>陈明辉等 3人</td>
            <td><strong>500 / 480 套</strong></td>
            <td><span class="tag success">就绪 良好</span></td>
            <td><strong style="color:#10b981;">94.2%</strong></td>
            <td><button class="btn small" data-mock-action="切换工单">换模换产</button></td>
          </tr>
          <tr>
            <td><strong>LINE-02-BEND</strong></td>
            <td>WO-202610-002</td>
            <td>折弯成型导电铜排</td>
            <td>早班 (08:00 - 16:30)</td>
            <td>张勇等 2人</td>
            <td><strong>1200 / 1150 件</strong></td>
            <td><span class="tag success">就绪 良好</span></td>
            <td><strong style="color:#10b981;">91.0%</strong></td>
            <td><button class="btn small" data-mock-action="切换工单">换模换产</button></td>
          </tr>
          <tr>
            <td><strong>LINE-03-LASER</strong></td>
            <td>WO-202610-004</td>
            <td>协作臂底座粗加工</td>
            <td>中班 (准备中)</td>
            <td>王亮</td>
            <td><strong>100 / 45 件</strong></td>
            <td><span class="tag warning">预警 (喷嘴寿命85%)</span></td>
            <td><strong>78.5%</strong></td>
            <td><button class="btn small warning" data-mock-action="维保申请">换嘴保养</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("ExtJS/pages/dispatch.html", disp_html)

# ==========================================
# 3. PartnerPortal 补齐 (供应链协同)
# ==========================================

def build_partner_pages():
    portal_side = """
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
        <a class="nav-item {act_fin}" href="finance.html"><i class="nav-dot"></i><span>财务对账与开票</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">质量与合规准入</div>
        <a class="nav-item {act_qc}" href="quality-reports.html"><i class="nav-dot"></i><span>来料质检与8D整改</span></a>
        <a class="nav-item {act_cert}" href="certificates.html"><i class="nav-dot"></i><span>企业资质证照</span></a>
        <a class="nav-item {act_cntr}" href="contracts.html"><i class="nav-dot"></i><span>采购框架合同</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">多端导航</div>
        <a class="nav-item" href="../../AdminWeb/index.html"><i class="nav-dot"></i><span>AdminWeb 中台</span></a>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏总控</span></a>
      </div>
    </aside>
    """

    # 3.1 发货通知单 ASN 与标签打印
    asn_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>发货通知单 (ASN) · 供应商协同门户</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {portal_side.format(act_rfq="", act_po="", act_asn="active", act_fin="", act_qc="", act_cert="", act_cntr="")}
  <header class="admin-top">
    <span class="tag">苏州德尔精密模具有限公司 (VND-8820)</span>
    <span class="tag accent">星级：AAAA 战略伙伴</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">德</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">协同中心</a>
    <a class="work-tab active">发货预先通知单 (Advanced Shipping Notice)</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Advanced Shipping Notice</div>
        <h1>发货通知单 (ASN) 协同编制与条码打印</h1>
        <p>发货前预先录入批次箱单明细，生成符合集团仓储入库标准的 GS1-128 / QR 码，支持到货极速扫码入库。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="打印送货随附清单">打印发货随行单</button>
        <button class="btn primary" data-mock-action="创建新ASN">＋ 新建发货通知单</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>本月累计发货</small><strong>28 批次</strong><span class="trend">准时送达率 100%</span></div>
      <div class="metric"><small>在途运输中</small><strong>2 批次</strong><span class="tag warning">预计今天 18:00 送达</span></div>
      <div class="metric"><small>买方已扫码入库</small><strong>26 批次</strong><span class="tag success">全部合格入库</span></div>
      <div class="metric"><small>异常差异批次</small><strong>0</strong><span class="muted">零数量短缺</span></div>
    </section>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ASN 单号</th>
            <th>关联采购 PO 单</th>
            <th>物料名称/规格</th>
            <th>发货数量</th>
            <th>承运物流及单号</th>
            <th>发货时间</th>
            <th>预计到达</th>
            <th>入库检验状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>ASN-202610-042</strong></td>
            <td>PO-20261003-018</td>
            <td>不锈钢板 304 (6×1500×6000)</td>
            <td><strong>50 张 (共12吨)</strong></td>
            <td>顺丰冷运重货 / SF148921084</td>
            <td>10-07 09:30</td>
            <td><strong style="color:var(--accent);">今天 17:30</strong></td>
            <td><span class="tag warning">在途运输</span></td>
            <td><button class="btn small" data-mock-action="查看物流轨迹">查轨迹</button> <button class="btn small" data-mock-action="打印条码标签">条码</button></td>
          </tr>
          <tr>
            <td><strong>ASN-202610-038</strong></td>
            <td>PO-20260928-005</td>
            <td>耐高温氟橡胶密封圈 (DN80)</td>
            <td><strong>2,000 件 (10箱)</strong></td>
            <td>德邦精准汽运 / DP88201948</td>
            <td>10-05 14:00</td>
            <td>10-06 10:00</td>
            <td><span class="tag success">已验收入库</span></td>
            <td><button class="btn small" data-mock-action="入库回执">入库单</button></td>
          </tr>
          <tr>
            <td><strong>ASN-202610-031</strong></td>
            <td>PO-20260920-091</td>
            <td>精密冲压级模具专用弹簧</td>
            <td><strong>500 套 (5箱)</strong></td>
            <td>跨越速运 / KY90128472</td>
            <td>09-29 11:20</td>
            <td>09-30 09:00</td>
            <td><span class="tag success">已验收入库</span></td>
            <td><button class="btn small" data-mock-action="入库回执">入库单</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("PartnerPortal/pages/asn-shipping.html", asn_html)

    # 3.2 来料质检与 8D 整改
    qc_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>来料质检与 8D 报告 · 供应商协同门户</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {portal_side.format(act_rfq="", act_po="", act_asn="", act_fin="", act_qc="active", act_cert="", act_cntr="")}
  <header class="admin-top">
    <span class="tag">质量协同管控中心</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">德</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">协同中心</a>
    <a class="work-tab active">来料质量检验 (IQC) 与 8D 整改通知</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Quality Assurance & 8D Corrective Action</div>
        <h1>买方来料检验结果与 8D 质量改善</h1>
        <p>买方检验员 IQC 抽检报告实时同步，在线提交 D1-D8 原因分析、临时围堵措施与长期预防方案。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn primary" data-mock-action="导出质量评级卡">下载季度质量评级卡 (A+)</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>年累计来料批次</small><strong>182 批</strong><span class="muted">抽检 3,640 件</span></div>
      <div class="metric"><small>来料批次合格率</small><strong>99.45%</strong><span class="tag success">达到标杆要求</span></div>
      <div class="metric"><small>进行中 8D 整改单</small><strong>1 份</strong><span class="tag warning">待提交 D4 根因</span></div>
      <div class="metric"><small>已关闭 8D 整改单</small><strong>3 份</strong><span class="tag success">闭环验证通过</span></div>
    </section>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>检验报告号</th>
            <th>送检批次/物料</th>
            <th>抽检数/缺陷数</th>
            <th>不良项目描述</th>
            <th>判定结果</th>
            <th>8D 整改单状态</th>
            <th>买方质检员</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>IQC-202610-019</strong></td>
            <td>ASN-202610-038 / 密封圈</td>
            <td>80 件 / 0 件不良</td>
            <td>外观平整无气泡，硬度测试达标 (邵氏A 75)</td>
            <td><span class="tag success">合格入库</span></td>
            <td><span class="muted">— 无需整改</span></td>
            <td>王琳 (QC-09)</td>
            <td><button class="btn small" data-mock-action="查看报告">报告</button></td>
          </tr>
          <tr>
            <td><strong>IQC-202609-082</strong></td>
            <td>ASN-202609-022 / 导电铜排</td>
            <td>125 件 / 2 件微划伤</td>
            <td>表面镀银层边缘有轻微机械接触刮痕</td>
            <td><span class="tag warning">特采让步接收</span></td>
            <td><span class="tag accent">8D 改善进行中 (D4分析)</span></td>
            <td>赵海 (QC-02)</td>
            <td><button class="btn small primary" data-mock-action="填报8D进度">填报 8D 进展</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("PartnerPortal/pages/quality-reports.html", qc_html)

    # 3.3 资质证照与合规
    cert_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>资质证照与准入合规 · 供应商协同门户</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {portal_side.format(act_rfq="", act_po="", act_asn="", act_fin="", act_qc="", act_cert="active", act_cntr="")}
  <header class="admin-top">
    <span class="tag">合格供应商准入状态：已认证生效</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">德</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">协同中心</a>
    <a class="work-tab active">企业法定资质、质量体系认证与环保报告</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Enterprise Certificates & Compliance</div>
        <h1>供应商资质与准入文件档案库</h1>
        <p>证书到期前 60 天自动红黄灯预警，确保供应链合规与审计资质连续有效。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn primary" data-mock-action="上传新证书">＋ 上传新资质文件</button>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>资质文件名称</th>
            <th>颁发机构 / 认证标准</th>
            <th>证书编号</th>
            <th>生效日期</th>
            <th>失效日期</th>
            <th>预警状态</th>
            <th>文件操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>企业统一社会信用代码营业执照</strong></td>
            <td>苏州市市场监督管理局</td>
            <td>91320500789120489C</td>
            <td>2018-06-15</td>
            <td>长期有效</td>
            <td><span class="tag success">正常有效</span></td>
            <td><button class="btn small" data-mock-action="预览PDF">预览 PDF</button></td>
          </tr>
          <tr>
            <td><strong>IATF 16949:2016 汽车质量管理体系认证</strong></td>
            <td>TÜV 莱茵南德认证集团</td>
            <td>IATF-0491820</td>
            <td>2024-03-01</td>
            <td>2027-02-28</td>
            <td><span class="tag success">正常有效</span></td>
            <td><button class="btn small" data-mock-action="预览PDF">预览 PDF</button></td>
          </tr>
          <tr>
            <td><strong>RoHS 2.0 / REACH 环保合规检测报告</strong></td>
            <td>SGS 通标标准技术服务</td>
            <td>CANEC26089120</td>
            <td>2025-11-10</td>
            <td><strong>2026-11-09 (剩余33天)</strong></td>
            <td><span class="tag warning">临期需更新</span></td>
            <td><button class="btn small primary" data-mock-action="重新上传更新">上传新年检报告</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("PartnerPortal/pages/certificates.html", cert_html)

    # 3.4 采购框架合同
    contract_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>采购框架合同 · 供应商协同门户</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {portal_side.format(act_rfq="", act_po="", act_asn="", act_fin="", act_qc="", act_cert="", act_cntr="active")}
  <header class="admin-top">
    <span class="tag accent">电子合同云签章平台直连</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">德</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">协同中心</a>
    <a class="work-tab active">电子采购框架合同与年度保密协议</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Framework Agreement & E-Signing</div>
        <h1>年度采购框架合同与法律签署</h1>
        <p>集成 e 签宝数字证书印章，支持全流程在线法律审查与电子签署存证。</p>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>合同编号</th>
            <th>合同主题名称</th>
            <th>签约对手方 (买方)</th>
            <th>有效期起止</th>
            <th>电子印章状态</th>
            <th>签署时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>CTR-2026-SCM-088</strong></td>
            <td>2026 年度精密冲压零部件战略供货框架协议</td>
            <td>福建星辉实业集团有限公司</td>
            <td>2026-01-01 至 2026-12-31</td>
            <td><span class="tag success">双方法人已签署 (已盖章)</span></td>
            <td>2025-12-28</td>
            <td><button class="btn small" data-mock-action="下载完整合同">下载已签 PDF</button></td>
          </tr>
          <tr>
            <td><strong>CTR-2026-NDA-012</strong></td>
            <td>技术图纸知识产权保护与商业保密协议 (NDA)</td>
            <td>福建星辉实业集团有限公司</td>
            <td>2026-01-01 至 2029-12-31</td>
            <td><span class="tag success">双方法人已签署 (已盖章)</span></td>
            <td>2025-12-28</td>
            <td><button class="btn small" data-mock-action="下载完整合同">下载已签 PDF</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("PartnerPortal/pages/contracts.html", contract_html)

# ==========================================
# 4. BigScreen 补齐 (大屏驾驶舱 4个)
# ==========================================

def build_bigscreen_pages():
    screen_nav = """
    <div style="background:#0b0f19; border-bottom:1px solid #1f293d; padding:10px 24px; display:flex; align-items:center; justify-content:space-between; color:#fff;">
      <div style="display:flex; align-items:center; gap:16px;">
        <span style="font-size:16px; font-weight:800; background:linear-gradient(90deg, #38bdf8, #818cf8); -webkit-background-clip:text; -webkit-text-fill-color:transparent;">
          ★ ASTER COMMAND CENTER
        </span>
        <div style="display:flex; gap:8px;">
          <a href="manufacturing.html" class="tag" style="text-decoration:none;">制造指挥屏</a>
          <a href="school.html" class="tag" style="text-decoration:none;">实训运营屏</a>
          <a href="executive.html" class="tag {act_exec}" style="text-decoration:none;">高管驾驶舱</a>
          <a href="logistics.html" class="tag {act_logis}" style="text-decoration:none;">全国智能物流</a>
          <a href="energy.html" class="tag {act_energy}" style="text-decoration:none;">零碳园区能耗</a>
          <a href="iot-sensors.html" class="tag {act_iot}" style="text-decoration:none;">IoT 设备态势</a>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:12px;">
        <span style="font-size:12px; color:#94a3b8;">刷新时间: 16:24:00 (实时秒级)</span>
        <a href="../../matrix.html" class="btn small" style="background:#1e293b; color:#38bdf8; border:1px solid #334155;">🧭 分屏矩阵</a>
        <a href="../index.html" class="btn small" style="background:#1e293b; color:#fff; border:1px solid #334155;">返回大屏总览</a>
      </div>
    </div>
    """

    # 4.1 高管驾驶舱
    exec_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>集团高管全景指挥驾驶舱 · BigScreen</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
  <style>
    body {{ background: #030712; color: #f3f4f6; }}
    .screen-grid {{ display: grid; grid-template-columns: 1fr 1.6fr 1fr; gap: 16px; padding: 16px; }}
    .card-dark {{ background: rgba(17, 24, 39, 0.85); border: 1px solid #1f2937; border-radius: 8px; padding: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }}
    .big-num {{ font-size: 32px; font-weight: 800; color: #38bdf8; font-family: monospace; }}
  </style>
</head>
<body>
  {screen_nav.format(act_exec="accent", act_logis="", act_energy="", act_iot="")}
  <main class="screen-grid">
    <!-- 左栏 -->
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div class="card-dark">
        <h3 style="margin:0 0 10px 0; font-size:14px; color:#94a3b8;">集团年度累计销售额 (GMV)</h3>
        <div class="big-num">¥ 482,910,400</div>
        <div style="font-size:12px; color:#10b981; margin-top:6px;">↑ 达成年度预算目标 82.4% (超前序时进度 3.2%)</div>
      </div>
      <div class="card-dark">
        <h3 style="margin:0 0 10px 0; font-size:14px; color:#94a3b8;">海外出口交付订单</h3>
        <div class="big-num" style="color:#a855f7;">$ 28,450,000</div>
        <div style="font-size:12px; color:#94a3b8; margin-top:6px;">覆盖 18 个国家和地区 (欧洲 / 北美 / 东南亚)</div>
      </div>
      <div class="card-dark">
        <h3 style="margin:0 0 10px 0; font-size:14px; color:#94a3b8;">平均资金周转率</h3>
        <div class="big-num" style="color:#f59e0b;">5.4 次/年</div>
        <div style="font-size:12px; color:#10b981; margin-top:6px;">现金流充沛，流动比率 2.18</div>
      </div>
    </div>

    <!-- 中栏核心地图与态势 -->
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div class="card-dark" style="flex:1; display:flex; flex-direction:column;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; font-size:16px; color:#38bdf8;">★ 全球战略业务基地与实时出货热力分布</h3>
          <span class="tag accent">实时在线节点 18 个</span>
        </div>
        <div style="flex:1; min-height:280px; background:radial-gradient(circle at center, #1e293b 0%, #0b0f19 100%); border:1px solid #334155; border-radius:6px; display:flex; align-items:center; justify-content:center; flex-direction:column; position:relative;">
          <div style="font-size:48px; opacity:0.15; position:absolute;">🗺️ GLOBAL MAP</div>
          <div style="z-index:2; text-align:center;">
            <div style="font-size:16px; font-weight:700; color:#38bdf8;">福州总部基地 · 核心总装运营顺畅</div>
            <p style="color:#94a3b8; font-size:12px; margin:4px 0 12px 0;">当前出货车辆 42 班次 / 生产节拍 38秒/套</p>
            <div style="display:flex; gap:12px; justify-content:center;">
              <span class="tag success">厦门出口港：在港清关</span>
              <span class="tag">苏州分中心：满负荷</span>
              <span class="tag">德国法兰克福仓：周转平稳</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 右栏风险与预警 -->
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div class="card-dark">
        <h3 style="margin:0 0 10px 0; font-size:14px; color:#f43f5e;">⚡ 重大经营风险与风控雷达</h3>
        <div style="display:flex; flex-direction:column; gap:8px; font-size:12px;">
          <div style="background:#1f1315; border:1px solid #881337; padding:8px; border-radius:4px;">
            <strong style="color:#f43f5e;">原料大宗商品波动：</strong> 304 不锈钢卷板近期期货上涨 2.1%，已提前锁单锁量 1,200 吨规避。
          </div>
          <div style="background:#131c18; border:1px solid #064e3b; padding:8px; border-radius:4px;">
            <strong style="color:#10b981;">合规法务风险：</strong> 全球出口合规审查 0 违规，专利防御池达 418 件。
          </div>
        </div>
      </div>
      <div class="card-dark">
        <h3 style="margin:0 0 10px 0; font-size:14px; color:#94a3b8;">研发投入与新产品贡献</h3>
        <div class="big-num" style="color:#10b981;">¥ 38,400,000</div>
        <div style="font-size:12px; color:#94a3b8; margin-top:6px;">新品营收占比 34.6%，智能产线改造节省成本 1,400 万元</div>
      </div>
    </div>
  </main>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("BigScreen/pages/executive.html", exec_html)

    # 4.2 全国智能物流监控
    logis_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>全国智能物流与在途监控大屏 · BigScreen</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
  <style>
    body {{ background: #030712; color: #f3f4f6; }}
    .screen-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px; }}
    .card-dark {{ background: rgba(17, 24, 39, 0.85); border: 1px solid #1f2937; border-radius: 8px; padding: 16px; }}
  </style>
</head>
<body>
  {screen_nav.format(act_exec="", act_logis="accent", act_energy="", act_iot="")}
  <main class="screen-grid">
    <div class="card-dark">
      <h3 style="margin:0 0 12px 0; color:#38bdf8;">全国 8 大区域枢纽仓实时吞吐</h3>
      <table style="width:100%; border-collapse:collapse; font-size:12px; color:#cbd5e1;">
        <thead>
          <tr style="border-bottom:1px solid #334155; text-align:left;">
            <th style="padding:8px 0;">枢纽仓名称</th>
            <th>今日出库量</th>
            <th>库容占用率</th>
            <th>装卸车泊位</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr><td style="padding:8px 0;">华东 · 苏州总仓</td><td>4,200 箱</td><td>78.4%</td><td>12 / 14 占用</td><td><span class="tag success">流畅</span></td></tr>
          <tr><td style="padding:8px 0;">华南 · 广州分仓</td><td>2,800 箱</td><td>62.1%</td><td>8 / 10 占用</td><td><span class="tag success">流畅</span></td></tr>
          <tr><td style="padding:8px 0;">华北 · 天津港口仓</td><td>3,400 箱</td><td>89.0%</td><td>15 / 16 占用</td><td><span class="tag warning">高负荷</span></td></tr>
          <tr><td style="padding:8px 0;">西南 · 成都前置仓</td><td>1,950 箱</td><td>54.2%</td><td>5 / 8 占用</td><td><span class="tag success">流畅</span></td></tr>
        </tbody>
      </table>
    </div>

    <div class="card-dark">
      <h3 style="margin:0 0 12px 0; color:#38bdf8;">在途干线物流轨迹实时告警</h3>
      <div style="display:flex; flex-direction:column; gap:10px; font-size:12px;">
        <div style="background:#111827; border:1px solid #374151; padding:10px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b>车次: 闽A·89921 (顺丰冷链特快)</b>
            <div style="color:#94a3b8;">福州总部 → 苏州分厂 | 货物: 304精密紧固件 (18吨)</div>
          </div>
          <span class="tag success">准点运输中 (时速 86 km/h)</span>
        </div>
        <div style="background:#111827; border:1px solid #374151; padding:10px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b>车次: 浙B·50192 (德邦卡航重卡)</b>
            <div style="color:#94a3b8;">宁波港口 → 厦门总仓 | 货物: 激光测量进口探头 (20台)</div>
          </div>
          <span class="tag warning">暴雨降速行驶 (延误预警 15分钟)</span>
        </div>
      </div>
    </div>
  </main>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("BigScreen/pages/logistics.html", logis_html)

    # 4.3 零碳园区能耗
    energy_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>零碳绿色园区与能耗监控大屏 · BigScreen</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
  <style>
    body {{ background: #030712; color: #f3f4f6; }}
    .screen-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; padding: 16px; }}
    .card-dark {{ background: rgba(17, 24, 39, 0.85); border: 1px solid #1f2937; border-radius: 8px; padding: 16px; }}
    .big-num {{ font-size: 28px; font-weight: 800; color: #10b981; font-family: monospace; }}
  </style>
</head>
<body>
  {screen_nav.format(act_exec="", act_logis="", act_energy="accent", act_iot="")}
  <main class="screen-grid">
    <div class="card-dark">
      <h3 style="margin:0 0 10px 0; color:#94a3b8; font-size:13px;">园区屋顶分布式光伏发电实时功率</h3>
      <div class="big-num">2,840 kW</div>
      <div style="font-size:12px; color:#10b981; margin-top:6px;">本日光伏累计发电: 18,200 kWh (自发自用率 88%)</div>
    </div>
    <div class="card-dark">
      <h3 style="margin:0 0 10px 0; color:#94a3b8; font-size:13px;">生产用电峰平谷智能削峰填谷</h3>
      <div class="big-num" style="color:#38bdf8;">节约电费 ¥ 14,200 /日</div>
      <div style="font-size:12px; color:#94a3b8; margin-top:6px;">谷电蓄能蓄冷储能电池满充率 96%</div>
    </div>
    <div class="card-dark">
      <h3 style="margin:0 0 10px 0; color:#94a3b8; font-size:13px;">碳足迹追踪与碳减排指标</h3>
      <div class="big-num" style="color:#a855f7;">-142.8 tCO2e /周</div>
      <div style="font-size:12px; color:#10b981; margin-top:6px;">达到国家绿色工厂一级评价标准</div>
    </div>
  </main>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("BigScreen/pages/energy.html", energy_html)

    # 4.4 IoT 态势
    iot_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>工业 IoT 设备态势感知大屏 · BigScreen</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
  <style>
    body {{ background: #030712; color: #f3f4f6; }}
    .card-dark {{ background: rgba(17, 24, 39, 0.85); border: 1px solid #1f2937; border-radius: 8px; padding: 16px; }}
  </style>
</head>
<body>
  {screen_nav.format(act_exec="", act_logis="", act_energy="", act_iot="accent")}
  <main style="padding:16px; display:grid; grid-template-columns:1fr 1fr; gap:16px;">
    <div class="card-dark">
      <h3 style="margin:0 0 12px 0; color:#38bdf8;">车间数控机床与自动化机械臂在线状态</h3>
      <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:10px;">
        <div style="background:#064e3b; padding:12px; border-radius:6px; text-align:center;">
          <div style="font-size:11px;">CNC-01</div>
          <div style="font-weight:700; color:#34d399;">正常运行</div>
        </div>
        <div style="background:#064e3b; padding:12px; border-radius:6px; text-align:center;">
          <div style="font-size:11px;">CNC-02</div>
          <div style="font-weight:700; color:#34d399;">正常运行</div>
        </div>
        <div style="background:#78350f; padding:12px; border-radius:6px; text-align:center;">
          <div style="font-size:11px;">CNC-03</div>
          <div style="font-weight:700; color:#fde047;">换刀保养</div>
        </div>
        <div style="background:#064e3b; padding:12px; border-radius:6px; text-align:center;">
          <div style="font-size:11px;">ROBOT-01</div>
          <div style="font-weight:700; color:#34d399;">组装中</div>
        </div>
      </div>
    </div>
    <div class="card-dark">
      <h3 style="margin:0 0 12px 0; color:#38bdf8;">工业边缘网关通信性能</h3>
      <table style="width:100%; font-size:12px; color:#cbd5e1;">
        <tr style="border-bottom:1px solid #334155;">
          <th>网关节点</th><th>协议</th><th>消息吞吐</th><th>网络延迟</th>
        </tr>
        <tr><td>GW-EDGE-01 (冲压)</td><td>MQTT / Modbus</td><td>1,420 msg/s</td><td>1.2 ms</td></tr>
        <tr><td>GW-EDGE-02 (装配)</td><td>OPC UA</td><td>3,100 msg/s</td><td>0.8 ms</td></tr>
      </table>
    </div>
  </main>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("BigScreen/pages/iot-sensors.html", iot_html)

# ==========================================
# 5. Electron & Wpf 桌面端补齐 (3个页面)
# ==========================================

def build_desktop_pages():
    for target in ["Electron", "Wpf"]:
        side = f"""
        <aside class="admin-side">
          <a class="aster-brand" href="../index.html">
            <span class="aster-mark">D</span>
            <span><strong>Aster Desktop</strong><small>{target} 客户端</small></span>
          </a>
          <div class="nav-section">
            <div class="nav-label">桌面协同</div>
            <a class="nav-item {{act_chat}}" href="chat.html"><i class="nav-dot"></i><span>即时沟通</span></a>
            <a class="nav-item {{act_disk}}" href="disk.html"><i class="nav-dot"></i><span>企业云盘</span></a>
            <a class="nav-item {{act_trans}}" href="transfer.html"><i class="nav-dot"></i><span>高速传输</span></a>
            <a class="nav-item {{act_work}}" href="workbench.html"><i class="nav-dot"></i><span>快捷工作台</span></a>
          </div>
          <div class="nav-section">
            <div class="nav-label">个人与系统</div>
            <a class="nav-item {{act_me}}" href="me.html"><i class="nav-dot"></i><span>个人中心</span></a>
            <a class="nav-item {{act_set}}" href="settings.html"><i class="nav-dot"></i><span>客户端设置</span></a>
          </div>
        </aside>
        """

        # 5.1 设置页
        settings_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>客户端系统设置 · {target}</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side.format(act_chat="", act_disk="", act_trans="", act_work="", act_me="", act_set="active")}
  <header class="admin-top">
    <span class="tag">{target} Native Engine</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">端</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">桌面主界面</a>
    <a class="work-tab active">客户端偏好与网络设置</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Client Preferences</div>
        <h1>系统设置与本地硬件配置</h1>
        <p>配置网关代理、GPU 硬件加速渲染、快捷键绑定及本地缓存策略。</p>
      </div>
      <button class="btn primary" data-mock-action="保存设置">保存偏好设置</button>
    </div>

    <div class="panel panel-pad" style="max-width:760px; background:var(--surface);">
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div>
          <label style="font-weight:600; display:block; margin-bottom:6px;">API 网关节点</label>
          <select class="select" style="width:100%;">
            <option>福州总部生产主集群 (api.aster.pems.internal)</option>
            <option>厦门同安灾备集群 (dr.aster.pems.internal)</option>
            <option>本地开发测试节点 (127.0.0.1:5000)</option>
          </select>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b>GPU 硬件加速与平滑滚动</b>
            <div style="font-size:12px; color:var(--muted);">利用独立显卡加速富媒体大图与报表平滑缩放渲染</div>
          </div>
          <input type="checkbox" checked style="width:20px; height:20px;">
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b>开机自动静默启动</b>
            <div style="font-size:12px; color:var(--muted);">操作系统启动时在托盘驻留并接收紧急审批推送</div>
          </div>
          <input type="checkbox" checked style="width:20px; height:20px;">
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b>清除本地临时缓存数据</b>
            <div style="font-size:12px; color:var(--muted);">当前本地缓存占用: 184 MB (含离线单据与缩略图)</div>
          </div>
          <button class="btn small" data-mock-action="清理缓存">一键清理</button>
        </div>
      </div>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
        save_html(f"{target}/pages/settings.html", settings_html)

        # 5.2 大文件传输
        trans_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>高速大文件传输管理器 · {target}</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side.format(act_chat="", act_disk="", act_trans="active", act_work="", act_me="", act_set="")}
  <header class="admin-top">
    <span class="tag accent">多线程高速断点续传加速中</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">端</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">桌面主界面</a>
    <a class="work-tab active">传输管理器 (下载/上传)</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Transfer Acceleration Engine</div>
        <h1>高速大文件传输与校验队列</h1>
        <p>支持 TB 级工程 3D 渲染模型、图纸包及安装包多线程断点分片续传。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="全部暂停">全部暂停</button>
        <button class="btn primary" data-mock-action="添加传输任务">＋ 添加传输任务</button>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>文件名</th>
            <th>文件大小</th>
            <th>传输进度</th>
            <th>瞬时速度</th>
            <th>剩余预估时间</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>PEMS-CAD-3D-Assembly-V2.dwg</strong></td>
            <td>4.82 GB</td>
            <td><strong>78.4%</strong> (3.78 GB)</td>
            <td><strong style="color:var(--accent);">42.5 MB/s</strong></td>
            <td>约 26 秒</td>
            <td><span class="tag accent">下载中</span></td>
            <td><button class="btn small" data-mock-action="暂停任务">暂停</button></td>
          </tr>
          <tr>
            <td><strong>PostgreSQL_aster_full_backup.tar.gz</strong></td>
            <td>12.40 GB</td>
            <td><strong>100%</strong></td>
            <td>—</td>
            <td>已完成</td>
            <td><span class="tag success">校验完成</span></td>
            <td><button class="btn small" data-mock-action="打开所在文件夹">打开目录</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
        save_html(f"{target}/pages/transfer.html", trans_html)

        # 5.3 快捷工作台
        work_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>快捷业务工作台 · {target}</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {side.format(act_chat="", act_disk="", act_trans="", act_work="active", act_me="", act_set="")}
  <header class="admin-top">
    <span class="tag">今日待办事项: 5 项</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar">端</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">桌面主界面</a>
    <a class="work-tab active">快捷业务工作台</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Quick Productivity Dock</div>
        <h1>桌面端极速业务办理工作台</h1>
        <p>为桌面用户提供一键式审批流转、快速单据打印与即时数据核对卡片。</p>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>待我审批单据</small><strong>5</strong><span class="tag warning">2 项紧急</span></div>
      <div class="metric"><small>今日生产异常上报</small><strong>1</strong><span class="muted">处理中</span></div>
      <div class="metric"><small>云盘已分享外链</small><strong>14</strong><span class="trend">全部带水印</span></div>
      <div class="metric"><small>我的绩效考核</small><strong>A</strong><span class="tag success">本月达标</span></div>
    </section>

    <div class="panel panel-pad" style="background:var(--surface);">
      <div class="panel-title"><h3>高频快捷入口</h3></div>
      <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:12px;">
        <button class="btn" data-mock-action="极速请假">📋 发起请假/出差</button>
        <button class="btn" data-mock-action="领料申请">📦 快速领料开单</button>
        <button class="btn" data-mock-action="扫码打印">🖨️ 打印物料标签</button>
        <button class="btn" data-mock-action="查库存">🔍 查实时库存</button>
      </div>
    </div>
  </main>
</div>
<script src="../../shared/aster.js"></script>
<script src="../../shared/switcher.js"></script>
</body>
</html>
"""
        save_html(f"{target}/pages/workbench.html", work_html)

# ==========================================
# 6. H5 / UniApp 移动端补齐
# ==========================================

def build_mobile_pages():
    # 6.1 H5 审批
    h5_approval = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>移动审批流 · H5 Mobile</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="background:var(--bg); max-width:480px; margin:0 auto; border:1px solid var(--border); min-height:100vh;">
  <div style="padding:16px; background:var(--surface); border-bottom:1px solid var(--border); display:flex; align-items:center; justify-content:space-between;">
    <a href="../index.html" style="text-decoration:none; color:var(--text); font-weight:700;">← 返回</a>
    <b>移动审批待办</b>
    <button class="btn small" data-theme-toggle>换色</button>
  </div>
  <div style="padding:16px;">
    <div style="display:flex; flex-direction:column; gap:12px;">
      <div class="panel panel-pad" style="background:var(--surface);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span class="tag accent">采购审批</span>
          <span style="font-size:12px; color:var(--muted);">10分钟前</span>
        </div>
        <h4 style="margin:0 0 6px 0;">304不锈钢板紧急加单采购申请</h4>
        <div style="font-size:13px; color:var(--muted); margin-bottom:12px;">申请人: 林辰 | 金额: ¥ 142,000</div>
        <div style="display:flex; gap:10px;">
          <button class="btn small primary" style="flex:1;" data-mock-action="同意">一键同意</button>
          <button class="btn small" style="flex:1;" data-mock-action="驳回">驳回</button>
        </div>
      </div>
      <div class="panel panel-pad" style="background:var(--surface);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span class="tag warning">请假出差</span>
          <span style="font-size:12px; color:var(--muted);">1小时前</span>
        </div>
        <h4 style="margin:0 0 6px 0;">赴苏州分厂进行激光设备现场校准</h4>
        <div style="font-size:13px; color:var(--muted); margin-bottom:12px;">申请人: 陈明辉 | 时间: 3天</div>
        <div style="display:flex; gap:10px;">
          <button class="btn small primary" style="flex:1;" data-mock-action="同意">一键同意</button>
          <button class="btn small" style="flex:1;" data-mock-action="驳回">驳回</button>
        </div>
      </div>
    </div>
  </div>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("H5/pages/approval.html", h5_approval)

    # 6.2 UniAppWork PDA 盘点
    pda_inv = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>PDA 扫码移库与盘点 · UniAppWork</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="background:var(--bg); max-width:480px; margin:0 auto; border:1px solid var(--border); min-height:100vh;">
  <div style="padding:16px; background:#1e293b; color:#fff; display:flex; align-items:center; justify-content:space-between;">
    <a href="../index.html" style="text-decoration:none; color:#fff; font-weight:700;">← 工作台</a>
    <b>PDA 智能扫码盘点</b>
    <span class="tag accent">RFID Ready</span>
  </div>
  <div style="padding:16px;">
    <div class="panel panel-pad" style="background:var(--surface); margin-bottom:16px; text-align:center;">
      <div style="font-size:32px; margin-bottom:8px;">📷 [||||||||||]</div>
      <p style="margin:0 0 10px 0; font-size:13px; color:var(--muted);">对准库位标签或物料箱码即可自动识别</p>
      <button class="btn primary" style="width:100%;" data-mock-action="启动红外激光扫描">触发激光扫码头 (SCAN)</button>
    </div>
    <div class="panel panel-pad" style="background:var(--surface);">
      <div class="panel-title"><h4>最近扫码盘点记录</h4></div>
      <div style="display:flex; flex-direction:column; gap:8px; font-size:13px;">
        <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:6px;">
          <span>库位: A-01-04 | MAT-000184</span>
          <span style="color:#10b981; font-weight:700;">账物一致 (50张)</span>
        </div>
        <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:6px;">
          <span>库位: B-02-11 | MAT-000192</span>
          <span style="color:#10b981; font-weight:700;">账物一致 (2000件)</span>
        </div>
      </div>
    </div>
  </div>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("UniAppWork/pages/inventory-check.html", pda_inv)

def main():
    print("=== 开始补齐 PEMS 各端业务子页面 ===")
    build_adminweb_pages()
    build_extjs_pages()
    build_partner_pages()
    build_bigscreen_pages()
    build_desktop_pages()
    build_mobile_pages()
    print("=== 所有业务子页面补齐完成 ===")

if __name__ == "__main__":
    main()
