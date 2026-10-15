# -*- coding: utf-8 -*-
"""
升级优化 AdminWeb/pages 现有页面 (master-data, order-detail, workflow) 的侧边栏导航与业务丰满度
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static\AdminWeb\pages"

def get_admin_side(active_key):
    return f"""
    <aside class="admin-side">
      <a class="aster-brand" href="../index.html">
        <span class="aster-mark">a</span>
        <span><strong>Aster Admin</strong><small>管理与运营中台</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label">ERP / 供应链</div>
        <a class="nav-item {'active' if active_key=='overview' else ''}" href="../index.html"><i class="nav-dot"></i><span>总览</span></a>
        <a class="nav-item {'active' if active_key=='master' else ''}" href="master-data.html"><i class="nav-dot"></i><span>基础物料</span></a>
        <a class="nav-item {'active' if active_key=='order' else ''}" href="order-detail.html"><i class="nav-dot"></i><span>业务单据</span></a>
        <a class="nav-item {'active' if active_key=='workflow' else ''}" href="workflow.html"><i class="nav-dot"></i><span>流程办理</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">运营与治理</div>
        <a class="nav-item {'active' if active_key=='users' else ''}" href="users-permissions.html"><i class="nav-dot"></i><span>组织与权限</span></a>
        <a class="nav-item {'active' if active_key=='mall' else ''}" href="mall-ops.html"><i class="nav-dot"></i><span>商城运营</span></a>
        <a class="nav-item {'active' if active_key=='audit' else ''}" href="content-audit.html"><i class="nav-dot"></i><span>内容风控</span></a>
        <a class="nav-item {'active' if active_key=='reports' else ''}" href="reports.html"><i class="nav-dot"></i><span>经营报表</span></a>
        <a class="nav-item {'active' if active_key=='logs' else ''}" href="system-logs.html"><i class="nav-dot"></i><span>审计与日志</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label">矩阵与视界</div>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏</span></a>
        <a class="nav-item" href="../../Netflix/index.html"><i class="nav-dot"></i><span>🎬 Netflix 影院</span></a>
      </div>
    </aside>
    """

# 1. 升级 master-data.html
master_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>基础物料档案 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {get_admin_side('master')}
  <header class="admin-top">
    <span class="tag">福州总部</span>
    <span class="tag accent">PostgreSQL · aster</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>切换<span data-theme-label>深色</span></button>
    <div class="avatar">辉</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">基础物料档案</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Master Data Management</div>
        <h1>统一物料主数据档案库</h1>
        <p>跨 ERP、MES、SCM 采购和外部协作共享的基础物料信息，基于全局统一编码规范。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="批量导入物料">批量导入 (Excel)</button>
        <button class="btn primary" data-mock-action="新增物料档案">＋ 新增物料</button>
      </div>
    </div>

    <section class="grid-4" style="margin-bottom:20px;">
      <div class="metric"><small>物料档案总数</small><strong>1,284</strong><span class="trend">本月新增 12 款</span></div>
      <div class="metric"><small>可用原料批次</small><strong>48 批</strong><span class="tag success">充足</span></div>
      <div class="metric"><small>安全库存警戒</small><strong>3 项</strong><span class="tag warning">需补货</span></div>
      <div class="metric"><small>停用淘汰物料</small><strong>18 款</strong><span class="muted">已冻结采购</span></div>
    </section>

    <div class="filter-strip">
      <input class="input" placeholder="输入物料编码 / 名称 / 规格..." style="width:260px;">
      <select class="select">
        <option>全部分类</option>
        <option>黑色金属原材料 (不锈钢/铜)</option>
        <option>高分子密封与辅材</option>
        <option>智能传感与仪表设备</option>
      </select>
      <select class="select">
        <option>全部状态</option>
        <option>启用中 (Active)</option>
        <option>已停用 (Inactive)</option>
        <option>待校准 (Calibrating)</option>
      </select>
      <button class="btn">查询</button>
      <div class="grow"></div>
      <button class="btn small" data-mock-action="导出当前物料清单">导出当前结果</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>物料编码</th>
            <th>物料名称</th>
            <th>物料大类</th>
            <th>技术规格</th>
            <th>计量单位</th>
            <th>默认主仓库</th>
            <th>当前库存</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>MAT-000184</strong></td>
            <td>不锈钢中厚板 304</td>
            <td>金属原材料</td>
            <td>6×1500×6000 mm</td>
            <td>张 (424kg/张)</td>
            <td>福州原料立体仓 A</td>
            <td><strong>50 张</strong></td>
            <td><span class="tag success">启用</span></td>
            <td><button class="btn small" data-mock-action="编辑物料">编辑</button> <button class="btn small" data-mock-action="查看BOM">BOM</button></td>
          </tr>
          <tr>
            <td><strong>MAT-000192</strong></td>
            <td>工业级耐高温氟橡胶密封圈</td>
            <td>密封备件</td>
            <td>DN80 / 邵氏A 75</td>
            <td>件</td>
            <td>备件恒温仓</td>
            <td><strong>2,000 件</strong></td>
            <td><span class="tag success">启用</span></td>
            <td><button class="btn small" data-mock-action="编辑物料">编辑</button> <button class="btn small" data-mock-action="查看BOM">BOM</button></td>
          </tr>
          <tr>
            <td><strong>EQP-000021</strong></td>
            <td>便携式振动测量分析仪</td>
            <td>专用检测设备</td>
            <td>VM-900 / 0-200mm/s</td>
            <td>台</td>
            <td>工具仪器仓</td>
            <td><strong>8 台</strong></td>
            <td><span class="tag warning">待周期校准</span></td>
            <td><button class="btn small" data-mock-action="登记校准">校准</button></td>
          </tr>
          <tr>
            <td><strong>MAT-000033</strong></td>
            <td>旧版纸质复合包装材料</td>
            <td>包材辅料</td>
            <td>厚度 3mm</td>
            <td>包</td>
            <td>辅材仓</td>
            <td><strong>0 包</strong></td>
            <td><span class="tag">已停用</span></td>
            <td><button class="btn small" data-mock-action="查看历史单据">历史</button></td>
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
with open(os.path.join(BASE_DIR, "master-data.html"), "w", encoding="utf-8") as f:
    f.write(master_html.strip())
print("[OK] Upgraded: master-data.html")

# 2. 升级 order-detail.html
order_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>业务单据详情 (PO-20261003-018) · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {get_admin_side('order')}
  <header class="admin-top">
    <span class="tag">福州总部</span>
    <span class="tag accent">ERP 采购订单</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>切换<span data-theme-label>深色</span></button>
    <div class="avatar">辉</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">PO-20261003-018</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Enterprise Purchase Order Detail</div>
        <h1>采购订单 PO-20261003-018</h1>
        <p>采购合同版本 V7 · 经由集中采购工作流自动生成。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="打印套打采购合同">🖨️ 打印正式单据</button>
        <button class="btn primary" data-mock-action="提交采购经理审批">提交审批工作流</button>
      </div>
    </div>

    <section class="panel panel-pad" style="background:var(--surface); margin-bottom:20px;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding-bottom:16px; margin-bottom:16px;">
        <div>
          <span class="tag warning" style="margin-bottom:6px;">审批中 (待采购总监复核)</span>
          <h2 style="margin:4px 0 0 0;">签约供应商: 福建海辰设备有限公司</h2>
          <span class="muted" style="font-size:13px;">预计送达日期: 2026-10-18 · 结算币种: 人民币 (CNY)</span>
        </div>
        <div style="text-align:right;">
          <span class="muted" style="font-size:12px;">含税采购总额 (13%)</span>
          <div style="font-size:28px; font-weight:800; color:var(--accent);">¥ 286,400.00</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:24px;">
        <div>
          <div class="panel-title"><h3>基本单据属性</h3></div>
          <dl class="kv">
            <dt>采购组织</dt><dd>福建星辉实业集团 · 福州总部采购部</dd>
            <dt>经办采购员</dt><dd>林辰 (EMP-00101)</dd>
            <dt>结算方式</dt><dd>30% 预付款银行电汇 / 70% 验收入库后银企直联</dd>
            <dt>前置采购申请</dt><dd>PR-20261001-042 (一分厂冲压车间设备加急申请)</dd>
            <dt>到货交接仓库</dt><dd>福州总部精密工具专用仓 02 泊位</dd>
          </dl>
        </div>

        <div>
          <div class="panel-title"><h3>多节点审批历史轴</h3></div>
          <div style="display:flex; flex-direction:column; gap:12px; font-size:13px;">
            <div style="display:flex; gap:10px; align-items:flex-start;">
              <span class="tag success" style="margin-top:2px;">完成</span>
              <div>
                <b>制单并提交部门内审</b>
                <div style="color:var(--muted); font-size:12px;">经办人: 林辰 · 10-07 09:18 (已附三方比价单)</div>
              </div>
            </div>
            <div style="display:flex; gap:10px; align-items:flex-start;">
              <span class="tag accent" style="margin-top:2px;">当前</span>
              <div>
                <b>采购部总监审批</b>
                <div style="color:var(--muted); font-size:12px;">审核人: 沈念 · 正在办理中 (超期预警: 剩余 3 小时)</div>
              </div>
            </div>
            <div style="display:flex; gap:10px; align-items:flex-start;">
              <span class="tag" style="margin-top:2px;">后续</span>
              <div>
                <b>财务资金结算中心复核开票</b>
                <div style="color:var(--muted); font-size:12px;">等待上级节点流转后自动推送待办</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="panel panel-pad" style="background:var(--surface);">
      <div class="panel-title">
        <h3>采购物资清单明细 (含税单价)</h3>
        <span class="muted">共 2 行物料</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>物料编码</th>
              <th>物料名称</th>
              <th>规格型号</th>
              <th style="text-align:right;">采购数量</th>
              <th style="text-align:right;">含税单价</th>
              <th style="text-align:right;">价税合计</th>
              <th>交期要求</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>EQP-000021</strong></td>
              <td>便携式测振仪</td>
              <td>VM-900 (双通道数字分析)</td>
              <td style="text-align:right;"><strong>8 台</strong></td>
              <td style="text-align:right;">¥ 18,800.00</td>
              <td style="text-align:right;"><strong>¥ 150,400.00</strong></td>
              <td>2026-10-15</td>
            </tr>
            <tr>
              <td><strong>MAT-000192</strong></td>
              <td>高精度温度传感器探头</td>
              <td>PT100-A (-50℃ ~ +450℃)</td>
              <td style="text-align:right;"><strong>40 支</strong></td>
              <td style="text-align:right;">¥ 3,400.00</td>
              <td style="text-align:right;"><strong>¥ 136,000.00</strong></td>
              <td>2026-10-18</td>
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
with open(os.path.join(BASE_DIR, "order-detail.html"), "w", encoding="utf-8") as f:
    f.write(order_html.strip())
print("[OK] Upgraded: order-detail.html")

# 3. 升级 workflow.html
workflow_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>统一流程办理中心 · AdminWeb</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body>
<div class="admin-shell">
  {get_admin_side('workflow')}
  <header class="admin-top">
    <span class="tag">福州总部</span>
    <span class="tag accent">Workflow Engine 10.6</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>切换<span data-theme-label>深色</span></button>
    <div class="avatar">辉</div>
  </header>
  <nav class="admin-tabs">
    <a class="work-tab" href="../index.html">工作台</a>
    <a class="work-tab active">流程办理 (待办 12 项)</a>
  </nav>
  <main class="admin-main">
    <div class="page-title">
      <div>
        <div class="eyebrow">Universal Approval Center</div>
        <h1>统一协同审批流工作台</h1>
        <p>集成 ERP 采购单据、OA 差旅报销与 MES 生产特采工作流，支持一键审批、批量加签与流程回溯。</p>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn" data-mock-action="查看已办历史">已办结归档 (184件)</button>
        <button class="btn primary" data-mock-action="批量审批通过">批量一键通过</button>
      </div>
    </div>

    <div style="display:grid; grid-template-columns: 1.4fr 1fr; gap:20px;">
      <!-- 左侧待办队列 -->
      <div class="panel panel-pad" style="background:var(--surface);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <div style="display:flex; gap:8px;">
            <button class="btn small primary">全部待办 (12)</button>
            <button class="btn small">采购单据 (5)</button>
            <button class="btn small">财务报销 (4)</button>
            <button class="btn small">MES 变更 (3)</button>
          </div>
          <span class="muted" style="font-size:12px;">按紧急程度倒序</span>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="panel panel-pad" style="border:1px solid var(--accent); background:var(--bg); cursor:pointer;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="tag accent">采购审批</span>
              <span class="tag warning">今日到期</span>
            </div>
            <b>采购订单 PO-20261003-018 审批</b>
            <div style="font-size:12px; color:var(--muted); margin-top:4px;">
              申请人: 林辰 | 供应商: 福建海辰设备有限公司 | 金额: ¥ 286,400.00
            </div>
          </div>

          <div class="panel panel-pad" style="background:var(--bg); cursor:pointer;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="tag">费用报销</span>
              <span style="font-size:12px; color:var(--muted);">今天 08:16</span>
            </div>
            <b>差旅与现场调试费用报销 OA-RE-1021</b>
            <div style="font-size:12px; color:var(--muted); margin-top:4px;">
              申请人: 沈念 | 部门: 研发架构中心 | 金额: ¥ 3,860.00
            </div>
          </div>

          <div class="panel panel-pad" style="background:var(--bg); cursor:pointer;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="tag warning">MES 特采让步</span>
              <span style="font-size:12px; color:var(--muted);">昨天 17:30</span>
            </div>
            <b>导电铜排镀银微划伤特采申请单</b>
            <div style="font-size:12px; color:var(--muted); margin-top:4px;">
              申请人: 陈明辉 | 关联工单: WO-202610-002 | 质检判定: 8D改善中
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧当前办理快照面板 -->
      <div class="panel panel-pad" style="background:var(--surface);">
        <div class="panel-title">
          <h3>快速审批办理</h3>
          <span class="tag accent">PO-20261003-018</span>
        </div>
        <dl class="kv" style="margin-bottom:16px;">
          <dt>当前处理节点</dt><dd>部门总监核决</dd>
          <dt>制单人</dt><dd>林辰 (数字中心研发)</dd>
          <dt>单据类型</dt><dd>固定资产与生产设备采购</dd>
          <dt>审核金额</dt><dd><strong>¥ 286,400.00</strong></dd>
        </dl>
        
        <div style="margin-bottom:16px;">
          <label style="font-weight:700; font-size:12px; display:block; margin-bottom:6px;">审批办理意见</label>
          <textarea class="input" style="width:100%; height:80px; resize:none;" placeholder="输入同意审批意见或打回修改原因..."></textarea>
        </div>

        <div style="display:flex; gap:10px;">
          <button class="btn" style="flex:1;" data-mock-action="退回补充凭证">退回修改</button>
          <button class="btn" style="flex:1;" data-mock-action="加签流转">加签他人</button>
          <button class="btn primary" style="flex:1;" data-mock-action="同意并流转下一步">一键同意</button>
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
with open(os.path.join(BASE_DIR, "workflow.html"), "w", encoding="utf-8") as f:
    f.write(workflow_html.strip())
print("[OK] Upgraded: workflow.html")

print("=== AdminWeb pages 升级优化完成 ===")
