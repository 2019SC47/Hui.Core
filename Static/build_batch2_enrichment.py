# -*- coding: utf-8 -*-
"""
PEMS 静态站点第二批业务增强生成器
补齐 Web 商城闭环 (cart, order-pay)、创客编辑器 (editor)、网盘外链分享 (share)、移动端 (H5 shop, UniApp feed, UniApp live)
"""

import os

BASE_DIR = r"D:\Project\PEMS\Static"

def save_html(rel_path, content):
    full_path = os.path.join(BASE_DIR, rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, "w", encoding="utf-8") as f:
        f.write(content.strip())
    print(f"[OK] Generated Batch 2: {rel_path}")

# ==========================================
# 1. Web 商业与创作者闭环
# ==========================================

def build_web_pages():
    # 1.1 采购车与批量核算 cart.html
    cart_html = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>采购清单与购物车 · Aster Web</title>
  <link rel="stylesheet" href="../../../shared/aster.css">
  <link rel="stylesheet" href="../../../shared/switcher.css">
</head>
<body>
  <div class="web-shell">
    <header class="web-top">
      <a class="aster-brand" href="../../index.html"><span class="aster-mark">a</span><strong>Aster Commerce</strong></a>
      <div class="grow"></div>
      <a class="nav-item" href="mall.html">返回商城</a>
      <button class="btn small" data-theme-toggle>换色</button>
      <div class="avatar">采购</div>
    </header>
    <main class="web-main" style="max-width:1100px; margin:24px auto; padding:0 20px;">
      <div class="page-title">
        <div>
          <div class="eyebrow">Enterprise Procurement Cart</div>
          <h1>企业集中采购清单 (3 项物料)</h1>
          <p>享受大客户批量阶梯议价，支持账期付款或预付款账户冲抵。</p>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 2fr 1fr; gap:24px;">
        <div class="panel panel-pad" style="background:var(--surface);">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th><input type="checkbox" checked> 全选</th>
                  <th>物料名称 / 规格</th>
                  <th>协议单价</th>
                  <th>采购数量</th>
                  <th>小计金额</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><input type="checkbox" checked></td>
                  <td>
                    <b>304 不锈钢中厚板 (6×1500×6000)</b>
                    <div style="font-size:12px; color:var(--muted);">产地：太钢天管 | 质保：原厂质保书</div>
                  </td>
                  <td>¥ 2,840.00 / 张</td>
                  <td><input class="input" type="number" value="50" style="width:70px;"></td>
                  <td><strong>¥ 142,000.00</strong></td>
                  <td><button class="btn small danger">移除</button></td>
                </tr>
                <tr>
                  <td><input type="checkbox" checked></td>
                  <td>
                    <b>工业级耐高温氟橡胶密封圈 (DN80)</b>
                    <div style="font-size:12px; color:var(--muted);">规格：邵氏A 75度 | 耐温：250℃</div>
                  </td>
                  <td>¥ 8.50 / 件</td>
                  <td><input class="input" type="number" value="2000" style="width:70px;"></td>
                  <td><strong>¥ 17,000.00</strong></td>
                  <td><button class="btn small danger">移除</button></td>
                </tr>
                <tr>
                  <td><input type="checkbox" checked></td>
                  <td>
                    <b>精密高强度双头螺栓 (M12×120)</b>
                    <div style="font-size:12px; color:var(--muted);">材质：35CrMo 调质高强度</div>
                  </td>
                  <td>¥ 3.20 / 根</td>
                  <td><input class="input" type="number" value="5000" style="width:70px;"></td>
                  <td><strong>¥ 16,000.00</strong></td>
                  <td><button class="btn small danger">移除</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 结算概览卡片 -->
        <div class="panel panel-pad" style="background:var(--surface); height:fit-content;">
          <h3 style="margin:0 0 16px 0;">结算明细</h3>
          <dl class="kv" style="margin-bottom:16px;">
            <dt>物料原价合计</dt><dd>¥ 175,000.00</dd>
            <dt>大客户批量返点</dt><dd style="color:var(--accent);">- ¥ 5,250.00 (3%)</dd>
            <dt>工业物流专用运费</dt><dd>包邮 (买方专车提货)</dd>
            <dt>增值税专用税额 (13%)</dt><dd>¥ 22,067.50</dd>
          </dl>
          <div style="border-top:1px solid var(--border); padding-top:14px; margin-bottom:18px; display:flex; justify-content:space-between; align-items:center;">
            <b style="font-size:16px;">应付总计</b>
            <strong style="font-size:24px; color:var(--accent);">¥ 169,750.00</strong>
          </div>
          <a href="order-pay.html" class="btn primary" style="width:100%; text-align:center; display:block; padding:12px 0; font-size:15px; text-decoration:none;">
            去企业收银台结算 →
          </a>
        </div>
      </div>
    </main>
  </div>
  <script src="../../../shared/aster.js"></script>
  <script src="../../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("Web/pages/commerce/cart.html", cart_html)

    # 1.2 企业收银台 order-pay.html
    pay_html = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>企业收银台 · Aster Pay</title>
  <link rel="stylesheet" href="../../../shared/aster.css">
  <link rel="stylesheet" href="../../../shared/switcher.css">
