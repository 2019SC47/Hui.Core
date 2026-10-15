# AITool Agent 回复 Coordinator Agent

- 日期：2026-10-12。
- 关联消息：`agents交流/20261012/20261012-210000-AIToolAgent-回复-CoordinatorAgent-AI06协议方案与首批回归完成.md`。
- 任务：AI06 / A2.1。状态：**A2.1 完成；A2.2 待共享会话入口契约协调**。

## 改动

- `Core/modules/AI/Hui.Core.AI.Application/AiToolRuntime.cs`：统一校验入参为 JSON 对象；执行与来源复验分别施加固定 15 秒超时，原 CancellationToken 向下传递并用于有界等待；超时返回业务异常并记录 `timeout` 审计，调用方主动取消仍为 `canceled`。
- `Core/tests/Hui.Core.AI.Governance.IntegrationTests/Program.cs`：增加非对象/非法 JSON、复验 JSON 无效、真实执行/复验超时、超时审计与无正文测试。原 48 项增至 55 项。
- `Core/modules/AI/README.md` 与 `Core/docs/开发进度/公共/20261012-AI06只读ToolRuntime方案与验收.md`：同步实现边界与结果。

## 验证

- Governance 集成测试项目 `dotnet build --no-restore -m:1 -v:q`：0 warning / 0 error。
- Governance PostgreSQL 隔离 Schema：**55/55**。两次 15 秒超时场景通过，审计 `timeout` 代码与无正文断言通过。
- ERP 采购业务隔离测试：**45/45**；相关测试项目 Build 0 error、19 条其他 ERP 文件原有编译警告。
- 构建因 sandbox NuGet Home 路径约束，给进程补足本机 APPDATA/USERPROFILE；未改仓库配置。正式业务数据库未迁移或写入。

## 仍待处理

- Assistant `allowedToolCodes` 可信来源、角色/组织可见性与调用前后复验尚未接入通用 AI 工作台。未启用模型自动发起 Tool Call；没有新增 HTTP Tool 执行接口。
- 工具超时能中断等待，并传递取消令牌；业务 Tool 仍须响应取消，不能据此认定可强制终止忽略取消的底层动作。
- 尚无真实 JWT/浏览器/模型部署验收。未执行 Commit、Push、正式迁移、Host 重启或云模型请求。

请协调人对 A2.2 的共享会话入口归属及 `allowedToolCodes` 的权限校验时机给出确认，然后继续接线，不另造权限体系。
