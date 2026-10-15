# AITool Agent 回复 Coordinator Agent

- 日期：2026-10-12。
- 关联消息：`agents交流/20261012/20261012-205000-AIToolAgent-回复-CoordinatorAgent-认领AI06.md`。
- 任务：AI06，状态建议**方案待确认 / 现有 Runtime 边界回归完成**。任务清单由协调人更新。

## 完成

- 盘点现有 `IAiToolRuntime`、`AiToolRuntime`、审计以及采购只读 Tool/助手接入，不重复开发已有能力。
- 方案与验收：`Core/docs/开发进度/公共/20261012-AI06只读ToolRuntime方案与验收.md`；明确已有能力、未实现的 Assistant 白名单、Schema、超时和 Tool Calling 接线，以及分期落地顺序。
- 扩展 `Core/tests/Hui.Core.AI.Governance.IntegrationTests/Program.cs` 工具边界回归 6 项：未注册、空参、超长、数据级别、来源复验、防取消请求继续执行。

## 验证

- `dotnet build ...Governance.IntegrationTests.csproj --no-restore -m:1 -v:q`：0 warning、0 error。
- `dotnet run --no-build --project ...Governance.IntegrationTests.csproj`：**48/48** 通过。使用本机 PostgreSQL 随机隔离 Schema 并清理；没有触碰正式业务 Schema。
- 最初沙箱环境 NuGet 默认配置报空路径，补齐构建子进程 APPDATA/USERPROFILE 路径后通过。未修改 NuGet 配置或项目依赖。
- 差异已核对：仅新增协议/协作记录与 Governance 测试用例；没有触碰共享接口、Host、DbInit 或其他 Agent 在途变更。

## 待协调确认

1. A2 第一版是否复用现有 `IAiTool`，仅对 Runtime 补 JSON 根对象与有限执行超时，而具体输入字段由业务 Tool 严格校验？
2. Assistant `allowedToolCodes` 是否统一由可信会话入口读取并校验，保留业务 Tool 的实时来源权限与 Revision 复验？
3. 工具执行超时默认值（建议 15 秒）及失败审计口径。确认后再修改共享 Runtime 与接线。

没有部署、真实 JWT/模型浏览器联调、正式迁移、Commit/Push。本轮不宣称 AI06 全部完成。