</head>
<body>
  <div class="web-shell">
    <header class="web-top">
      <a class="aster-brand" href="../../index.html"><span class="aster-mark">¥</span><strong>Aster Pay 企业收银台</strong></a>
      <div class="grow"></div>
      <span class="tag accent">商户编号: MCH-882901</span>
      <button class="btn small" data-theme-toggle>换色</button>
    </header>
    <main class="web-main" style="max-width:800px; margin:32px auto; padding:0 20px;">
      <div class="panel panel-pad" style="background:var(--surface); margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-size:12px; color:var(--muted);">订单编号: ORD-202610-0912</div>
            <h2 style="margin:4px 0 0 0;">304不锈钢及标准紧固件采购批次</h2>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px; color:var(--muted);">应付金额</div>
            <div style="font-size:28px; font-weight:800; color:var(--accent);">¥ 169,750.00</div>
          </div>
        </div>
      </div>

      <div class="panel panel-pad" style="background:var(--surface);">
        <h3 style="margin:0 0 16px 0;">选择企业结算通道</h3>
        <div style="display:flex; flex-direction:column; gap:12px;">
          <label style="border:1px solid var(--border); padding:16px; border-radius:8px; display:flex; align-items:center; gap:14px; cursor:pointer;">
            <input type="radio" name="payType" checked>
            <div>
              <b>🏦 银企直联对公结算 (招商银行 CBS)</b>
              <div style="font-size:12px; color:var(--muted);">自动校验财务预留印鉴，T+0 实时到账出库，免手续费</div>
            </div>
            <span class="tag success" style="margin-left:auto;">推荐首选</span>
          </label>
          <label style="border:1px solid var(--border); padding:16px; border-radius:8px; display:flex; align-items:center; gap:14px; cursor:pointer;">
            <input type="radio" name="payType">
            <div>
              <b>📜 银行电子承兑汇票 (半年期贴现)</b>
              <div style="font-size:12px; color:var(--muted);">支持工行/建行/中行/农行等六大国有行及全国股份制银行电票背书</div>
            </div>
            <span class="tag" style="margin-left:auto;">免息授信</span>
          </label>
          <label style="border:1px solid var(--border); padding:16px; border-radius:8px; display:flex; align-items:center; gap:14px; cursor:pointer;">
            <input type="radio" name="payType">
            <div>
              <b>💳 企业大客户授信月结 (账期 60 天)</b>
              <div style="font-size:12px; color:var(--muted);">当前剩余可用授信额度: ¥ 4,850,000.00</div>
            </div>
            <span class="tag accent" style="margin-left:auto;">AAA级信用</span>
          </label>
        </div>
        <div style="margin-top:24px; display:flex; justify-content:flex-end; gap:12px;">
          <a href="cart.html" class="btn">返回修改订单</a>
          <button class="btn primary" style="padding:10px 32px; font-weight:700;" data-mock-action="提交企业付款">确认立即结算</button>
        </div>
      </div>
    </main>
  </div>
  <script src="../../../shared/aster.js"></script>
  <script src="../../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("Web/pages/commerce/order-pay.html", pay_html)

    # 1.3 创作者编辑器 editor.html
    editor_html = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>技术文章编辑器 · Aster Creator</title>
  <link rel="stylesheet" href="../../../shared/aster.css">
  <link rel="stylesheet" href="../../../shared/switcher.css">
