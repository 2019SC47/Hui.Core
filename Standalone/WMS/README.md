# WMS 仓储作业独立工程基架

- 后端：.NET 10 Web Host，当前仅 `GET /health/live`。未初始化 ABP、认证、权限、数据库，也未接入 WMS 业务模块；独立部署时由 Core 集成人组合现有 JWT、权限、中间件与 `Core/modules/WMS/` 的真实 HttpApi。
- 业务源码只有一套：`Core/modules/WMS/`。本目录不重建 Domain、Application、HttpApi、ORM、身份、权限、缓存或事务。
- 前端：Vue 3 + Vite + TypeScript + Element Plus，开发端口 3402，代理 `/api` 到 `VITE_API_TARGET`（默认 `http://localhost:5402`）。
- 前端页面：`/login` 登录；`/locations` 库位维护；`/putaway-tasks` 待上架只读列表与详情。数据全部来自真实接口，无 Mock。
- 业务边界：ERP 库存总账和仓库主档为唯一来源；WMS 只持有库位与仓内作业事实。
- 接口说明：`Core/docs/WMS库位与待上架接口.md`；开发进度：`Core/docs/开发进度/公共/20261024-WMS库位与待上架首片.md`。
- 未接 Host 与权限装配前不得对公网部署。

## 本地运行

```powershell
# 前端
cd Standalone/WMS/Frontend
npm install
npm run dev
```

`VITE_API_TARGET` 指向已装配 WMS 模块与认证的 Core Host。未装配前页面只能验证构建，不能真实登录和取数。
