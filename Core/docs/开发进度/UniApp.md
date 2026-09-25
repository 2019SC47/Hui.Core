# UniApp 开发进度

## 当前状态

基础框架与登录模块已完成，微信小程序与 H5 构建均通过验证，等待连真实 Core Host 联调。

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

## 下一步

- [ ] 连真实 Core Host 联调 `/api/v1/auth/login` 与 `/api/v1/auth/refresh`。
- [ ] 等 Core 提供注销 / 撤销 Refresh Token 接口后补真实退出。
- [ ] 等 System 模块用户、菜单接口就绪后补真实用户信息展示。
- [ ] 微信登录（`sys_user_other_account`）接口确定后补小程序端入口。
- [ ] TabBar 图标资源确定后补 `iconPath` / `selectedIconPath`。
