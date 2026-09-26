# API 基础约定

## 版本

公开 HTTP API 使用 URL 版本号：

```text
/api/v1/...
```

当前默认版本为 `v1`。

- 版本只属于 HttpApi 暴露层，不进入 Domain。
- ApplicationService 不为了版本复制业务逻辑。
- 只有出现不兼容修改时才增加 `v2`。
- 小字段增加、兼容性增强继续留在当前版本。
- 不同时支持 Header / QueryString 等多套版本读取方式。

System 模块的 ABP Conventional Controller 当前统一配置为 `v1`，因此自动接口路径从 `/api/app/...` 调整为 `/api/v1/...`。

## 返回

成功接口直接返回 DTO / 分页 DTO，不再额外包一层统一 `Result<T>`。

分页统一返回 `PageResult<T>`，JSON 字段为：

```text
items
totalCount
pageIndex
pageSize
```

不要使用 `total` 作为分页总数字段。客户端以 `totalCount` 为准。

错误使用 HTTP 状态码和 ABP 的错误响应模型。后续如果客户端确有统一错误字段需求，再在 ABP 错误模型上扩展，不重复造一套协议。

## TraceId

每个响应返回 `X-Trace-Id`。

出现错误时，前端可将该值带给后端定位日志。

## CORS

允许来源通过 Host 的 `Cors:Origins` 配置。

当前默认来源：

- `http://localhost:5173`：Web / AdminWeb 开发。
- `http://localhost:1841`：ExtJS 开发（仅 Development 配置）。
- `aster://app`：Electron 打包态渲染进程（自定义协议加载 dist，origin 固定）。

Electron / WPF 等桌面客户端在开发态仍走各自的本地代理，不需要新增来源；打包态必须放行实际 origin。

不在代码中使用 `AllowAnyOrigin + AllowCredentials`。

## Health

当前主 Host 提供：

`GET /health/live`

只检查进程是否存活。

`GET /health/ready`

检查当前必要依赖是否可用。当前包含 PostgreSQL；当缓存 Provider 为 Redis 时，同时检查 Redis。

## 异常

未处理异常统一由 Host 中间件记录日志并返回 `application/problem+json`。

生产响应不返回堆栈信息。错误响应包含 `traceId`，用于和服务端日志关联。

## 日志

Host 使用 Serilog 结构化日志。

`TraceId` 会写入日志 Scope，后续文件日志或集中日志系统直接沿用该字段，不再重复造日志上下文。

## 反向代理

Host 启用 `X-Forwarded-For` 和 `X-Forwarded-Proto`，用于 Nginx / Docker 反向代理场景。

## 接口认证

优先保证开发简单，不建立复杂 Policy / Permission Provider。

- `[AllowAnonymous]`：无需登录。
- `[Authorize]`：登录即可。
- `[PermissionAuthorize]`：按当前请求的 HTTP Method + URL 查询 `sys_api_action`，再校验角色动态权限。
- `[RoleAuthorize(FixedRoleCodes.Purchaser)]`：校验用户是否通过系统角色拥有指定固定角色。

动态权限特性不传字符串，避免接口代码重复维护权限编码。

接口 URL 权限未配置时默认拒绝访问。

`/api/v1/admin/**` 由 Host 统一执行动态权限校验：内部平台身份通过后，按当前 HTTP Method + 路由匹配 `sys_api_action.permission_code`，再校验用户角色权限。`ADMINISTRATOR` 固定角色直接放行。

后台首次进入只加载一次 `GET /api/v1/admin/system/menus/my-permissions`。接口返回当前用户全部权限码；管理员返回 `*`。前端缓存为固定内存对象，不按菜单重复请求。重新登录或切换账号时重建缓存。

系统还没有任何 `ADMINISTRATOR` 用户时，仅临时放行用户、角色、API Action 三组初始化接口；产生第一个管理员后该初始化通道自动关闭。

Workflow 当前暂停，管理端 Workflow 路由暂不纳入本轮全局动态权限拦截。

