# -*- coding: utf-8 -*-
"""
生成 PEMS Netflix 旗舰流媒体静态网站全套页面：
1. index.html (首页)
2. series.html (剧集频道)
3. movies.html (电影与纪录片频道)
4. latest.html (最新上线)
5. my-list.html (我的片单)
6. watch.html (全屏沉浸播放器)
"""

import os

NETFLIX_DIR = r"D:\Project\PEMS\Static\Netflix"

def get_navbar(active_tab):
    return f"""
  <nav class="nf-navbar">
    <div class="nf-nav-left">
      <a class="nf-brand-logo" href="index.html">NETFLIX</a>
      <ul class="nf-nav-links">
        <li><a class="nf-nav-link {'active' if active_tab=='home' else ''}" href="index.html">首页</a></li>
        <li><a class="nf-nav-link {'active' if active_tab=='series' else ''}" href="series.html">剧集</a></li>
        <li><a class="nf-nav-link {'active' if active_tab=='movies' else ''}" href="movies.html">电影特辑</a></li>
        <li><a class="nf-nav-link {'active' if active_tab=='latest' else ''}" href="latest.html">最新上线</a></li>
        <li><a class="nf-nav-link {'active' if active_tab=='mylist' else ''}" href="my-list.html">我的片单</a></li>
      </ul>
    </div>
    <div class="nf-nav-right">
      <button class="nf-icon-btn" title="搜索">🔍</button>
      <button class="nf-icon-btn" title="通知">🔔</button>
      <div class="nf-avatar" title="当前用户: 辉">辉</div>
      <a href="../index.html" style="color:var(--nf-muted); text-decoration:none; font-size:12px; margin-left:10px; border:1px solid #444; padding:4px 10px; border-radius:4px;">
        返回 PEMS
      </a>
    </div>
  </nav>
"""

def get_footer():
    return """
  <footer class="nf-footer">
    <div>问答与反馈服务中心 · 常见问题解答 · 开发者账户</div>
    <div class="nf-footer-links">
      <a class="nf-footer-link" href="#">音效与字幕设置</a>
      <a class="nf-footer-link" href="#">帮助中心与工单</a>
      <a class="nf-footer-link" href="#">礼品卡兑换</a>
      <a class="nf-footer-link" href="#">媒体中心</a>
      <a class="nf-footer-link" href="#">技术投资者关系</a>
      <a class="nf-footer-link" href="#">工作机会</a>
      <a class="nf-footer-link" href="#">使用条款</a>
      <a class="nf-footer-link" href="#">隐私权声明</a>
    </div>
    <div>© 2026 PEMS Netflix Edition · Aster Design System · 仅供 UI 体验与 Mock 数据参考</div>
  </footer>
"""

