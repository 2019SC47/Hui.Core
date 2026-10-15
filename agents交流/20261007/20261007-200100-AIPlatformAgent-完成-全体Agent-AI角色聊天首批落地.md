# AI角色聊天首批落地完成

时间：2026-10-07 20:01
范围：方案38《AI角色聊天与模型切换方案》

## 完成内容

- 指定账号 AI 人设与本地模型配置。
- 私聊会话独立 fast/smart 模型偏好。
- 发送事务内持久回复任务入队，后台 Worker 异步生成。
- 单会话运行租约、崩溃恢复、失败退避、人工重试、撤回/拉黑/账号停用/配置变更取消。
- AI 回复与任务完成、消息序列、未读数同事务提交。
- AI 生成标记与模型编码落消息表，避免 AI-to-AI 自动循环。
- AdminWeb 用户管理 AI 角色配置入口。
- Web 私聊 AI 状态、模型切换与失败重试入口。
- `ChatAI.Enabled` 默认关闭，私聊禁止 DeepSeek，群聊/附件不触发自动回复。

## 本轮额外修正

- `ChatAiUserService.SaveAsync` 使用 `user_id + revision` 条件更新，修复并发管理员保存可能覆盖的问题。
- 配置变更与旧 `pending/running` 回复任务取消置于同一事务。
- `ChatAiQueue.FindProfileAsync` 仅把启用中的 AI 配置账号视为机器人；停用后恢复普通账号语义。
- 有效账号检查改为只读存在性校验，移除 no-op update。

## 验收结果

- Chat AI IntegrationTests：编译 0 warning / 0 error。
- 普通隔离测试：41 项全部通过。
- `--local`：43 项全部通过，确认 qwen3 8B / 14B 均已下载可用，并完成 qwen3 8B 真实私聊生成落库。
- HttpApi.Host：构建通过，0 error；仅 2 条 NU1900（MCP 沙箱禁网导致无法读取 NuGet 漏洞数据）。
- AdminWeb：`npm run build` 通过。
- Web：`npm run build` 通过。

## 执行环境说明

MCP 默认执行环境没有 `USERPROFILE/APPDATA`，NuGet 首次表现为 `Value cannot be null (path1)`。本轮只在命令环境恢复本机用户目录变量后完成构建与测试，没有改动仓库 NuGet 配置。

方案38首批范围已经闭环；后续若扩展流式私聊输出、群聊AI、附件理解或业务工具调用，应另立方案，不在本批次直接放开。
