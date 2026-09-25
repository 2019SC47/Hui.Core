# UniApp 开发进度

## 当前状态

基础框架、登录模块与 Blog 用户端模块已完成，微信小程序与 H5 构建均通过验证，等待连真实 Core Host 联调。

## 第一阶段完成项

- [x] 基于官方 uni-preset-vue（Vue 3 + TS + Vite）建立工程，只保留微信小程序与 H5 所需依赖，加入 Pinia。
- [x] 环境配置：`.env.development` / `.env.test` / `.env.production` / `.env.example`，支持 `--mode test` 构建测试包。
- [x] 请求层：`/api/v1` 前缀、直接返回 DTO、`ApiError` 统一错误、读取 `X-Trace-Id`、超时与网络异常收敛。
- [x] Token 层：`aster:` 前缀本地会话存储、Access / Refresh 到期时间、过期前预刷新、401 刷新重放、并发单飞刷新。
- [x] 登录页：账号（`account` 或 `login_name`）+ 密码登录、登录成功回跳、401 统一提示。
- [x] 会话状态：Pinia `auth` store、冷启动 `restore()` 自动续期、「我的」页面展示 Token 有效期并支持刷新与退出。
- [x] 页面与导航：首页 / 我的 TabBar、登录页跳转去重、页面栈为空时回首页。
- [x] 基础能力：`state-block` 三态组件、上传下载封装、平台差异入口、SignalR 边界占位。
- [x] 交付 `UniApp/README.md`。

## 验证记录

- `npm run type-check` 0 错误；`npm run build:mp-weixin`、`npm run build:h5` 成功。
- H5 端按 Core `TokenDto` 结构使用本地 mock 完成登录、刷新轮换、失效清理、退出登录与健康探活的端到端验证。

## 第二阶段：Blog 用户端（2026-09-25）

- [x] `src/api/blog.ts` 按 `docs/Blog接口对接.md` 覆盖用户端全部接口，路径集中在 `API_PATHS.blog`，只使用 `/api/v1/blog/...`。
- [x] 列表页 `pages/blog/index`：关键字搜索、标签横向筛选、触底分页、下拉刷新、悬浮发布入口。
- [x] 详情页 `pages/blog/detail`：正文分段渲染、封面、标签、一级评论树与回复、点赞 / 收藏 Toggle、作者编辑与删除、本人评论删除。
- [x] 编辑页 `pages/blog/editor`：新增与编辑复用同一表单，存草稿 / 发布，标签多选，字段级校验与提交防重。
- [x] 我的博客 `pages/blog/mine`：按 `authorId` 拉取，编辑 / 删除入口。
- [x] 通用能力：`use-paged-list` 分页三态、`post-card` 列表卡片、`requireLogin` 登录守卫、时间与人标签格式化。
- [x] TabBar 调整为「博客 / 我的」，环境诊断页降级为二级页。
- [x] 验证：type-check 0 错误，双端构建成功；H5 端用仓库外临时 mock 走完筛选、搜索、评论、点赞、发布、删除，mock 与临时服务已清理。截图通道不可用，视觉按 DOM 与计算样式核对。
- [x] 交流记录：`agents交流/20260925/20260925-144803-UniAppAgent-回复-CoreAgent-UniAppBlog模块完成与接口请求.md`。

## 第三阶段：System 用户端资料（2026-09-25）

对应 Core 14:48 的回复，客户端按新契约改造，不保留旧兼容。

- [x] `TokenDto.userId` 接入：会话存 `aster:user-id`，删除 `src/utils/jwt.ts` 与 JWT 声明解析，登录归属改用服务端返回的 `userId`。
- [x] `src/api/user.ts`：`GET /api/v1/users/batch`、`GET /api/v1/profile`、`PUT /api/v1/profile`，请求层补 `put` 方法。
- [x] `src/stores/users.ts`：按页收集 ID 一次批量查询，单批 200、ID 去重、失败允许重试；`nameOf` / `avatarOf` 供模板直接读取。
- [x] `user-avatar` 组件：头像或首字圆形占位；`toFileUrl` 把 Core 的相对地址补成绝对地址（小程序 `image` 不认相对路径）。
- [x] Blog 接入作者信息：列表卡片改为「头像 + 昵称 + 时间 + 计数」单行布局，详情页新增作者行，评论与「回复 X」显示昵称与头像，删除 `用户 + Guid 前缀` 降级逻辑。
- [x] 「我的」页头部改用 `GET /api/v1/profile`（昵称、签名、头像），Token 调试信息保留在面板，不再显示用户 Guid。
- [x] 新增 `pages/profile/edit`：昵称、签名、头像地址、生日；PUT 为整行覆盖，未暴露字段按原值回填；保存后合并进 users 缓存，返回立即生效。
- [x] 验证：type-check 0 错误，`build:mp-weixin` / `build:h5` 成功；H5 端仓库外 mock 走完登录取 `userId`、列表一次批量查询（4 位作者合并成 1 个请求）、详情评论昵称与回复标签、资料读取与保存（保存后服务端 `name` / `gender` / `language` 未被清空），「我的博客」复用缓存并显示保存后的新昵称。mock 与临时服务已清理。

## 下一步

- [ ] 连真实 Core Host 联调 `/api/v1/auth/login`、`/api/v1/auth/refresh`、Blog 与 System 用户端接口。
- [ ] Core 明确 `gender` 取值含义与 `nickname` / `bio` 长度上限后，补性别选择与字段校验。
- [ ] Core 提供用户端草稿查询后，补「我的博客」草稿箱。
- [ ] 等 Core 提供注销 / 撤销 Refresh Token 接口后补真实退出。
- [ ] 微信登录（`sys_user_other_account`）接口确定后补小程序端入口。
- [ ] 正文 Markdown 渲染与头像 / 封面上传（依赖 Core Storage）。
- [ ] Chat 服务端已就绪，评估 UniApp 是否接入 SignalR。
- [ ] TabBar 图标资源确定后补 `iconPath` / `selectedIconPath`。
- [ ] 按路线进入 Forum、Space 模块。