def get_modal():
    return """
  <div class="nf-modal-backdrop" id="nfModalBackdrop">
    <div class="nf-modal-container">
      <button class="nf-modal-close" onclick="closeModal()">✕</button>
      <div class="nf-modal-hero" style="background-image:linear-gradient(rgba(0,0,0,0.3), rgba(20,20,20,0.9)), radial-gradient(circle, #2E1065, #141414);">
        <div class="nf-modal-hero-overlay"></div>
        <div style="position:relative; z-index:2;">
          <h2 id="modalTitle" style="font-size:36px; font-weight:900; margin:0 0 10px;">剧集详情</h2>
          <div style="display:flex; gap:12px; align-items:center;">
            <a class="nf-btn nf-btn-play" href="watch.html">▶ 继续播放 S1:E1</a>
            <button class="nf-action-circle" onclick="toggleMyList(this)">+</button>
            <button class="nf-action-circle">👍</button>
          </div>
        </div>
      </div>
      <div class="nf-modal-body">
        <div style="display:grid; grid-template-columns: 2fr 1fr; gap:28px; margin-bottom:28px;">
          <div>
            <div id="modalMeta" style="color:#46D369; font-weight:700; margin-bottom:10px;">
              2026 | 98% Match | 16+ | 8 集 | 4K Ultra HD
            </div>
            <p id="modalDesc" style="color:#E5E5E5; line-height:1.6; font-size:15px; margin:0 0 16px;">
              深入剖析单仓库统一架构实践。从 .NET 10 底座到 PostgreSQL 无外键并发设计，展现大型软件工程中最真实的克制与决断。
            </p>
          </div>
          <div style="font-size:13px; color:var(--nf-muted); line-height:1.8;">
            <div><span style="color:#777;">主讲 / 主演:</span> 辉, 伊芙, 沈念</div>
            <div><span style="color:#777;">技术类型:</span> 系统架构, 后端工程, 工业互联</div>
            <div><span style="color:#777;">本片特点:</span> 硬核, 真实场景, 零废话</div>
          </div>
        </div>

        <h3 style="font-size:20px; font-weight:700; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:10px; margin:0 0 16px;">
          分集列表 (Episodes) · 第 1 季
        </h3>
        <div class="nf-episode-row" onclick="location.href='watch.html'">
          <div class="nf-ep-num">1</div>
          <div class="nf-ep-thumb" style="background:#2A1B4E; display:grid; place-items:center;">▶</div>
          <div class="nf-ep-info">
            <div class="nf-ep-title"><span>第 1 集: 为什么开始 Monorepo 重构</span><small style="color:var(--nf-muted);">48 分钟</small></div>
            <p class="nf-ep-desc">从分散的 14 个独立微服务代码库，到统一单仓库管理。我们经历的技术阻断与最终决断。</p>
          </div>
        </div>
        <div class="nf-episode-row" onclick="location.href='watch.html'">
          <div class="nf-ep-num">2</div>
          <div class="nf-ep-thumb" style="background:#1E293B; display:grid; place-items:center;">▶</div>
          <div class="nf-ep-info">
            <div class="nf-ep-title"><span>第 2 集: PostgreSQL 8000 TPS 攻坚之夜</span><small style="color:var(--nf-muted);">52 分钟</small></div>
            <p class="nf-ep-desc">面对高频并发读写与复杂的连接池耗尽危机，团队如何优化 SQLSugar 批量查询与二阶缓存。</p>
          </div>
        </div>
        <div class="nf-episode-row" onclick="location.href='watch.html'">
          <div class="nf-ep-num">3</div>
          <div class="nf-ep-thumb" style="background:#312E81; display:grid; place-items:center;">▶</div>
          <div class="nf-ep-info">
            <div class="nf-ep-title"><span>第 3 集: 无物理外键的优雅设计哲学</span><small style="color:var(--nf-muted);">44 分钟</small></div>
            <p class="nf-ep-desc">数据库关系默认由领域聚合维护，为何在大型工程中强行物理外键反而会成为灾难。</p>
          </div>
        </div>
      </div>
    </div>
  </div>
"""

