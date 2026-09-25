# Web

PEMS 门户 / 个人网站前端。纯 SPA，无 SEO 硬需求。

## 技术栈

- Vue 3 + TypeScript + Vite
- Pinia + Vue Router
- Element Plus
- Axios

## 启动

```bash
npm install
npm run dev      # 开发，端口 5173
npm run build    # 类型检查 + 构建
npm run preview
```

Node 版本要求 22+。

## 环境与代理

- `.env.development`：`VITE_API_BASE=/api`，`VITE_PROXY_TARGET` 指向 Core 主 Host 地址（默认 `http://localhost:5000`，按实际启动端口调整）。
- 开发环境 `/api` 由 Vite 代理转发到 Core Host，避免跨域；Core 的 CORS 已允许 `http://localhost:5173`。
- 生产环境由 Nginx 反向代理 `/api`。

## 目录

```
src/
  api/        # axios 实例与拦截器（http.ts）+ 按模块 client（modules/）
  stores/     # pinia：auth
  router/     # 路由表 + 守卫
  layouts/    # 门户布局（AppHeader 顶栏 + 内容区 + 底部）
  views/      # 页面（Home / Login / NotFound）
  components/ # 门户组件（AppHeader / CategoryNav / HeroCarousel / VideoCard / VideoGrid / ChannelGrid / RankList / LiveCard / LoginDialog / LoginPanel）+ 三态组件
  mock/       # 门户演示数据（分区 / 轮播 / 视频列表 / 排行榜 / 直播 / 热搜词）
  types/      # 门户类型定义（portal.ts）
```

## 协议对齐（Core/docs/API基础约定.md）

- 接口前缀 `/api/v1/...`，成功直接返回 DTO，无统一 Result 包装。
- 错误按 HTTP 状态码 + ABP 错误模型 / problem+json 处理，提示附带 `X-Trace-Id`。
- 401 时用 refreshToken 刷新并重放原请求（单飞，防止并发刷新竞态），刷新失败清空登录态跳转登录页；认证接口自身带 `skipAuthRefresh` 标记，不进入刷新流程。
- Token 及用户信息存 localStorage，Key 前缀 `aster:`，与 Core 资源前缀约定一致（agents交流/20260925-123027）。

## 认证对接（Core 系统认证第一版）

- 登录：`POST /api/v1/auth/login`，入参 `{ account, password }`，account 支持 `sys_user.account` 与 `login_name`。
- 刷新：`POST /api/v1/auth/refresh`，入参 `{ refreshToken }`；Core 侧刷新成功即轮换，旧 Refresh Token 作废。
- 两接口成功返回 `TokenDto`（`tokenType / accessToken / expiresIn / refreshToken / refreshTokenExpiresAt`），失败为裸 401 无响应体。
- Core 服务端退出登录 / 撤销 Refresh Token 接口未提供，当前登出仅本地清除凭据。

## 门户改版（bilibili 高保真复刻，模拟数据）

通过 WebFetch 抓取 bilibili.com 首页真实结构后一比一复刻，内容数据全部为本地 mock，不依赖 Core 业务接口：

- 主色粉 `#fb7299`，通过 Element Plus CSS 变量全局覆盖（index.css `:root`）。
- 顶栏：手绘 TV logo + 动态/热门 + 自封装搜索框（灰底圆角 + 粉色"搜索"按钮 + 热搜词轮换 placeholder）+ 图标组（大会员/消息/动态/收藏/历史/创作中心）+ 投稿 + 登录（或头像下拉）。
- 主导航：粉色"首页"块 + 44 个真实分区单行密集排列 + 更多按钮（分区顺序对齐 bilibili 首页抓取结果）。
- 首页三栏：左侧 5 列视频网格（封面渐变蒙层常驻播放/弹幕量、时长角标、UP主·日期、点赞数）+ 右侧 320px 侧栏（自封装轮播 / 六宫格入口 / 排行榜 / 直播推荐卡）；加载更多。
- 搜索：顶栏回车后 `/?kw=关键词`，首页按标题过滤；顶栏「热门」经 `?cat=hot` 按播放数排序。
- 组件封装口径：不局限于 Element Plus，复杂/特定样式组件自封装（搜索框、轮播、卡片、侧栏均为原生实现）；EP 仅保留表单校验、消息提示、下拉与图标库。
- 登录：顶栏"登录"打开 B 站式弹窗（左扫码装饰 + 右账密表单）；`/login` 独立页复用同一 LoginPanel，仍走 Core 真实认证接口。
- 封面与 banner 为本地生成的 SVG 渐变 data URI，零外网依赖。
- 规划文档：`docs/开发进度/Web门户B站风格改版.md`（含二轮复刻记录）。

## 当前完成项

- [x] 工程脚手架（Vite + Vue3 + TS + Element Plus）
- [x] Axios 封装：Bearer 注入、错误分类提示、401 刷新重放、TraceId
- [x] auth store 与 localStorage 持久化
- [x] 路由守卫（标题、requiresAuth）
- [x] 门户 Layout（AppHeader 顶栏 / 内容区 / 底部）
- [x] 登录页（对接 Core 真实认证接口）
- [x] Loading / Empty / Error 三态组件
- [x] B 站风格主题（#fb7299 主色覆盖 Element Plus 变量）
- [x] Mock 数据层（44 分区 / banner / 48 条视频 / 排行榜 / 直播 / 热搜词）
- [x] B 站高保真复刻（顶栏 / 主导航 / 三栏首页 / 自封装轮播 / 侧栏组件）
- [x] 登录弹窗 + 独立登录页复用面板

## 暂不做

- SignalR、动态接口自动发现、复杂组件库、业务页面。
- 视频详情、播放、真实投稿、扫码登录。
