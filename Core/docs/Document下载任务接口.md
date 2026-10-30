# Document 单文件下载任务接口

首片日期：2026-10-24。源码已实现。Host 装配、迁移和 API Action 登记由 Core 集成人串行处理。本片只有用户端，没有管理端，也没有权限种子。

## 范围

个人任务，`owner_user_id` 取已登录用户的 `Uid`，没有 `Uid` 时取 `sub`。`org_id` 与 `expiresAt` 为空。不设保留清理，不设并发上限，不做 ZIP。

来源只接受 `cloud-disk`，并且必须是当前用户未删除的网盘文件。目录、他人文件、已删除文件和不支持的来源都不建任务行。已有 `ready` 任务在领票或取内容时发现源不可用，任务改为 `failed`，行仍留在列表。

单文件创建成功即 `ready`，`preparedSize` 等于 `totalSize`。状态只有 `ready`、`failed`、`cancelled`。

## 路径

前缀 `/api/v1/downloads`。分页参数是 `pageIndex` / `pageSize`。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `tasks` | status?、pageIndex、pageSize | PageResult，字段含 id、name、mode、status、itemCount、totalSize、preparedSize、errorCode、errorMessage、retryable、expiresAt、createdAt |
| GET `tasks/{id}` | 任务 ID | 任务字段 + items[] + 最近 20 条事件；不是本人返回 404 |
| POST `tasks` | sourceType、sourceId、displayName? | `{ task, replayed }`。同一人同一来源已有 ready 任务时 replayed=true |
| POST `tasks/{id}/cancel` | 无 | ready 或 failed 变为 cancelled。已经取消则 replayed=true |
| POST `tasks/{id}/retry` | 无 | 仅 failed 且 retryable。源仍可用则回到 ready 并刷新快照；源不可用则保持 failed 且 retryable=false |
| POST `tasks/{id}/ticket` | 无 | `{ ticket, expiresAt }`。票据 5 分钟，库中只存哈希。新票据作废该任务此前未作废票据 |
| GET `tasks/{id}/content?ticket=` | 票据 | 复用网盘读取，开启 Range。创建、领票、取内容都重新鉴权 |

## 错误

业务错误 HTTP 403，体为 `{ success:false, msg, code:1300001, data:{ errorCode, retryable } }`。`ticket_expired` 不把任务打成失败，客户端重领票据后再取内容。

错误码：`source_forbidden`、`source_not_file`、`source_unsupported`、`source_unavailable`、`retry_not_allowed`、`cancel_not_allowed`、`ticket_expired`、`ticket_invalid`、`task_not_found`、`status_invalid`、`name_invalid`。
