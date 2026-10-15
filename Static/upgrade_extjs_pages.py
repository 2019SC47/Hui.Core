# -*- coding: utf-8 -*-
"""
升级优化 ExtJS/pages 现有页面 (purchase, inventory, school) 的侧边栏导航与企业数据深度
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static\ExtJS\pages"

def get_extjs_side(active_key):
    return f"""
    <aside class="ext-side" style="background:#1e293b; color:#cbd5e1; border-right:1px solid #334155;">
      <a class="aster-brand" href="../index.html" style="color:#f8fafc;">
        <span class="aster-mark" style="background:#0ea5e9;">E</span>
        <span><strong>ExtJS Enterprise</strong><small>重度桌面 ERP / MES</small></span>
      </a>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">制造与执行 (MES)</div>
        <a class="nav-item {'active' if active_key=='wo' else ''}" href="work-orders.html"><i class="nav-dot"></i><span>生产排产工单</span></a>
        <a class="nav-item {'active' if active_key=='disp' else ''}" href="dispatch.html"><i class="nav-dot"></i><span>车间派工看板</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">供应链与仓储</div>
        <a class="nav-item {'active' if active_key=='po' else ''}" href="purchase.html"><i class="nav-dot"></i><span>采购计划与订单</span></a>
        <a class="nav-item {'active' if active_key=='inv' else ''}" href="inventory.html"><i class="nav-dot"></i><span>仓储物料库存</span></a>
        <a class="nav-item {'active' if active_key=='invc' else ''}" href="sales-invoice.html"><i class="nav-dot"></i><span>财务开票与对账</span></a>
        <a class="nav-item {'active' if active_key=='asset' else ''}" href="asset-depreciation.html"><i class="nav-dot"></i><span>固定资产与折旧</span></a>
      </div>
      <div class="nav-section">
        <div class="nav-label" style="color:#94a3b8;">其他端与矩阵</div>
        <a class="nav-item" href="../../matrix.html"><i class="nav-dot"></i><span>🧭 矩阵分屏</span></a>
        <a class="nav-item" href="../../Netflix/index.html"><i class="nav-dot"></i><span>🎬 Netflix 影院</span></a>
      </div>
    </aside>
    """

# 1. 升级 purchase.html
po_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>采购计划与订单主从台账 · ExtJS Enterprise</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {get_extjs_side('po')}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">ExtJS 7.7 Classic Master-Detail Grid</span>
    <span class="tag">共 418 笔采购订单</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar" style="background:#0284c7;">采</div>
  </header>
  <nav class="admin-tabs" style="background:#1e293b; border-bottom:1px solid #334155;">
    <a class="work-tab" href="../index.html">ExtJS 工作台</a>
    <a class="work-tab active">采购计划与订单主从视图</a>
  </nav>
  <main class="admin-main" style="padding:16px;">
    <div class="filter-strip" style="padding:8px; margin-bottom:12px;">
      <input class="input" placeholder="输入订单号 (PO-...)" style="width:160px; font-size:12px;">
      <input class="input" placeholder="输入供应商名称..." style="width:200px; font-size:12px;">
      <select class="select" style="font-size:12px;">
        <option>全部状态</option>
        <option>审批中 (Pending)</option>
        <option>已生效执行 (Active)</option>
        <option>已完成入库 (Closed)</option>
      </select>
      <button class="btn small primary">检索单据</button>
      <div class="grow"></div>
      <button class="btn small" data-mock-action="新增采购单">＋ 新增采购单</button>
      <button class="btn small" data-mock-action="复制选定单据">复制行</button>
      <button class="btn small" data-mock-action="批量导出CSV">导出 Store (CSV)</button>
    </div>

    <!-- 主表：主从结构上部 -->
    <div style="background:var(--surface); border:1px solid var(--border); margin-bottom:12px; border-radius:4px;">
      <div style="padding:8px 12px; background:var(--bg); border-bottom:1px solid var(--border); font-weight:700;">
        [Master Grid] 采购订单主列表 (选中 1 条)
      </div>
      <div class="table-wrap" style="max-height:220px; overflow-y:auto;">
        <table>
          <thead>
            <tr>
              <th>订单单号</th>
              <th>供应商全称</th>
              <th>经办采购员</th>
              <th>币种</th>
              <th style="text-align:right;">价税合计 (元)</th>
              <th>预计交期</th>
              <th>审批状态</th>
              <th>版本号</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr style="background:rgba(14,165,233,0.15); border-left:3px solid #0ea5e9;">
              <td><strong>PO-20261003-018</strong></td>
              <td>福建海辰设备有限公司</td>
              <td>林辰</td>
              <td>CNY</td>
              <td style="text-align:right;"><strong>¥ 286,400.00</strong></td>
              <td>2026-10-18</td>
              <td><span class="tag accent">部门审批中</span></td>
              <td>V7</td>
              <td><button class="btn small" data-mock-action="查看合同">合同</button></td>
            </tr>
            <tr>
              <td><strong>PO-20261003-017</strong></td>
              <td>东南工业材料科技有限公司</td>
              <td>林辰</td>
              <td>CNY</td>
              <td style="text-align:right;">¥ 94,200.00</td>
              <td>2026-10-12</td>
              <td><span class="tag success">已生效</span></td>
              <td>V4</td>
              <td><button class="btn small" data-mock-action="查看合同">合同</button></td>
            </tr>
            <tr>
              <td><strong>PO-20261002-062</strong></td>
              <td>苏州泽远机电制造有限公司</td>
              <td>许川</td>
              <td>CNY</td>
              <td style="text-align:right;">¥ 51,800.00</td>
              <td>2026-10-11</td>
              <td><span class="tag warning">供应商待确认</span></td>
              <td>V2</td>
              <td><button class="btn small" data-mock-action="查看合同">合同</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 从表：主从结构下部 -->
    <div style="background:var(--surface); border:1px solid var(--border); border-radius:4px;">
      <div style="padding:8px 12px; background:var(--bg); border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
        <b>[Detail Grid] PO-20261003-018 物料明细行 (共 2 行)</b>
        <div style="display:flex; gap:6px;">
          <button class="btn small" data-mock-action="插入明细行">＋ 增行</button>
          <button class="btn small" data-mock-action="删行">删行</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>行号</th>
              <th>物料编码</th>
              <th>物料名称</th>
              <th>规格型号</th>
              <th style="text-align:right;">采购数量</th>
              <th style="text-align:right;">含税单价</th>
              <th style="text-align:right;">金额小计</th>
              <th>来源申请单</th>
              <th>入库仓库</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td><strong>EQP-000021</strong></td>
              <td>便携式振动分析仪</td>
              <td>VM-900 (双通道数字)</td>
              <td style="text-align:right;">8 台</td>
              <td style="text-align:right;">¥ 18,800.00</td>
              <td style="text-align:right;"><strong>¥ 150,400.00</strong></td>
              <td>PR-20261001-042 / 1</td>
              <td>工具仪器仓</td>
            </tr>
            <tr>
              <td>2</td>
              <td><strong>MAT-000432</strong></td>
              <td>高精度温度传感器探头</td>
              <td>PT100-A (-50℃ ~ +450℃)</td>
              <td style="text-align:right;">40 支</td>
              <td style="text-align:right;">¥ 3,400.00</td>
              <td style="text-align:right;"><strong>¥ 136,000.00</strong></td>
              <td>PR-20261001-042 / 2</td>
              <td>备件恒温仓</td>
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
with open(os.path.join(BASE_DIR, "purchase.html"), "w", encoding="utf-8") as f:
    f.write(po_html.strip())
print("[OK] Upgraded: ExtJS purchase.html")

# 2. 升级 inventory.html
inv_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>仓储物料库存与库位看板 · ExtJS Enterprise</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="font-size:12px;">
<div class="admin-shell">
  {get_extjs_side('inv')}
  <header class="admin-top" style="background:#0f172a; border-bottom:1px solid #334155; color:#f8fafc;">
    <span class="tag accent">ExtJS 7.7 Warehouse Logistics Hub</span>
    <span class="tag success">立体仓自动化就绪 (WMS 直联)</span>
    <div class="grow"></div>
    <button class="btn small" data-theme-toggle>深浅切换</button>
    <div class="avatar" style="background:#0284c7;">仓</div>
  </header>
  <nav class="admin-tabs" style="background:#1e293b; border-bottom:1px solid #334155;">
    <a class="work-tab" href="../index.html">ExtJS 工作台</a>
    <a class="work-tab active">仓储物料台账与安全库存警戒</a>
  </nav>
  <main class="admin-main" style="padding:16px;">
    <div class="filter-strip" style="padding:8px; margin-bottom:12px;">
      <input class="input" placeholder="输入库位号 (如: A-01-04)..." style="width:180px; font-size:12px;">
      <select class="select" style="font-size:12px;">
        <option>全部物理仓库</option>
        <option>福州原料立体仓 A</option>
        <option>精密备件恒温仓 B</option>
        <option>生产车间线边周转仓 C</option>
      </select>
      <select class="select" style="font-size:12px;">
        <option>库存水位状态: 全部</option>
        <option>正常水位 (Normal)</option>
        <option>低库存预警 (Low Warning)</option>
        <option>超储呆滞 (Overstock)</option>
      </select>
      <button class="btn small primary">快速过滤</button>
      <div class="grow"></div>
      <button class="btn small" data-mock-action="新建移库调拨">＋ 库位调拨</button>
      <button class="btn small" data-mock-action="盘点差异确认">生成盘点表</button>
    </div>

    <div class="table-wrap" style="border:1px solid var(--border);">
      <table>
        <thead>
          <tr>
            <th>库位编号</th>
            <th>物料编码</th>
            <th>物料名称</th>
            <th>现有现存量</th>
            <th>锁定/预留量</th>
            <th>可用库存</th>
            <th>安全库存下限</th>
            <th>批次号 (Batch)</th>
            <th>预警指示</th>
            <th>动作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>A-01-04-02</strong></td>
            <td>MAT-000184</td>
            <td>不锈钢中厚板 304</td>
            <td><strong>50 张</strong></td>
            <td>10 张 (WO-001)</td>
            <td><strong>40 张</strong></td>
            <td>15 张</td>
            <td>BAT-202610-09</td>
            <td><span class="tag success">安全</span></td>
            <td><button class="btn small" data-mock-action="移库操作">移库</button></td>
          </tr>
          <tr>
            <td><strong>B-02-11-01</strong></td>
            <td>MAT-000192</td>
            <td>氟橡胶密封圈 (DN80)</td>
            <td><strong>450 件</strong></td>
            <td>300 件 (WO-002)</td>
            <td><strong style="color:var(--danger, #ef4444);">150 件</strong></td>
            <td>500 件</td>
            <td>BAT-202609-88</td>
            <td><span class="tag warning">低库存告警</span></td>
            <td><button class="btn small primary" data-mock-action="发起采购补货申请">申请补货</button></td>
          </tr>
          <tr>
            <td><strong>C-01-01-05</strong></td>
            <td>EQP-000021</td>
            <td>便携式测振仪</td>
            <td><strong>8 台</strong></td>
            <td>0 台</td>
            <td><strong>8 台</strong></td>
            <td>2 台</td>
            <td>EQP-SN-2026</td>
            <td><span class="tag success">安全</span></td>
            <td><button class="btn small" data-mock-action="领用出库">出库</button></td>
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
with open(os.path.join(BASE_DIR, "inventory.html"), "w", encoding="utf-8") as f:
    f.write(inv_html.strip())
print("[OK] Upgraded: ExtJS inventory.html")

print("=== ExtJS pages 升级优化完成 ===")