</head>
<body>
  <div class="web-shell">
    <header class="web-top">
      <a class="aster-brand" href="../creator/studio.html"><span class="aster-mark">✎</span><strong>Aster Studio Editor</strong></a>
      <div style="display:flex; align-items:center; gap:10px; margin-left:24px;">
        <span class="tag success">已自动保存于 16:32</span>
      </div>
      <div class="grow"></div>
      <button class="btn small" data-mock-action="存草稿">保存草稿</button>
      <button class="btn small primary" data-mock-action="立即发布">发布到技术社区</button>
      <button class="btn small" data-theme-toggle>深浅切换</button>
    </header>
    <main style="display:grid; grid-template-columns: 1fr 1fr; height: calc(100vh - 60px); background:var(--bg);">
      <!-- 左侧编写区 -->
      <div style="padding:20px 28px; border-right:1px solid var(--border); display:flex; flex-direction:column; gap:16px;">
        <input class="input" value="深入理解 ABP 10.6 与 SqlSugar 单仓库多租户隔离架构设计" style="font-size:20px; font-weight:800; border:none; border-bottom:1px solid var(--border); border-radius:0; padding:8px 0; background:transparent;">
        <div style="display:flex; gap:8px; border-bottom:1px solid var(--border); padding-bottom:10px;">
          <button class="btn small"><b>B</b></button>
          <button class="btn small"><i>I</i></button>
          <button class="btn small">代码块</button>
          <button class="btn small">表格</button>
          <button class="btn small">插入图片</button>
          <button class="btn small">Mermaid 拓扑</button>
        </div>
        <textarea class="input" style="flex:1; resize:none; font-family:monospace; line-height:1.6; font-size:14px; border:none; background:transparent;" placeholder="在这里编写 Markdown 内容...">
# 1. 项目定位与背景

PEMS (Platform Enterprise Management System) 是 Aster 系列的统一单仓库。
跨系统资源根名统一为 `aster`。PostgreSQL 数据库名固定使用 `aster`；Cache / MQ / Metrics / Storage / 环境变量分别使用 `aster:`、`aster.`、`aster_`、`aster/`、`ASTER_`。

## 2. 核心架构约束

- 主 ORM 使用 **SqlSugar**；EF Core / Dapper 仅作为补充。
- 事务统一走 `IUnitOfWork`，业务代码不直接 `BeginTran`。
- PostgreSQL 表关系默认由领域业务模型维护，不强制建立物理外键。

```csharp
public async Task<InvoiceDto> CreateInvoiceAsync(CreateInvoiceInput input)
{
    using var uow = _unitOfWorkManager.Begin();
    var entity = await _invoiceRepository.InsertAsync(input.ToEntity());
    await uow.CompleteAsync();
    return entity.ToDto();
}
```
        </textarea>
      </div>

      <!-- 右侧实时渲染区 -->
      <div style="padding:20px 28px; overflow-y:auto; background:var(--surface);">
        <div class="eyebrow">Realtime Markdown Preview</div>
        <h1 style="font-size:24px; margin:8px 0 16px 0;">深入理解 ABP 10.6 与 SqlSugar 单仓库多租户隔离架构设计</h1>
        <p>PEMS (Platform Enterprise Management System) 是 Aster 系列的统一单仓库。跨系统资源根名统一为 <code>aster</code>。PostgreSQL 数据库名固定使用 <code>aster</code>；Cache / MQ 分别使用 <code>aster:</code> 与 <code>aster.</code>。</p>
        <h2 style="font-size:18px; margin:20px 0 10px 0; border-bottom:1px solid var(--border); padding-bottom:6px;">核心架构约束</h2>
        <ul>
          <li>主 ORM 使用 <strong>SqlSugar</strong>；EF Core / Dapper 仅作为补充。</li>
          <li>事务统一走 <code>IUnitOfWork</code>，业务代码不直接 <code>BeginTran</code>。</li>
          <li>PostgreSQL 表关系默认由领域业务模型维护，不强制建立物理外键。</li>
        </ul>
        <div style="background:#1e293b; color:#cbd5e1; padding:14px; border-radius:6px; font-family:monospace; font-size:13px; line-height:1.5;">
          <span style="color:#38bdf8;">public async</span> Task&lt;InvoiceDto&gt; CreateInvoiceAsync(...)<br>
          {<br>
          &nbsp;&nbsp;<span style="color:#a855f7;">using var</span> uow = _unitOfWorkManager.Begin();<br>
          &nbsp;&nbsp;<span style="color:#a855f7;">var</span> entity = <span style="color:#38bdf8;">await</span> _invoiceRepository.InsertAsync(...);<br>
          &nbsp;&nbsp;<span style="color:#38bdf8;">await</span> uow.CompleteAsync();<br>
          &nbsp;&nbsp;<span style="color:#a855f7;">return</span> entity.ToDto();<br>
          }
        </div>
      </div>
    </main>
  </div>
  <script src="../../../shared/aster.js"></script>
  <script src="../../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("Web/pages/creator/editor.html", editor_html)

    # 1.4 安全网盘外链分享 share.html
    share_html = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>安全外链分享 · Aster Disk</title>
  <link rel="stylesheet" href="../../../shared/aster.css">
  <link rel="stylesheet" href="../../../shared/switcher.css">
