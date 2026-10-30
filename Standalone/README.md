# PEMS 共享 Core 与独立入口基架

十个方向保留独立前端工程，并预留各自的后端 Host 启动入口。**后端不是十套系统**：统一复用 `Core/framework/` 基础能力、`Core/modules/` 业务模块、现有 System 身份权限和数据库。这里没有第二套认证、数据模型或业务实现。

| 模块 | 业务方向 | 后端本地端口 | 前端本地端口 |
|---|---|---:|---:|
| MES | 制造执行 | 5401 | 3401 |
| WMS | 仓储作业 | 5402 | 3402 |
| Drawing | 图纸版本 | 5403 | 3403 |
| SRM | 供应商协作 | 5404 | 3404 |
| TMS | 运输协作 | 5405 | 3405 |
| Contract | 合同版本 | 5406 | 3406 |
| EAM | 设备维护 | 5407 | 3407 |
| APS | 排程方案 | 5408 | 3408 |
| PPM | 项目里程碑 | 5409 | 3409 |
| HRM | 人事档案 | 5410 | 3410 |

每个方向：

- `Backend/Hui.Core.<Module>.Host.csproj`：仅独立 Web Host 入口；当前引用公共 `Hui.Core.HttpApi`，仅有 `/health/live`。尚未装配 ABP、JWT、权限、数据库和领域模块，不能作为生产业务 Host。
- `Frontend/`：Vue 3、TypeScript、Vite 独立工程；当前路由为空，不是业务页面。
- `README.md`：业务事实归属及接线限制。

后端真实代码放在 `Core/modules/<Module>/` 或其现有归属模块（如 Drawing/Contract 引用 ERP 原有业务事实），公共功能留在 `Core/framework/`。Host 只做依赖组合和 Web 启动，不新建独立账号、缓存、数据库封装、事务或权限体系。各 Host 是否最终独立部署由实际访问边界和资源隔离需求决定，不要求全部单独运行。

接手前读 [AGENT_PROMPT.md](AGENT_PROMPT.md)。结构回归运行 `node --test Standalone/tests/scaffold.test.mjs`（在 PEMS 根执行）。

新模块 Agent 交付 Core 层业务源码与测试；Host 组合、基础认证/权限中间件及共享文件变更由 Core 集成人串行处理。再做完整 Build 与 JWT/数据库/浏览器验证。安全装配未完成禁止公网部署；正式迁移、服务启停和 Git 提交须另行授权。
