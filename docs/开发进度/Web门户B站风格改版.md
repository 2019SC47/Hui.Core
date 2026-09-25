# Web 门户 B 站风格改版

> 状态：已完成（一轮风格化 + 二轮高保真复刻）。内容数据为本地 mock，登录走 Core 真实接口。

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

## 8. 二轮：B 站高保真复刻（已完成）

用户反馈一轮还原度不足，要求搜索 bilibili 最新样式一比一复刻。通过 WebFetch 抓取 bilibili.com 真实结构确认：

- 顶栏：logo + 动态 / 热门 + 搜索框（灰底圆角 + 粉色"搜索"按钮 + 提示词轮换）+ 右侧图标组（大会员/消息/动态/收藏/历史/创作中心）+ 投稿 + 头像。
- 主导航：粉色"首页"块 + 44 个真实分区单行密集排列（番剧/电影/国创/电视剧/综艺/纪录片/动画/游戏/鬼畜/…/播客）+ 更多按钮。
- 视频卡片：封面底部渐变蒙层常驻播放量/弹幕量，右下时长角标；标题两行；底行「UP主 · 发布日期」+ 点赞数。
- 右侧栏（320px）：轮播图（自封装，非 el-carousel）+ 宫格入口（专栏/直播/活动/课堂/社区中心/新歌热榜）+ 排行榜（前三名橙红序号 + 热度）+ 直播推荐卡（换一换）。
- 三栏布局：主网格（5 列自适应）+ 右侧栏；页面白底，容器 1500px。

组件封装口径（用户明确）：不局限于 Element Plus，复杂/特定样式组件直接手写封装。搜索框、轮播、卡片、侧栏组件均为原生 HTML/CSS 实现；Element Plus 仅保留表单校验（LoginPanel）、消息提示（ElMessage）、下拉（el-dropdown）、图标库。

二轮改动文件：AppHeader.vue / CategoryNav.vue / VideoCard.vue / HeroCarousel.vue（重写），新增 ChannelGrid.vue / RankList.vue / LiveCard.vue，HomeView.vue（三栏）、mock/portal.ts（分区全列表 + 日期 + 排行榜 + 直播 + 宫格数据）、types/portal.ts（RankItem/LiveRoom/ChannelEntry）、index.css / MainLayout.vue（白底 + 1500px）、VideoGrid.vue（5 列参数）。