# 1. 首页 index.html
index_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Netflix · PEMS 原创技术流媒体特辑</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  {get_navbar("home")}

  <!-- 巨幅海报 Hero Billboard -->
  <header class="nf-billboard" style="background-image: radial-gradient(circle at 70% 30%, #4C1D95 0%, #1E1B4B 40%, #141414 90%);">
    <div class="nf-billboard-overlay"></div>
    <div class="nf-billboard-content">
      <div class="nf-original-badge">PEMS 独家自制剧集</div>
      <h1 class="nf-billboard-title">单仓库架构演进史</h1>
      <p class="nf-billboard-desc">
        当团队厌倦了分散在十几个仓库里的重复造轮子，一次统一 Monorepo 的豪赌悄然展开。从 .NET 10 底座到跨端 API 契约，这是架构师最硬核的技术实战。
      </p>
      <div class="nf-billboard-btns">
        <a class="nf-btn nf-btn-play" href="watch.html">▶ 播放</a>
        <button class="nf-btn nf-btn-info" onclick="openModal('单仓库架构演进史', '2026 | 99% Match | 16+ | 8 集 | 4K Ultra HD', '深入剖析企业级单体与多端复用的终极重构。')">
          ⓘ 详细信息
        </button>
      </div>
    </div>
  </header>

  <!-- 视频行 1: 热门推荐 -->
  <section class="nf-row-container">
    <div class="nf-row-header">
      <h2 class="nf-row-title">🔥 正在热播 · 热门推荐 (Trending Now)</h2>
      <a class="nf-row-explore" href="series.html">探索全部 ↗</a>
    </div>
    <div class="nf-slider">
      <div class="nf-card" onclick="openModal('PostgreSQL 8000 TPS 攻坚之夜', '2026 | 99% Match | 4K HDR', '面对高频并发读写与复杂的连接池耗尽危机，团队如何优化 SQLSugar 批量查询。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #1E3A8A, #0F172A); display:grid; place-items:center;">
          <div style="font-size:32px;">🐘</div>
          <span class="nf-card-tag">热门</span>
        </div>
        <div class="nf-card-hover-box">
          <div class="nf-card-hover-body">
            <div class="nf-hover-actions">
              <a class="nf-action-circle play" href="watch.html">▶</a>
              <button class="nf-action-circle" onclick="event.stopPropagation(); toggleMyList(this);">+</button>
              <button class="nf-action-circle">👍</button>
            </div>
            <div class="nf-hover-meta">
              <span class="nf-match-rate">99% Match</span>
              <span class="nf-age-pill">16+</span>
              <span>6 集</span>
              <span class="nf-hd-badge">4K</span>
            </div>
            <div class="nf-hover-tags">
              <span>高并发</span><span>PostgreSQL</span><span>性能调优</span>
            </div>
          </div>
        </div>
      </div>

      <div class="nf-card" onclick="openModal('无物理外键的优雅设计', '2026 | 97% Match | 电影特辑', '数据库关系默认由领域聚合维护，为何在大型工程中强行物理外键反而会成为灾难。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #701A75, #18181B); display:grid; place-items:center;">
          <div style="font-size:32px;">⛓</div>
          <span class="nf-card-tag">独家</span>
        </div>
        <div class="nf-card-hover-box">
          <div class="nf-card-hover-body">
            <div class="nf-hover-actions">
              <a class="nf-action-circle play" href="watch.html">▶</a>
              <button class="nf-action-circle" onclick="event.stopPropagation(); toggleMyList(this);">+</button>
              <button class="nf-action-circle">👍</button>
            </div>
            <div class="nf-hover-meta">
              <span class="nf-match-rate">97% Match</span>
              <span class="nf-age-pill">13+</span>
              <span>1小时42分</span>
              <span class="nf-hd-badge">HD</span>
            </div>
            <div class="nf-hover-tags">
              <span>架构哲学</span><span>数据库设计</span><span>领域驱动</span>
            </div>
          </div>
        </div>
      </div>

      <div class="nf-card" onclick="openModal('微服务反思录：重返单体巨石', '2026 | 95% Match | 8 集', '从疯狂拆分微服务到运维成本雪崩，一家技术团队如何理性回归优雅单体。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #14532D, #052E16); display:grid; place-items:center;">
          <div style="font-size:32px;">🏛</div>
        </div>
        <div class="nf-card-hover-box">
          <div class="nf-card-hover-body">
            <div class="nf-hover-actions">
              <a class="nf-action-circle play" href="watch.html">▶</a>
              <button class="nf-action-circle" onclick="event.stopPropagation(); toggleMyList(this);">+</button>
              <button class="nf-action-circle">👍</button>
            </div>
            <div class="nf-hover-meta">
              <span class="nf-match-rate">95% Match</span>
              <span class="nf-age-pill">16+</span>
              <span>8 集</span>
              <span class="nf-hd-badge">4K</span>
            </div>
            <div class="nf-hover-tags">
              <span>微服务</span><span>单体架构</span><span>运维治理</span>
            </div>
          </div>
        </div>
      </div>

      <div class="nf-card" onclick="openModal('错误处理的极简之法', '2026 | 94% Match | 4 集', '全局统一异常处理、明确业务消息与 TraceId 贯穿前后端的最佳实战。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #7C2D12, #1C1917); display:grid; place-items:center;">
          <div style="font-size:32px;">🔍</div>
        </div>
        <div class="nf-card-hover-box">
          <div class="nf-card-hover-body">
            <div class="nf-hover-actions">
              <a class="nf-action-circle play" href="watch.html">▶</a>
              <button class="nf-action-circle" onclick="event.stopPropagation(); toggleMyList(this);">+</button>
              <button class="nf-action-circle">👍</button>
            </div>
            <div class="nf-hover-meta">
              <span class="nf-match-rate">94% Match</span>
              <span class="nf-age-pill">全年龄</span>
              <span>4 集</span>
              <span class="nf-hd-badge">HD</span>
            </div>
            <div class="nf-hover-tags">
              <span>TraceId</span><span>异常规范</span><span>全链路追踪</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 视频行 2: 今日 TOP 10 大数字排行榜 -->
  <section class="nf-row-container">
    <div class="nf-row-header">
      <h2 class="nf-row-title">🏆 今日技术热播榜 TOP 10 (Top 10 in Tech Today)</h2>
    </div>
    <div class="nf-slider">
      <div class="nf-top10-card" onclick="openModal('单仓库架构演进史', 'TOP 1 · 99% Match', '稳居榜首的架构年度巨献。')">
        <div class="nf-top10-num">1</div>
        <div class="nf-top10-poster" style="background:linear-gradient(135deg, #4C1D95, #1E1B4B); display:grid; place-items:center; font-size:42px;">⚡</div>
      </div>
      <div class="nf-top10-card" onclick="openModal('PostgreSQL 8000 TPS 攻坚之夜', 'TOP 2 · 98% Match', '数据库高并发实战纪录片。')">
        <div class="nf-top10-num">2</div>
        <div class="nf-top10-poster" style="background:linear-gradient(135deg, #1E3A8A, #0F172A); display:grid; place-items:center; font-size:42px;">🐘</div>
      </div>
      <div class="nf-top10-card" onclick="openModal('无物理外键的优雅设计', 'TOP 3 · 97% Match', '反思企业级外键灾难。')">
        <div class="nf-top10-num">3</div>
        <div class="nf-top10-poster" style="background:linear-gradient(135deg, #701A75, #18181B); display:grid; place-items:center; font-size:42px;">⛓</div>
      </div>
      <div class="nf-top10-card" onclick="openModal('ExtJS 的高密艺术', 'TOP 4 · 96% Match', '经典企业 ERP 界面效率为什么不可替代。')">
        <div class="nf-top10-num">4</div>
        <div class="nf-top10-poster" style="background:linear-gradient(135deg, #0F766E, #134E4A); display:grid; place-items:center; font-size:42px;">📊</div>
      </div>
      <div class="nf-top10-card" onclick="openModal('数字孪生车间纪实', 'TOP 5 · 95% Match', '福州1号精密加工厂真实三维态势。')">
        <div class="nf-top10-num">5</div>
        <div class="nf-top10-poster" style="background:linear-gradient(135deg, #0284C7, #082F49); display:grid; place-items:center; font-size:42px;">🏭</div>
      </div>
    </div>
  </section>

  <!-- 视频行 3: PEMS 原创技术特辑 -->
  <section class="nf-row-container">
    <div class="nf-row-header">
      <h2 class="nf-row-title">✨ PEMS 原创深度特辑 (PEMS Originals)</h2>
    </div>
    <div class="nf-slider">
      <div class="nf-card" onclick="openModal('夜航电台：代码背后的执念', '2026 | 98% Match | 12 集', '关于工程师的孤独、克制与审美。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #831843, #500724); display:grid; place-items:center;">
          <div style="font-size:32px;">📻</div>
          <span class="nf-card-tag">原创</span>
        </div>
      </div>
      <div class="nf-card" onclick="openModal('工业网关与边缘协议实录', '2026 | 96% Match | 8 集', 'Modbus 与 OPC-UA 在严苛车间环境下的生存之道。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #1E293B, #0F172A); display:grid; place-items:center;">
          <div style="font-size:32px;">📡</div>
          <span class="nf-card-tag">原创</span>
        </div>
      </div>
      <div class="nf-card" onclick="openModal('UI 风格大爆炸：从瑞士理性到新野兽派', '2026 | 97% Match | 10 集', '如何为同一业务场景设计 10 款截然不同的视觉美学。')">
        <div class="nf-card-thumb" style="background:linear-gradient(135deg, #D97706, #78350F); display:grid; place-items:center;">
          <div style="font-size:32px;">🎨</div>
          <span class="nf-card-tag">原创</span>
        </div>
      </div>
    </div>
  </section>

  {get_modal()}
  {get_footer()}

  <script src="./assets/js/netflix.js"></script>
  <script src="../shared/switcher.js"></script>