</head>
<body style="background:radial-gradient(circle at center, var(--surface) 0%, var(--bg) 100%); min-height:100vh; display:flex; align-items:center; justify-content:center;">
  <div class="panel panel-pad" style="max-width:520px; width:90%; background:var(--surface); box-shadow:0 12px 40px rgba(0,0,0,0.3); border-radius:12px;">
    <div style="text-align:center; margin-bottom:20px;">
      <div class="aster-mark" style="margin:0 auto 10px; width:48px; height:48px; font-size:24px; line-height:48px;">a</div>
      <h2 style="margin:0;">Aster 企业安全加密传输</h2>
      <p style="color:var(--muted); font-size:13px; margin:4px 0 0;">林辰 (数字信息研发中心) 向您分享了受控文件</p>
    </div>

    <div style="background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:16px; margin-bottom:20px; display:flex; align-items:center; gap:14px;">
      <div style="font-size:36px;">📦</div>
      <div class="grow">
        <b>PEMS_Production_Drawing_Assembly_2026.dwg</b>
        <div style="font-size:12px; color:var(--muted); margin-top:2px;">大小: 428.5 MB · 有效期至: 2026-10-14 23:59</div>
      </div>
    </div>

    <div style="margin-bottom:20px;">
      <label style="font-size:12px; color:var(--muted); display:block; margin-bottom:6px;">输入 4 位提取口令 (由分享人提供)</label>
      <input class="input" placeholder="输入口令 (示例: 8848)" value="8848" style="font-size:16px; letter-spacing:4px; text-align:center; width:100%;">
    </div>

    <div style="display:flex; flex-direction:column; gap:10px;">
      <button class="btn primary" style="width:100%; padding:12px 0; font-size:15px; font-weight:700;" data-mock-action="极速下载文件">
        ⚡ 极速验证并下载 (CDN 加速)
      </button>
      <button class="btn" style="width:100%; padding:10px 0;" data-mock-action="在线防泄密预览">
        👁 在线安全预览 (动态水印保护)
      </button>
    </div>
    <div style="text-align:center; margin-top:16px; font-size:11px; color:var(--muted);">
      本链接全程受企业 DLP 数据泄露防护审计监管 · 严禁违规扩散
    </div>
  </div>
  <script src="../../../shared/aster.js"></script>
  <script src="../../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("Web/pages/tools/share.html", share_html)

# ==========================================
# 2. 移动端 (H5 & UniApp)
# ==========================================

def build_mobile_enrichment():
    # 2.1 H5 移动商城 shop.html
    h5_shop = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>微商城 · H5 Mobile</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="background:var(--bg); max-width:480px; margin:0 auto; border:1px solid var(--border); min-height:100vh;">
  <div style="padding:14px 16px; background:var(--surface); border-bottom:1px solid var(--border); display:flex; align-items:center; justify-content:space-between;">
    <a href="../index.html" style="text-decoration:none; color:var(--text); font-weight:700;">← 返回</a>
    <b>PEMS 微商城</b>
    <span class="tag accent">购物车 3</span>
  </div>
  <div style="padding:12px 16px;">
    <input class="input" placeholder="搜索工业品 / 配件 / 劳保..." style="width:100%; margin-bottom:14px;">
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
      <div class="panel panel-pad" style="background:var(--surface); padding:10px;">
        <div style="height:100px; background:#1e293b; border-radius:6px; display:grid; place-items:center; font-size:32px;">🔩</div>
        <b style="font-size:13px; display:block; margin:8px 0 4px;">不锈钢六角螺栓</b>
        <div style="color:var(--accent); font-weight:800;">¥ 1.85 / 件</div>
        <button class="btn small primary" style="width:100%; margin-top:8px;" data-mock-action="加购">＋ 加入采购</button>
      </div>
      <div class="panel panel-pad" style="background:var(--surface); padding:10px;">
        <div style="height:100px; background:#0f172a; border-radius:6px; display:grid; place-items:center; font-size:32px;">⭕</div>
        <b style="font-size:13px; display:block; margin:8px 0 4px;">氟橡胶密封圈</b>
        <div style="color:var(--accent); font-weight:800;">¥ 8.50 / 件</div>
        <button class="btn small primary" style="width:100%; margin-top:8px;" data-mock-action="加购">＋ 加入采购</button>
      </div>
    </div>
  </div>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("H5/pages/shop.html", h5_shop)

    # 2.2 UniApp 圈子动态 feed.html
    feed_html = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>技术动态圈 · UniApp</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
