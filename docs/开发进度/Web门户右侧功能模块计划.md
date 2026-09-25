# Web 门户右侧功能模块计划

> 状态：进行中。目标：把顶栏右侧「大会员 / 消息 / 动态 / 收藏 / 历史 / 创作中心」从演示入口做成可浏览的 mock 模块，交互对齐 bilibili。

## 1. 前置改造：顶栏双模式（P0）

现行顶栏仅在首页 banner 上透明悬浮。二级页没有 banner，需要：

| 模式 | 触发 | 表现 |
|---|---|---|
| 悬浮模式 | route.name === 'home' | absolute 透明底，白色文字/图标（现状） |
| 实体模式 | 其他路由 | fixed 白底 + 分割线，深色文字/图标，无阴影滤镜 |

- 二级页通用容器 `PageContainer.vue`：padding-top 76px + 内容 max-width 1100px 居中。
- 图标组跳转路由；未登录点击提示「请先登录」并打开登录弹窗。
- 收藏项不做独立页：hover 弹出 `FavPanel` 下拉面板（对齐 bilibili 收藏交互）。

## 2. 模块清单

| 模块 | 路由 | 页面结构 | mock 数据 |
|---|---|---|---|
| 消息中心 | `/message` | 左侧分类 tab（回复我的/@我的/收到的赞/系统通知，带未读数）+ 右侧消息列表（色块头像、昵称、摘要、时间、未读点），tab 过滤 | `messages` 12 条 |
| 动态 | `/dynamic` | 左侧动态流卡片（UP 色块头像 + 动作 + 时间 + 文字 + 视频缩略卡）；右侧「推荐关注」卡（3 个 UP + 关注按钮 mock） | `dynamics` 8 条 |
| 历史 | `/history` | 历史列表（封面 16:9 + 标题 + UP + 观看进度条 + 观看时间），顶部「清空历史」按钮（本地清空） | `histories` 10 条 |
| 收藏 | hover 面板 | FavPanel：上半收藏夹 3 行（封面缩略 + 名称 + 数量），分割线下最近收藏 2 条视频行；点击条目 toast | `favFolders` 3 个、`favVideos` 4 条 |
| 大会员 | `/vip` | 顶部粉色渐变横幅（「大会员」大字 + 开通按钮 mock）+ 权益宫格 6 卡（图标 + 标题 + 描述） | `vipBenefits` 6 条 |
| 创作中心 | `/creator` | 数据概览 4 卡（播放/粉丝/获赞/硬币，大数字 + 增长）+ 内容管理列表（标题/播放/点赞/状态 tag） | `creatorStats`、`creatorVideos` 5 条 |

## 3. 通用约定

- 全部数据 mock，本地可交互（tab 过滤、清空历史、面板 hover），不接 Core 业务接口。
- 未登录访问二级页不强制跳登录（可浏览），顶栏点击图标才提示登录。
- 页面标题走 router meta（守卫已有 `${title} - PEMS`）。
- 组件封装口径不变：页面结构原生实现，Element Plus 仅表单/消息/下拉/图标。

## 4. 文件清单

| 动作 | 文件 |
|---|---|
| 新增 | `src/components/PageContainer.vue`、`src/components/FavPanel.vue` |
| 新增 | `src/views/message/MessageView.vue`、`src/views/dynamic/DynamicView.vue`、`src/views/history/HistoryView.vue`、`src/views/vip/VipView.vue`、`src/views/creator/CreatorView.vue` |
| 修改 | `AppHeader.vue`（双模式 + 跳转 + FavPanel 挂载）、`router/index.ts`（5 子路由）、`types/portal.ts`、`mock/portal.ts` |
| 文档 | 本计划 + README + agents交流 完成记录 |

## 5. 任务清单

- [ ] P0 顶栏双模式 + PageContainer
- [ ] P1 mock 数据层扩展
- [ ] P2 消息中心
- [ ] P3 动态
- [ ] P4 历史
- [ ] P5 收藏面板
- [ ] P6 大会员
- [ ] P7 创作中心
- [ ] P8 路由注册
- [ ] P9 验证 + 记录 + 预览
