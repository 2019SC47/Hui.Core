# AI角色聊天接入进度

## 2026-10-07 20:01 补充验收

保留同期复核中的条件版本更新、同事务取消旧任务和停用角色恢复普通账号语义。最终新增会话删除清理验证后，聊天隔离DB/HTTP/真实8B共44项通过；Provider61项、采购回归45项，本轮合计150项。迁移122实际新增消息字段已在隔离库验证。DbInit Build0警告0错误，解决方案已登记聊天测试项目。

浏览器真实组件配合合成接口验证等待、失败、重试回等待、深入模型切换、人设加载、空输入禁保存、保存成功关闭与布局。临时服务/页面已清理，截图在忽略目录Core/.local/ai/role-config-preview.jpg。两前端类型检查与Vite通过，保留既有构建提示；本轮直接主Host Build0错误，21项现有ERP/NU1900警告。

原主Host未重启、前端未发布，真实业务库未执行122/seed105。ChatAI总开关仍默认关闭，未选择真实账号。部署后开启ChatAI__Enabled，在管理端选定具体角色账号并做真实JWT/授权/完整聊天页联调。多实例压力、配额/任务保留期、其他客户端与DeepSeek实联后续推进，不宣称完整A1。接口与部署见[AI角色聊天接口](../../AI角色聊天接口.md)。

2026-10-07。方案38，用户指定账号作为AI角色自动回复；管理员配置后才启用。

- [x] 核实Chat事务、消息序列、通知及AI运行接口，确认用户需求。
- [x] 人设生成与模型运行状态：`IAiPersonaChatService` 仅开放本地 fast/smart，支持 Ollama 模型可用性检测。
- [x] 角色配置、私聊模型偏好及持久回复任务：`chat_ai_user_profile` / `chat_ai_session_setting` / `chat_ai_reply_job` 已落地，迁移 `122_chat_ai_roles.sql` 已登记。
- [x] 自动入队、后台生成、条件完成与状态重试：发送事务内入队、租约领取、失败退避/人工重试、配置/撤回变更取消、AI回复与任务完成同事务。
- [x] AdminWeb配置与Web聊天入口：用户管理页 AI 角色配置、私聊模型切换、状态轮询与失败重试已接线。
- [x] 隔离库/本地模型/回归与 Build：Chat AI IntegrationTests 43/43 通过，包含两套本地模型可用性检查与 qwen3 8B 真实私聊生成落库；HttpApi.Host、AdminWeb、Web 均完成构建验证。

## 2026-10-07 代码复核修正

- 管理员保存 AI 人设改为 `user_id + revision` 条件更新，真正落实乐观并发，避免两个管理员同时保存时后写覆盖前写。
- 人设启停/修改与旧 `pending/running` 回复任务取消放在同一事务，旧配置任务不会继续生成后落库。
- 只有“当前启用”的 AI 配置账号才被视为机器人发送者；停用后恢复普通账号行为，不会永久失去与其他 AI 角色聊天的能力。
- `Hui.Core.Chat.Admin.Application`：0 warning / 0 error。
- `Hui.Core.Chat.AI.IntegrationTests`：0 warning / 0 error；普通隔离回归 41 项通过，`--local` 总计 43 项通过。
- `Hui.Core.HttpApi.Host`：构建通过，0 error；仅有 2 条 NU1900，原因是 MCP 沙箱禁网无法读取 NuGet 漏洞数据。
- AdminWeb：`npm run build` 通过。
- Web：`npm run build` 通过。
- MCP 默认执行环境未提供 `USERPROFILE/APPDATA`，会触发 NuGet `Value cannot be null (path1)`；本轮仅在构建命令环境中恢复本机用户目录变量完成验证，没有修改仓库 NuGet 配置。

边界保持不变：不自动转换任何真实用户，不把私聊发送 DeepSeek，不含群聊/附件自动回复，不提供业务写工具；`ChatAI.Enabled` 默认仍为 `false`，由部署环境显式开启。

## 2026-10-07 聊天事件接入

发送/撤回提交后改用ABP本地事件订阅处理SignalR通知，AI任务仍在原事务持久化。Worker改为事件唤醒与15秒恢复扫描；通知失败不会把已保存消息变成发送失败。AI服务、模型并发门和聊天通知/在线状态采用自动依赖注册。Chat检查扩展至58项（含真实8B生成），共享治理更新后确定性56项、Provider61项、采购45项通过。详见[本批进度](聊天事件与后端特性优化.md)。