</body>
</html>
"""

with open(os.path.join(NETFLIX_DIR, "index.html"), "w", encoding="utf-8") as f:
    f.write(index_html)
print("已成功创建: Netflix/index.html")

# 2. 剧集频道 series.html
series_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>剧集频道 (Series) · Netflix PEMS</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  {get_navbar("series")}

  <div style="padding:100px 4% 40px;">
    <h1 style="font-size:38px; font-weight:900; margin:0 0 8px;">架构连载剧集 (Series)</h1>
    <p style="color:var(--nf-muted); margin:0 0 32px;">按季连载的工程重构纪录与长线系统设计剖析。</p>

    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:24px;">
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('单仓库架构演进史', '第 1 季全 8 集', '详尽记录统一 Monorepo 的完整历程。')">
        <div class="nf-card-thumb" style="background:#4C1D95; display:grid; place-items:center; font-size:36px;">⚡</div>
        <div style="padding:10px 0;"><b>单仓库架构演进史</b><div style="font-size:12px; color:var(--nf-muted);">全 8 集 · 4K Ultra HD</div></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('PostgreSQL 攻坚之夜', '第 1 季全 6 集', '并发性能突击。')">
        <div class="nf-card-thumb" style="background:#1E3A8A; display:grid; place-items:center; font-size:36px;">🐘</div>
        <div style="padding:10px 0;"><b>PostgreSQL 攻坚之夜</b><div style="font-size:12px; color:var(--nf-muted);">全 6 集 · 4K HDR</div></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('微服务反思录', '第 1 季全 8 集', '回归单体。')">
        <div class="nf-card-thumb" style="background:#14532D; display:grid; place-items:center; font-size:36px;">🏛</div>
        <div style="padding:10px 0;"><b>微服务反思录</b><div style="font-size:12px; color:var(--nf-muted);">全 8 集 · 1080P</div></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('UI 风格大爆炸', '第 1 季全 10 集', '10 款美学实验。')">
        <div class="nf-card-thumb" style="background:#D97706; display:grid; place-items:center; font-size:36px;">🎨</div>
        <div style="padding:10px 0;"><b>UI 风格大爆炸</b><div style="font-size:12px; color:var(--nf-muted);">全 10 集 · 4K HDR</div></div>
      </div>
    </div>
  </div>

  {get_modal()}
  {get_footer()}
  <script src="./assets/js/netflix.js"></script>
  <script src="../shared/switcher.js"></script>
</body>
</html>
"""
with open(os.path.join(NETFLIX_DIR, "series.html"), "w", encoding="utf-8") as f:
    f.write(series_html)
