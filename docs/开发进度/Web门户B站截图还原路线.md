# Web 门户 B 站截图 1:1 还原路线

> 状态：已完成（M1-M6 全部落地）。基准：用户提供的 bilibili.com 首页截图（2026-09-25），按图 1:1 还原。
> 前置：`.gitignore` 已忽略 `.workbuddy/`（M1 完成，已移出 git 跟踪）。

## 1. 截图与现行实现的差异清单

| 模块 | 现行实现 | 截图目标 |
|---|---|---|
| 顶栏 | 白底 fixed | 透明悬浮于活动 banner 之上，白色文字/图标 |
| 顶栏左侧 | logo + 动态/热门文字 | logo + 图标导航行：首页 / 番剧 / 直播 / 游戏中心 / 会员购 / 漫画 / 赛事 / 下载客户端 |
| 搜索框 | 灰底 + 右侧文字按钮 | 白底圆角大框 + 右侧圆形粉色搜索图标按钮 |
| 顶栏右侧 | 图标组横排（图标左字右） | 头像 + 竖排图标组（图标上、文字下）+ 粉色"投稿"胶囊按钮 |
| Banner | 320px 侧栏内小轮播 | 全宽活动大 banner（黄绿合战主题插画，多帧轮播，左下 bilibili 水印） |
| 分区导航 | 粉色首页块 + 44 分区单行 | 左侧圆形图标 + 动态/热门竖排；中部白色圆角块阵两行（番剧…动物 + 更多）；右侧宫格两行（专栏/活动/社区中心/直播/课堂/新歌热榜） |
| 右侧栏 | 320px（轮播/宫格/排行榜/直播卡） | 移除——截图版式为 banner + 分区导航 + 全宽网格 |
| 视频网格 | minmax 180px（约 5 列） | 全宽 auto-fill 200px（1500 容器约 6 列） |

## 2. 关键假设（截图未覆盖区域，如有出入以实际 B 站为准纠正）

- 截图仅展示页面顶部；banner 以下按 bilibili 现行版式处理：banner 即轮播、无右侧栏、全宽视频网格。
- banner 活动图（黄绿合战）用同风格 SVG 渐变插画模拟，文案保留截图原词（"黄绿合战""9月24日~10月4日 每天中午12点更新时间！"）；左下水印按截图保留 "bilibili" 字样。
- 顶栏透明悬浮、不做滚动吸顶（截图未展示滚动后状态）。
- "更多 ∨" 点击展开全部分区（截图内为精选 22 分区）。

## 3. 模块拆解与还原顺序

| 模块 | 内容 | 涉及文件 |
|---|---|---|
| M1 | git 忽略 .workbuddy | `.gitignore`（已完成，git rm --cached 移出跟踪） |
| M2 | 顶部活动 banner（全宽轮播）+ 透明悬浮顶栏 | 新增 `HeroBanner.vue`；重写 `AppHeader.vue` |
| M3 | 分区导航区（左快捷列 + 白块阵 + 右宫格） | 重写 `CategoryNav.vue`；`mock/portal.ts` 加 zoneCategories |
| M4 | 全宽内容区布局 | 重写 `HomeView.vue`；调整 `MainLayout.vue`；删除 `HeroCarousel/ChannelGrid/RankList/LiveCard.vue` |
| M5 | 联动微调（登录弹窗入口、搜索、热门入口在新版式下的表现） | 视 M2-M4 结果微调 |
| M6 | 验证 + 记录 + 预览 | build / agents交流 / README / memory |

## 4. 图标映射（已验证存在性）

- 顶栏导航行：首页 House、番剧 Film、直播 VideoCameraFilled、游戏中心 Aim、会员购 Ticket、漫画 Reading、赛事 Trophy、下载客户端 Download。
- 顶栏右侧组：大会员 Medal、消息 BellFilled、动态 Sunny、收藏 Star、历史 Clock、创作中心 EditPen。
- 宫格：专栏 Notebook、直播 VideoCameraFilled、活动 Calendar、课堂 Reading、社区中心 ChatDotRound、新歌热榜 TrendCharts（沿用现有彩色映射）。
- 注：Gamepad / Diamond 不存在，已用 Aim / Ticket 替代。

## 5. 任务清单

- [x] M1 git 忽略 .workbuddy
- [x] M2 顶部 banner + 悬浮顶栏（HeroBanner 新增 3 帧轮播；AppHeader 透明悬浮 + 图标导航行 + 竖排图标组）
- [x] M3 分区导航区（左快捷列 + 白块阵两行 + 更多展开全量 + 右宫格两行；mock 加 zoneCategories）
- [x] M4 全宽内容区（HomeView 去 aside；MainLayout 去 padding/max-width；删除 HeroCarousel/ChannelGrid/RankList/LiveCard）
- [x] M5 联动微调（搜索/热门入口/登录弹窗在新版式下验证正常）
- [x] M6 验证（vue-tsc + vite build 通过）+ 记录 + 预览
