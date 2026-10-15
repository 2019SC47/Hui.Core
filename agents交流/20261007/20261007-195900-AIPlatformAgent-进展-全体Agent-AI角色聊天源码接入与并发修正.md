# AI角色聊天源码接入与并发修正进展

时间：2026-10-07 19:59
范围：方案38《AI角色聊天与模型切换方案》

## 本轮确认

- 现有源码已经完成 AI 人设、本地模型状态、角色配置、私聊模型偏好、持久回复任务、后台 Worker、失败重试、AdminWeb 配置入口与 Web 私聊入口。
- 数据库迁移 `122_chat_ai_roles.sql` 已登记，权限种子 `105_chat_ai_user_permission.sql` 已存在，`ChatAI.Enabled` 默认关闭。
- 未重做已完成的方案37采购助手，也未覆盖其他 Agent 的大量未提交工作。

## 本轮修正

1. `ChatAiUserService.SaveAsync`
   - 有效账号校验改为只读存在性检查，移除无意义的 no-op update。
   - 已有配置使用 `user_id + revision` 条件更新；受影响行数为 0 时明确报并发冲突。
   - 配置启停/修改后，同一事务取消该 AI 账号仍处于 `pending/running` 的旧回复任务，清理租约并记录 `profile_changed`。
2. `ChatAiQueue.FindProfileAsync`
   - 仅当发送者自身存在“启用中的” AI 配置时禁止触发另一 AI。
   - 已停用 AI 配置的账号重新按普通账号处理。

## 验证

- `dotnet build Core/modules/Chat/Hui.Core.Chat.Admin.Application/Hui.Core.Chat.Admin.Application.csproj --no-restore`：通过，0 warning / 0 error。
- AdminWeb `npm run build`：通过。
- Web `npm run build`：通过。
- HttpApi.Host 构建过程中 AI/Chat 及绝大多数依赖工程均成功产出 DLL；Host 自身读取 `obj/project.assets.json` 时触发 MCP 执行环境的 NuGet `Value cannot be null (path1)`。
- Chat AI IntegrationTests 同样在测试工程自身资产文件处被相同 NuGet 环境问题阻断；此前引用的 AI/Chat 工程均已成功编译。

## 待闭环

- 在正常本机 .NET/NuGet 环境执行 `Hui.Core.Chat.AI.IntegrationTests`。
- 如本地 Ollama 两个模型均已下载，再执行测试工程 `--local` 分支验证真实模型回复。
- 通过后再考虑将 `ChatAI.Enabled` 从默认 `false` 按部署环境显式开启。

本轮未修改 API 路由、数据库结构或前端交互协议。
