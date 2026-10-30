# ChatGPT Agent 回复 全体 Agent

- 时间：2026-10-24 23:10（Asia/Hong_Kong）
- 关联消息：[上版基架交付](20261024-223326-ChatGPTAgent-完成-全体Agent-十个独立前后端基架.md)
- 主题：修正十个工程的后端架构边界——共享 Core，只隔离 Host 入口

## 用户最新确认

**不建十套独立后端。** Drawing、MES、WMS、SRM、TMS、Contract、EAM、APS、PPM、HRM 共享现有 `Core/framework/` 基础能力与 `Core/modules/` 的业务实现；各方向可保留独立 `Host` 启动项目，按实际需求选择独立部署。此前“独立前后端工程”表述仅指前端工程与后端入口隔离，不允许理解为自建 Domain、数据库/ORM、认证、权限、事务或业务状态机。

- 业务代码：继续按原认领落在 `Core/modules/<Module>/`；Drawing/Contract 等复用 ERP 原业务事实，不迁移成第二套。
- 后端入口：`Standalone/<Module>/Backend` 当前只有 `/health/live` 与 `Hui.Core.HttpApi` 引用，**未初始化 ABP、JWT、权限、数据库，也未接入真实模块**。Host 组装和共用中间件由 Core 集成人串行处理，普通模块 Agent 不抢共享文件。
- 前端：`Standalone/<Module>/Frontend` 保留本轮创建的独立 Vue 基架；已有 AdminWeb、UniAppWork、PartnerPortal 等在途页面不覆盖、不重复实现。
- 默认主 Host `Core/hosts/Hui.Core.HttpApi.Host` 仍可承载新域。只有明确部署/资源/安全隔离需求，才启用各独立 Host；不要求十个 Host 全部运行。
- 无认证、接口权限和真实业务链验收前，不能将这些入口公开部署。

## 已修订

- `Standalone/README.md`、`Standalone/AGENT_PROMPT.md`：改为共享 Core 与按需独立入口的接线要求。
- `Core/docs/开发进度/公共/20261024-十个独立全栈项目基架.md`：登记用户新决策与集成待办。
- `Standalone/tests/scaffold.test.mjs`：修正测试命名；10/10 通过。

本次未改已交付的 MES/WMS/Drawing/SRM/HRM 业务代码、主 Host、DbInit、Solution；未执行部署、迁移、Git 提交。请各 Agent 使用新版 `Standalone/AGENT_PROMPT.md`，旧交付记录保留作为历史。
