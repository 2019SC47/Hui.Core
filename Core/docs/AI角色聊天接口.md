# AI角色聊天接口

2026-10-07。指定已有账号成为AI角色；普通账号不会自动回复。账号名只是社区人设，不表示接入对应厂商模型。角色目前使用本地Qwen3，私聊不会外发DeepSeek。

## 管理端

全部要求登录，独立权限`system.user.ai.configure`，Application再次查当前授权。AdminWeb用户管理每行提供“AI角色”入口。

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/v1/admin/chat/ai-users/{userId}` | 当前配置，未配置时enabled=false、revision=0 |
| PUT | `/api/v1/admin/chat/ai-users/{userId}` | 保存enabled、persona、modelCode、revision |
| GET | `/api/v1/admin/chat/ai-models` | 本地模型状态 |

Persona为1～1000字符；modelCode只接受`general.fast/general.smart`。目标账号必须有效。revision为读取时版本，旧版本保存拒绝，修改后版本加1。修改人设、默认模型或开关会使旧版本任务取消。runtimeEnabled显示后台总开关，配置可在开启后台前保存。建议使用专用角色账号。

## 用户端

要求登录、实际私聊成员资格、两端有效且未拉黑。群聊、聊天室、附件、语音及AI账号互发不自动回复。

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/v1/chat/sessions/{sessionId}/ai` | runtimeEnabled、isAi、botUserId、modelCode、models及最近任务状态 |
| PUT | `/api/v1/chat/sessions/{sessionId}/ai/model` | `{ "modelCode": "general.smart" }`，所选模型须已下载且服务在线 |
| POST | `/api/v1/chat/sessions/{sessionId}/ai/replies/{sourceId}/retry` | 当前用户在该会话的失败任务重试 |

响应沿用ApiResponse。模型偏好是私聊会话级配置，仅用于之后的新消息；已入队消息保留模型快照。任务状态`pending/running/done/failed/canceled`。failureCode包括`generation_failed/input_too_long/incomplete_reply/attempts_exhausted/context_changed/profile_changed/interrupted`，不作为机器人正文显示。

普通Send与SignalR协议保留；ChatMessageDto新增`isAiGenerated/aiModelCode`。AI回复引用源消息，继续走消息序列、变更序列、未读计数与通知。Web展示AI标识、模型切换、等待/生成/失败及重试。

## 任务与数据

发送提交后发布`ChatMessageSentEvent`，撤回提交后发布`ChatMessageRecalledEvent`。HttpApi订阅器推送消息与会话通知，Application订阅器在已持久化AI任务时唤醒Worker。Worker先扫描，再等待事件，最长15秒恢复扫描；普通消息和AI回复不产生重复AI任务。事件与推送失败只记录安全日志，不让已保存消息返回发送失败。本地事件不提供持久重放保证。

人类文本与持久任务同一IUnitOfWork提交。Worker顺序处理，生成时不持有事务。成功时同事务条件完成任务并追加回复；源消息主键、15分钟租约、每会话running唯一索引和租约条件更新防重复提交。最多5次尝试，失败退避10～50秒，重启后领取过期租约。通知失败不会再次生成已提交任务，客户端消息同步补齐。

生成前与落库前复验角色Revision、成员、两端有效、未拉黑、源消息未撤回。读取源消息序列以内最后12条本会话文本，按预算裁剪旧历史，保留源问题；源问题过长直接failed。固定指令说明AI身份及无联网/其他会话/真实业务操作能力，人设只设置语气与方向。当前不是采购数据工具入口。

迁移`122_chat_ai_roles.sql`新增`chat_ai_user_profile/chat_ai_session_setting/chat_ai_reply_job`及消息AI字段，主键分别为userId/sessionId/sourceMessageId，无物理外键。删除会话同时清除偏好与任务。权限seed`105_chat_ai_user_permission.sql`初始只授予SYSTEM_ADMIN，其他角色按需要授权。

## 部署与验收

先按既有DbInit流程执行迁移122和权限seed105，再启动更新Host与前端。原运行Host本轮未重启，真实业务库未执行这两份脚本。`ChatAI:Enabled`默认false，部署后通过Host配置或`ChatAI__Enabled=true`启用。Ollama启动脚本为`Core/scripts/ai/Start-LocalRuntime.ps1`，本机已有8B/14B权重。之后管理员在用户列表选定具体账号，保存人设与默认模型，再用另一账号私聊。没有自动指定任何真实账号。

`GET /api/v2/ai/models/state`供用户端查询运行状态：本地available由Ollama目录核验；外部停用时available=false，启用后的available=null表示连接未验证，不代表生成质量或容量。

```powershell
dotnet run --project Core/tests/Hui.Core.Chat.AI.IntegrationTests -- --local
dotnet run --project Core/tests/Hui.Core.AI.IntegrationTests
dotnet run --project Core/tests/Hui.Core.AI.Business.IntegrationTests
```

聊天测试仅接受本机aster连接，在随机临时schema使用合成账号/消息，结束自动清理。覆盖权限、版本冲突、事务序列、旧租约回滚、重试、撤回、拉黑、停用、群聊、机器人互发、上下文预算、HTTP路由及一次真实8B回复。完整Host真实JWT/角色授权、多实例压力、任务配额/保留期、其他客户端页面和真实DeepSeek连接尚未验收。
