# Web 门户 B 站风格改版

> 状态：进行中。用户要求参考 hui-vue 的 bilibili 视觉，用 mock 数据构造门户首页与登录窗口。

## 1. 目标

- Web/ 首页改版为类 bilibili 门户：顶栏 + 轮播 + 分区筛选 + 视频卡片网格。
- 登录改为 B 站式弹窗（顶栏入口），/login 独立页复用同一面板。
- 内容数据全部来自本地 mock，不依赖 Core 业务接口。
- 认证逻辑（auth store / http.ts / api/modules/auth.ts 真实登录接口）保持不动。

## 2. 视觉基准（来自 hui-vue 分析）

- 主色粉 `#fb7299`，白底，克制阴影与圆角。
- 顶栏三段式：左 logo + 分区入口 / 中搜索框 / 右登录 + 消息 + 头像。高度约 60px，白底细分割线。
- 视频卡片：封面 16:10、右下时长角标、标题最多两行、UP 主、播放/弹幕数。hover 上浮。
- 登录弹窗：约 750px，左侧二维码装饰区 + 右侧账密表单 + 底部协议文案。

## 3. 范围

做：

- 主题样式系统（Element Plus CSS 变量覆盖主色）。
- Mock 数据层（types + mock）。
- 首页改版：AppHeader / CategoryNav / HeroCarousel / VideoCard / VideoGrid / 加载更多。
- 登录弹窗 + 登录页复用面板。
- MainLayout / NotFound 配合调整。

不做：

- 不接 Core 业务接口，视频、分区、热搜均为 mock。
- 不做 SEO、SSR。
- 不改 auth store / http.ts / api/modules/auth.ts。
- 不做扫码登录真实逻辑，仅视觉装饰。

## 4. 页面与组件拆解

| 模块 | 文件 | 说明 |
|---|---|---|
| 顶栏 | `src/components/AppHeader.vue` | logo + 热搜词搜索框 + 登录/头像 + 消息图标 |
| 分区条 | `src/components/CategoryNav.vue` | 横向分区筛选，选中态主色 |
| 轮播 | `src/components/HeroCarousel.vue` | el-carousel，banner 数据 |
| 卡片 | `src/components/VideoCard.vue` | 封面/时长角标/标题/UP 主/播放弹幕 |
| 网格 | `src/components/VideoGrid.vue` | 响应式 grid + 空态 |
| 登录面板 | `src/components/LoginPanel.vue` | 账密表单，调 auth.login 真实接口 |
| 登录弹窗 | `src/components/LoginDialog.vue` | 左扫码装饰 + 内嵌 LoginPanel |
| 首页 | `src/views/HomeView.vue` | 组装以上 + 加载更多 |
| 登录页 | `src/views/LoginView.vue` | 复用 LoginPanel |
| 布局 | `src/layouts/MainLayout.vue` | 换 AppHeader，去掉旧头部 |

## 5. Mock 数据设计

- `src/types/portal.ts`：Category、Banner、VideoItem、HotSearchWord。
- `src/mock/portal.ts`：categories 10+、banners 4、videos 40+（标题/UP 主/时长/播放/弹幕/分区/封面 seed）、hotSearchWords 8。
- 封面：本地生成 SVG 渐变 data URI（含播放键装饰），零外网依赖，加载失败另有兜底。
- 数值格式化：万级缩写（如 1.2万）。

## 6. 主题样式约定

- `index.css` 顶部 `:root` 覆盖 Element Plus 变量：`--el-color-primary` 及 light-x / dark-2 系列。
- 全局：白底 `#fff`、正文 `#18191c`、辅助 `#9499a0`、分割线 `#e3e5e7`。
- 卡片圆角 6px，阴影克制，hover 加深上浮。
- 图标仅使用 `@element-plus/icons-vue` 已确认存在的名称（house/search/user/bell/video-camera/film/headset/basketball/food/coffee/camera/monitor/chat-dot-round/star/promotion/reading 等）。

## 7. 任务清单

- [x] #1 规划文档
- [x] #2 主题样式系统 + Mock 数据层（封面改为本地 SVG data URI）
- [x] #3 门户组件 + 首页改版
- [x] #4 B 站风格登录窗口（弹窗 + 独立页复用 LoginPanel）
- [x] #5 验证（vue-tsc + vite build 通过）+ 记录 + 预览