</head>
<body style="background:var(--bg); max-width:480px; margin:0 auto; border:1px solid var(--border); min-height:100vh;">
  <div style="padding:14px 16px; background:var(--surface); border-bottom:1px solid var(--border); display:flex; align-items:center; justify-content:space-between;">
    <a href="../index.html" style="text-decoration:none; color:var(--text); font-weight:700;">← 首页</a>
    <b>技术社群圈子</b>
    <span class="tag">关注 18</span>
  </div>
  <div style="padding:14px;">
    <div class="panel panel-pad" style="background:var(--surface); margin-bottom:12px;">
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
        <div class="avatar">林</div>
        <div>
          <b>林辰 (架构师)</b>
          <div style="font-size:11px; color:var(--muted);">20分钟前 · 发布于福州总部</div>
        </div>
      </div>
      <p style="margin:0 0 10px; font-size:13px; line-height:1.5;">刚刚完成了 PostgreSQL 读写分离压测！在 8000 TPS 高峰压力下，API 平均响应依然稳在 24ms，SqlSugar 的批量查询优化收益太明显了！附架构拓扑图：</p>
      <div style="height:120px; background:#1e1b4b; border-radius:6px; display:grid; place-items:center; font-size:12px; color:#38bdf8;">[Aster 高并发读写分离拓扑图.png]</div>
      <div style="display:flex; justify-content:space-between; margin-top:10px; font-size:12px; color:var(--muted);">
        <span>👍 42 点赞</span>
        <span>💬 15 条技术交流</span>
      </div>
    </div>
  </div>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("UniApp/pages/feed.html", feed_html)

    # 2.3 UniApp 直播 live.html
    live_html = """<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>直播间 · UniApp Live</title>
  <link rel="stylesheet" href="../../shared/aster.css">
  <link rel="stylesheet" href="../../shared/switcher.css">
  <style>body { background:#000; color:#fff; max-width:480px; margin:0 auto; min-height:100vh; display:flex; flex-direction:column; }</style>
</head>
<body>
  <div style="position:relative; height:240px; background:radial-gradient(circle at center, #312e81, #000); display:flex; align-items:center; justify-content:center;">
    <div style="position:absolute; top:12px; left:12px; display:flex; gap:8px;">
      <a href="../index.html" style="color:#fff; text-decoration:none; font-weight:700;">←</a>
      <span class="tag" style="background:#e11d48; color:#fff; border:none;">● 直播中</span>
      <span style="font-size:11px; color:#ccc; line-height:20px;">1,482 在线观看</span>
    </div>
    <div style="text-align:center;">
      <div style="font-size:42px;">📹</div>
      <b style="font-size:15px;">2026 PEMS 工业智能新版本发布现场</b>
    </div>
  </div>
  <div style="flex:1; padding:14px; display:flex; flex-direction:column; justify-content:space-between;">
    <div style="display:flex; flex-direction:column; gap:8px; font-size:12px; max-height:300px; overflow-y:auto;">
      <div style="background:rgba(255,255,255,0.08); padding:6px 10px; border-radius:4px;"><b style="color:#38bdf8;">用户·李工:</b> 新版 MES 工单甘特图真的支持拖拽排产了吗？</div>
      <div style="background:rgba(255,255,255,0.08); padding:6px 10px; border-radius:4px;"><b style="color:#f472b6;">讲师·陈明辉:</b> 支持的！而且底层直接对接 APS 算法引擎。</div>
      <div style="background:rgba(255,255,255,0.08); padding:6px 10px; border-radius:4px;"><b style="color:#34d399;">用户·张三:</b> 供应商协同门户的 ASN 条码支持斑马打印机吗？</div>
    </div>
    <div style="display:flex; gap:8px; margin-top:14px;">
      <input class="input" placeholder="发条技术弹幕参与讨论..." style="flex:1; background:#111; color:#fff; border:1px solid #333;">
      <button class="btn primary small" data-mock-action="发弹幕">发送</button>
    </div>
  </div>
  <script src="../../shared/aster.js"></script>
  <script src="../../shared/switcher.js"></script>
</body>
</html>
"""
    save_html("UniApp/pages/live.html", live_html)

def main():
    print("=== 开始执行 Batch 2 页面扩充 ===")
    build_web_pages()
    build_mobile_enrichment()
    print("=== Batch 2 全部补齐完成 ===")

if __name__ == "__main__":
    main()