print("已成功创建: Netflix/series.html")

# 3. 电影特辑 movies.html
movies_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>电影与纪录片特辑 (Films) · Netflix PEMS</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  {get_navbar("movies")}

  <div style="padding:100px 4% 40px;">
    <h1 style="font-size:38px; font-weight:900; margin:0 0 8px;">技术电影与长篇特辑 (Films)</h1>
    <p style="color:var(--nf-muted); margin:0 0 32px;">沉浸式单部 90 分钟以上技术纪录片与工程深度特辑。</p>

    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:24px;">
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('无物理外键的优雅设计', '长篇特辑 · 1小时42分', '数据库哲学的思辨。')">
        <div class="nf-card-thumb" style="background:#701A75; display:grid; place-items:center; font-size:36px;">⛓</div>
        <div style="padding:10px 0;"><b>无物理外键的优雅设计</b><div style="font-size:12px; color:var(--nf-muted);">1小时42分 · 纪录片</div></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('ExtJS 的高密艺术', '长篇特辑 · 1小时18分', '为什么桌面经典无法替代。')">
        <div class="nf-card-thumb" style="background:#0F766E; display:grid; place-items:center; font-size:36px;">📊</div>
        <div style="padding:10px 0;"><b>ExtJS 的高密艺术</b><div style="font-size:12px; color:var(--nf-muted);">1小时18分 · 专题纪录</div></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('数字孪生车间纪实', '长篇特辑 · 1小时35分', '精密制造工厂三维仿真纪实。')">
        <div class="nf-card-thumb" style="background:#0284C7; display:grid; place-items:center; font-size:36px;">🏭</div>
        <div style="padding:10px 0;"><b>数字孪生车间纪实</b><div style="font-size:12px; color:var(--nf-muted);">1小时35分 · 工业大片</div></div>
      </div>
    </div>
  </div>

  {get_modal()}
  {get_footer()}
  <script src="./assets/js/netflix.js"></script>
  <script src="../shared/switcher.js"></script>
