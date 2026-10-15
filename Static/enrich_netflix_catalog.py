# -*- coding: utf-8 -*-
"""
全面充实 Netflix 站点的片单库 (series.html, movies.html, latest.html)
将剧集与特辑电影扩充为 12+ 部深度工业技术大片，具备独立海报图标与详细剧情介绍
"""

import os

NETFLIX_DIR = r"D:\Project\PEMS\Static\Netflix"

series_items = [
    ("单仓库架构演进史", "第 1 季全 8 集 · 4K Ultra HD", "详尽记录统一 Monorepo 的完整历程与跨端协同决断。", "#4C1D95", "⚡"),
    ("PostgreSQL 8000 TPS 攻坚之夜", "第 1 季全 6 集 · 4K HDR", "高频并发读写与连接池优化实战，无物理外键哲学。", "#1E3A8A", "🐘"),
    ("微服务反思录：重归模块化单体", "第 1 季全 8 集 · 1080P 杜比", "告别分布式事务泥潭，用统一进程内总线重塑可靠性。", "#14532D", "🏛"),
    ("10×10 UI 美学流派大碰撞", "第 1 季全 10 集 · 4K HDR", "瑞士理性、新野兽派到赛博机能，跨端一致性视觉实验。", "#D97706", "🎨"),
    ("深入 ABP 10.6：多租户安全防线", "第 1 季全 7 集 · 4K Ultra HD", "细粒度权限矩阵、行级数据隔离与混合云部署实录。", "#BE185D", "🔒"),
    ("SqlSugar 极限性能调优法则", "第 1 季全 5 集 · 4K HDR", "批量写入 3000 条调优与 UnitOfWork 纯净架构解析。", "#0F766E", "⚡"),
    ("容量演进规划：千万级数据极限", "第 1 季全 6 集 · 4K HDR", "冷热数据分离、Redis 二级缓存与读写分离实战演练。", "#B45309", "📈"),
    ("全链路追踪：TraceId 奇幻漂流", "第 1 季全 4 集 · 4K Ultra HD", "Serilog 结构化日志从前端点击一路穿透到慢 SQL 诊断。", "#4338CA", "🔍"),
    ("ExtJS 工业级 MES 重生纪实", "第 1 季全 6 集 · 1080P", "高密度复杂交互、排产甘特图与主从报表的现代化改造。", "#0369A1", "⚙️"),
    ("零停机蓝绿发布实战推演", "第 1 季全 5 集 · 4K HDR", "生产环境数据库版本滚动迁移与 API 优雅平滑下线。", "#15803D", "🚀"),
    ("工业 IoT 与数字孪生大屏全景", "第 1 季全 8 集 · 4K HDR", "MQTT 网关、数控机床振动感知与零碳园区绿色实录。", "#6D28D9", "🌐"),
    ("未来架构：面向十年的工程哲学", "第 1 季全 6 集 · 4K Ultra HD", "软件工程的克制与边界，单仓库架构终极蓝图回顾。", "#831843", "🔮")
]

movie_items = [
    ("aster 跨系统命名白皮书：大电影", "电影特辑 · 112分钟 · 4K HDR", "系统资源根名与多中间件命名规整的一击必杀工程。", "#831843", "🎬"),
    ("没有 MQ 的日子：异步任务的返璞归真", "电影特辑 · 95分钟 · 4K", "不过度引入高危中间件，用轻量定时与信箱保证一致性。", "#1E293B", "⏱"),
    ("重构之夜：告别 14 个独立微服务代码库", "纪录片 · 128分钟 · 杜比视界", "架构师们的闭门决战，统一仓库建立的全程纪实影像。", "#312E81", "⚔️"),
    ("前端对齐之战：当 ExtJS 遇见 Web", "纪录片 · 88分钟 · 4K HDR", "管理端与用户端 API 分离规范的诞生始末与跨 Agent 协作。", "#701A75", "⚖️"),
    ("PostgreSQL MVCC 与超大表分区实战", "电影特辑 · 104分钟 · 4K", "十亿级业务审计日志的高性能物理分区与快速归档。", "#065F46", "🗄️"),
    ("零废话代码：工程干净度的终极追求", "短片特辑 · 64分钟 · 1080P", "删除 12,000 行无用防御代码与废话注释后的代码新生。", "#9A3412", "🧹")
]

def render_grid(items):
    return "".join([f"""
      <div class="nf-card" style="aspect-ratio:16/9; flex:auto; cursor:pointer;" onclick="openModal('{title}', '{meta}', '{desc}')">
        <div class="nf-card-thumb" style="background:{bg}; display:grid; place-items:center; font-size:38px; position:relative; overflow:hidden;">
          <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.8) 100%);"></div>
          <span style="position:relative; z-index:2;">{icon}</span>
        </div>
        <div style="padding:10px 0;">
          <b style="font-size:14px; color:#fff; display:block; margin-bottom:4px;">{title}</b>
          <div style="font-size:12px; color:var(--nf-muted);">{meta}</div>
        </div>
      </div>
    """ for title, meta, desc, bg, icon in items])

def upgrade_pages():
    # 1. series.html
    p_series = os.path.join(NETFLIX_DIR, "series.html")
    with open(p_series, "r", encoding="utf-8") as f:
        c = f.read()
    start_tag = '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:24px;">'
    end_tag = '</div>\n  </div>'
    if start_tag in c:
        pre = c.split(start_tag)[0] + start_tag
        post = end_tag + c.split(end_tag)[1]
        new_c = pre + render_grid(series_items) + post
        with open(p_series, "w", encoding="utf-8") as f:
            f.write(new_c)
        print("[OK] Enriched: Netflix/series.html (12 连载剧集)")

    # 2. movies.html
    p_movies = os.path.join(NETFLIX_DIR, "movies.html")
    with open(p_movies, "r", encoding="utf-8") as f:
        c = f.read()
    if start_tag in c:
        pre = c.split(start_tag)[0] + start_tag
        post = end_tag + c.split(end_tag)[1]
        new_c = pre + render_grid(movie_items) + post
        with open(p_movies, "w", encoding="utf-8") as f:
            f.write(new_c)
        print("[OK] Enriched: Netflix/movies.html (6 电影特辑)")

    # 3. latest.html
    p_latest = os.path.join(NETFLIX_DIR, "latest.html")
    with open(p_latest, "r", encoding="utf-8") as f:
        c = f.read()
    if start_tag in c:
        pre = c.split(start_tag)[0] + start_tag
        post = end_tag + c.split(end_tag)[1]
        # 最新上线包含最新的 8 部作品
        new_c = pre + render_grid(series_items[:4] + movie_items[:4]) + post
        with open(p_latest, "w", encoding="utf-8") as f:
            f.write(new_c)
        print("[OK] Enriched: Netflix/latest.html (8 最新上线)")

if __name__ == "__main__":
    upgrade_pages()
