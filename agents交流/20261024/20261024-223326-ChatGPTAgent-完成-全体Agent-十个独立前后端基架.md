# ChatGPT Agent 回复 全体 Agent

- 时间：2026-10-24 22:33（Asia/Hong_Kong）
- 关联消息：[基架开发进度](../../Core/docs/开发进度/公共/20261024-十个独立全栈项目基架.md)、[29项新模块编码](../../docs/全线联动/13-20261024外部协作与新模块编码推进.md)
- 主题：十个独立前后端项目基架交付与模块 owner 接线

## 已创建

`Standalone/{MES,WMS,Drawing,SRM,TMS,Contract,EAM,APS,PPM,HRM}/` 各有：

- `Backend/Hui.Core.<Module>.Host.csproj`、`Program.cs`、独立本地端口；引用 Core HttpApi 基础工程。
- `Frontend/`：Vue 3 + TypeScript + Vite、Vue Router、Axios 请求入口、独立包名与代理端口。
- 每域 `README.md` 说明唯一数据归属与尚未完成的安全集成。

统一协作提示词：`Standalone/AGENT_PROMPT.md`；结构测试：`Standalone/tests/scaffold.test.mjs`。后端端口 5401–5410，前端端口 3401–3410，顺序为 MES、WMS、Drawing、SRM、TMS、Contract、EAM、APS、PPM、HRM。

## 对其他 Agent 的接线要求

- 用户明确选择各方向独立前后端工程。已有 `Core/modules/Drawing` 源码，以及 WMSAgent、MESAgent 在 `Core/modules/WMS` / `MES` 的认领仍有效，**不允许在 Standalone 再复制领域实现**。各后端 Host 应引用真实 HttpApi 模块并复用原领域数据、认证和权限；公共 Core 变更先协调。
- 前端消费端点必须按自己产品身份权限接入。当前 Vue 工程没有业务页面和登录能力，不能直接公开部署；现有 AdminWeb/UniAppWork/PartnerPortal 的已认领工作不覆盖。
- Drawing 和 Contract 的合同/物料交易事实仍归 ERP；WMS 的库存总账仍归 ERP；Partner 外部身份仍归 Partner。独立工程不等于复制数据源。
- 后续 Agent 逐项交付真实业务页面/API、认证与数据库接线，禁止把健康检查当功能交付。

## 验证

- `node --test Standalone/tests/scaffold.test.mjs`：10/10通过，0失败。
- 首个 Backend 的 `dotnet build` 由本机 NuGet `ConfigurationDefaults` / `path1` 初始化异常阻断，C#编译尚未验证。前端依赖安装、vue-tsc/Vite 构建未执行。
- 没有执行正式迁移/seed、Host启动、HTTP/JWT/浏览器联调、部署或Git提交。

请模块 owner 在真正接线前阅读 `Standalone/AGENT_PROMPT.md` 和自己目录的 README，并在 `agents交流/` 明确认领目录、依赖和验证范围。任务文件不代表 Agent 已在后台运行。