认证入口按 IP 做分钟级限流，阈值由 `sys_config` 维护：

- `security.auth.login_per_minute`
- `security.auth.register_per_minute`
- `security.auth.refresh_per_minute`
- `security.auth.internal_per_minute`

## Grid 列布局

ExtJS 管理端列布局只做“一人一表一布局”，不做方案集、公共方案和列权限：

- `GET /api/v1/admin/system/grid-layouts?menuCode=&layoutKey=`：读取当前用户布局。`layoutKey` 可不传，用于一次读取当前菜单全部布局。
- `POST /api/v1/admin/system/grid-layouts/save`：按 `userId + menuCode + layoutKey` 保存或覆盖。
- `DELETE /api/v1/admin/system/grid-layouts?menuCode=&layoutKey=`：删除当前用户布局。

`columns` 必须是 JSON 数组，Core 只保存原文，不解析列属性。接口永远使用当前 JWT 用户，不接受代他人读写的 `userId`。

## 登录与 Token

当前认证采用 JWT Access Token + Refresh Token：

- `POST /api/v1/auth/login`：账号密码登录。
- `POST /api/v1/auth/refresh`：使用 Refresh Token 换取一组新 Token。
- `POST /api/v1/auth/logout`：撤销指定 Refresh Token，幂等；Access Token 按短有效期自然失效。
- `POST /api/v1/auth/logout-all`：撤销当前用户全部 Refresh Token；已签发 Access Token 仍按短有效期自然失效。
- `PUT /api/v1/auth/password`：校验当前密码后修改密码，并撤销当前用户全部 Refresh Token。
- `GET /api/v1/auth/me`：读取当前 JWT 会话上下文，不额外查用户表。
- 登录账号支持 `sys_user.account` 或 `sys_user.login_name`。
- Access Token 默认 30 分钟，由 `Jwt:AccessTokenMinutes` 配置。
- Refresh Token 默认 30 天，由 `Jwt:RefreshTokenDays` 配置。
- Refresh Token 每次刷新后立即失效并轮换为新 Token。
- Refresh Token 数据库只保存 SHA-256 Hash，不保存明文。
- 密码 Hash 使用 ASP.NET Core Identity `PasswordHasher<SUser>`，不自行设计密码加密格式。
- JWT 必须校验签名、Issuer、Audience 和有效期。

JWT SigningKey 不允许提交真实生产密钥。生产环境通过 Secret / 环境变量提供。

## 用户资料

`PUT /api/v1/profile` 仍采用整行覆盖语义。客户端未编辑的字段需要回填原值。

- `gender`：`null` 未设置、`1` 男、`2` 女。
- `name / nickname`：最多 100 字符。
- `avatar / bio`：最多 500 字符。
- `language`：最多 20 字符。
- `birthday`：不能晚于当天。

空白字符串保存时统一转为 `null`。

## Grid 列布局

内部管理端的 Grid 列布局按当前登录用户隔离。第一版只做“一人一表一布局”，不做多方案、公共方案和列权限。

- `GET /api/v1/admin/system/grid-layouts?menuCode=...&layoutKey=...`：读取当前用户布局；`layoutKey` 可不传，此时返回该菜单下全部布局。
- `POST /api/v1/admin/system/grid-layouts/save`：按 `userId + menuCode + layoutKey` 保存或覆盖。
- `DELETE /api/v1/admin/system/grid-layouts?menuCode=...&layoutKey=...`：删除当前用户布局，前端恢复代码默认布局。
- `columns` 必须是 JSON 数组，Core 只负责持久化，不解析列属性。
- 用户身份只从 JWT 获取，不接受客户端传入 `userId`。

## Blog 我的文章

`GET /api/v1/blog/mine?pageIndex=1&pageSize=20&status=` 查询当前用户自己的博客。

- `status` 不传：草稿和已发布文章。
- `status=0`：草稿。
- `status=1`：已发布。