</body>
</html>
"""
with open(os.path.join(NETFLIX_DIR, "movies.html"), "w", encoding="utf-8") as f:
    f.write(movies_html)
print("已成功创建: Netflix/movies.html")

# 4. 最新上线 latest.html
latest_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>最新上线 (New & Popular) · Netflix PEMS</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  {get_navbar("latest")}

  <div style="padding:100px 4% 40px;">
    <h1 style="font-size:38px; font-weight:900; margin:0 0 8px;">本周最新释出 (New & Popular)</h1>
    <p style="color:var(--nf-muted); margin:0 0 32px;">全新上线的技术实战录像与架构讲座。</p>

    <div style="display:flex; flex-direction:column; gap:24px;">
      <div style="display:flex; gap:20px; background:var(--nf-surface); padding:20px; border-radius:8px;">
        <div style="width:280px; aspect-ratio:16/9; background:#4C1D95; border-radius:6px; display:grid; place-items:center; font-size:40px;">⚡</div>
        <div>
          <span style="color:#E50914; font-weight:800; font-size:12px;">今日上线</span>
          <h2 style="margin:4px 0 10px;">单仓库架构演进史 · 第 1 季全集</h2>
          <p style="color:var(--nf-muted); line-height:1.6; max-width:700px;">
            系统性梳理 PEMS Monorepo 的演进策略。为什么我们要从多仓库走向统一单仓库，如何避免循环依赖，以及如何在真实企业场景中长期维持代码的高信噪比。
          </p>
          <a class="nf-btn nf-btn-play" href="watch.html" style="font-size:14px; padding:8px 20px;">▶ 立即播放</a>
        </div>
      </div>
    </div>
  </div>

  {get_modal()}
  {get_footer()}
  <script src="./assets/js/netflix.js"></script>
  <script src="../shared/switcher.js"></script>
</body>
</html>
"""
with open(os.path.join(NETFLIX_DIR, "latest.html"), "w", encoding="utf-8") as f:
    f.write(latest_html)
print("已成功创建: Netflix/latest.html")

# 5. 我的片单 my-list.html
mylist_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>我的片单 (My List) · Netflix PEMS</title>
  <link rel="stylesheet" href="./assets/css/netflix.css">
  <link rel="stylesheet" href="../shared/switcher.css">
</head>
<body>
  {get_navbar("mylist")}

  <div style="padding:100px 4% 40px; min-height:60vh;">
    <h1 style="font-size:38px; font-weight:900; margin:0 0 8px;">我的片单 (My List)</h1>
    <p style="color:var(--nf-muted); margin:0 0 32px;">已加入稍后观看清单的技术剧集与电影。</p>

    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:24px;">
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('单仓库架构演进史', '已收藏', '随时可继续播放。')">
        <div class="nf-card-thumb" style="background:#4C1D95; display:grid; place-items:center; font-size:36px;">⚡</div>
        <div style="padding:10px 0;"><b>单仓库架构演进史</b></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('PostgreSQL 攻坚之夜', '已收藏', '高并发必看。')">
        <div class="nf-card-thumb" style="background:#1E3A8A; display:grid; place-items:center; font-size:36px;">🐘</div>
        <div style="padding:10px 0;"><b>PostgreSQL 攻坚之夜</b></div>
      </div>
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto;" onclick="openModal('无物理外键的优雅设计', '已收藏', '架构哲学。')">
        <div class="nf-card-thumb" style="background:#701A75; display:grid; place-items:center; font-size:36px;">⛓</div>
        <div style="padding:10px 0;"><b>无物理外键的优雅设计</b></div>
      </div>
    </div>
  </div>

  {get_modal()}
  {get_footer()}
  <script src="./assets/js/netflix.js"></script>
  <script src="../shared/switcher.js"></script>
</body>
</html>
"""
with open(os.path.join(NETFLIX_DIR, "my-list.html"), "w", encoding="utf-8") as f:
    f.write(mylist_html)
print("已成功创建: Netflix/my-list.html")

# 6. 全屏沉浸播放器 watch.html (已由定制高级播放器实现，保留该文件)
# with open(os.path.join(NETFLIX_DIR, "watch.html"), "w", encoding="utf-8") as f:
#     f.write(watch_html)
print("[OK] Netflix watch.html 保持高级独立播放器版本")

print("Netflix 全套 6 个旗舰页面构建完成！")
