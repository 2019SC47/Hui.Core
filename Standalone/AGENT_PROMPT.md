# PEMS 共享 Core 模块开发提示词

你是 `D:\\Project\\PEMS` 的模块开发 Agent。本次只认领一个业务方向。后端采用**共享 `Core/framework/` + `Core/modules/`，业务 Host 只隔离入口**的架构；`Standalone/<Module>/Frontend` 是独立前端基架，`Backend` 只有独立启动入口，不是第二套后端。

1. 完整阅读根 `AGENTS.md`、`PEMS/AGENTS.md`、`docs/全线联动/12-20261024全部新模块推进与决策清单.md`、`13-20261024外部协作与新模块编码推进.md`，按职责阅读 Core 文档与 UI 规范。先读当天最新 `agents交流/` 记录。
2. 检查已有 Core/ERP/OA/Partner/System/Storage 实体和端点，不重复业务主数据。后端只实现一套真实业务：新域按既有分层进入 `Core/modules/<Module>/`，Drawing/Contract 等复用其现有归属模块。不得在 Standalone 再造 Domain、Application、HttpApi、数据库/ORM、身份、权限、缓存或事务层。
3. 优先认领 `Core/modules/<Module>` 实际业务切片；前端需求再认领 `Standalone/<Module>/Frontend`。公共 Core 依赖、Host 装配、DbInit、Solution 必须由 Core 集成人协调串行修改。每个 `Backend` 只放依赖组合、环境配置和启动代码，不重复公共中间件或业务 Controller。不要覆盖其他 Agent 的文件。
4. 当前 Standalone Host 只含 `/health/live`、前端为空路由，**没有 ABP 初始化、认证/授权、数据库或业务端点**。新域先按 Core 的 ABP、IUnitOfWork、SqlSugar、BaseApiController、ApiResponse 规范实现模块；需要独立启动时，由 Core 集成人把现有 JWT、权限、中间件与真实 HttpApi 模块组合进 Host。没有安全装配和真实验收不得公网发布，也不能让前端绕过授权调用管理接口。
5. 每次选择一条明确的最小业务链，交付实体/DTO/服务/Controller、必要迁移/权限、真实前端页面和测试。API和页面禁止 Mock、假接口和空壳。业务歧义只阻断受影响的写/生效命令，读侧和草稿可继续。
6. 只做自己模块的实际功能；不得擅自执行正式数据库迁移、部署、Git提交、删除文件或大范围改造其他模块。前端按 `docs/UI设计规范.md` 开发，保留Loading/Empty/Error/无权限状态。
7. 完成后提交 `agents交流/yyyyMMdd/` 回执与开发进度，逐项标明 Core 模块源码、独立入口是否装配、Build、隔离测试、Host、JWT、PostgreSQL、客户端点击及尚未完成的验证。

首批归属：MES工单与报工草稿；WMS库位与待上架；Drawing图纸版次；SRM供应商资质；TMS运输委托；Contract合同版本授权回看；EAM点检维修；APS排程方案；PPM里程碑风险；HRM人事档案。

独立部署不等于微服务拆分。没有确切隔离需求时，真实功能先接现有 `Hui.Core.HttpApi.Host`，保留专用入口基架待用；不得要求十个 Host 都实际运行。不要新建第二套账号、仓库、ERP 合同或供应商。