公开 `GET /api/v1/blog/posts` 仍只返回已发布内容。

## Forum 多级版块

`GET /api/v1/forum/topics?boardId=<id>&includeChildren=true` 会把当前版块及所有启用子版块一起纳入分页查询。

`ForumTopicDto` / `ForumTopicDetailDto` / 收藏条目统一返回 `boardName`。客户端不需要为了显示版块名称重复查询版块树。

## Storage 业务关联

头像、博客封面、动态图片保存时由对应业务服务自动维护 `file_relation`：

- `avatar`
- `blog-cover`
- `space-post-image`

客户端只提交 Storage 返回的 `contentUrl`，不要自行调用万能 Attach 接口拼业务归属。

`storage.orphan.cleanup` 每小时执行一次，每次最多处理 200 个创建超过 24 小时且仍没有 `file_relation` 的文件。清理职责独立于上传请求。

## Chat 附件

聊天图片 / 文件默认使用私有 Storage 文件，不把私聊附件改成公开文件。

发送 `image / file` 消息时：

- 客户端先上传 `POST /api/v1/storage/files`，`isPublic=false`。
- `fileUrl` 提交 Storage 返回的 `/api/v1/storage/files/{id}/content`。
- Chat 保存消息后自动登记 `file_relation`，`biz_type=chat-message`、`biz_id=sessionId`、`biz_sub_id=messageId`。
- 返回消息时，Storage 文件地址统一改为 Chat 受权地址：`GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}/file`。
- 该下载接口先校验当前用户是会话成员，再读取私有 Storage 文件。

客户端不要直接把私有 Storage 地址作为 `<img src>` 或下载链接。Web / H5 应带 Bearer Token 拉取 Blob 后展示或下载。

## 通知

站内通知第一版：

- `GET /api/v1/notifications`：分页查询当前用户通知，可按 `isRead / type` 过滤。
- `GET /api/v1/notifications/unread-count`：未读数。
- `POST /api/v1/notifications/{id}/read`：单条已读。
- `POST /api/v1/notifications/read-all`：全部已读。
- `POST /api/v1/admin/system/notifications`：管理端发送系统通知；`userId` 为空时发给全部启用用户。

当前自动产生通知的动作：好友申请、好友申请通过、关注、Blog 评论/回复/点赞、Forum 回复/点赞、Space 评论/回复/点赞。

## 举报

- `POST /api/v1/reports`：提交举报。相同用户对相同目标已有待处理举报时直接返回原举报 Id。
- `GET /api/v1/admin/system/reports`：管理端分页查询举报。
- `PUT /api/v1/admin/system/reports/{id}/handle`：处理举报。

举报状态：`0=待处理`、`1=已处理`、`2=驳回`。

举报模块只记录治理工单，不直接反向调用 Blog / Forum / Space 隐藏内容。需要下架时继续调用对应模块自己的管理接口。

## 登录日志

`GET /api/v1/admin/system/login-logs` 分页查询登录日志，可按用户、账号、平台、成功状态和时间过滤。

当前记录公开账号登录，以及内部登录 `prepare` 的成功/失败；保存 IP、User-Agent 和失败原因摘要。OperationLog 不代替登录日志。

## CloudDisk 容量

`GET /api/v1/disk/usage` 返回：

```text
fileCount
totalBytes
quotaBytes
remainingBytes
```

默认配额由 `sys_config` 维护：

- `cloud_disk.default_quota_bytes`：普通会员，默认 5GB。
- `cloud_disk.super_member_quota_bytes`：超级会员，默认 100GB。

文件上传和物理文件登记都会在写入前校验剩余容量。

## 系统清理

`system.cleanup` 默认每天 03:00 执行一次：

- 删除已过期 Refresh Token。
- 清理超过 `system.operation_log.retention_days` 的操作日志。
- 清理超过 `system.login_log.retention_days` 的登录日志。

两个日志保留天数默认都是 180 天，由 `sys_config` 维护。

