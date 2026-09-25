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

## 登录与 Token

当前认证采用 JWT Access Token + Refresh Token：

- `POST /api/v1/auth/login`：账号密码登录。
- `POST /api/v1/auth/refresh`：使用 Refresh Token 换取一组新 Token。
- `POST /api/v1/auth/logout`：撤销指定 Refresh Token，幂等；Access Token 按短有效期自然失效。
- `GET /api/v1/auth/me`：读取当前 JWT 会话上下文，不额外查用户表。
- 登录账号支持 `sys_user.account` 或 `sys_user.login_name`。
- Access Token 默认 30 分钟，由 `Jwt:AccessTokenMinutes` 配置。
- Refresh Token 默认 30 天，由 `Jwt:RefreshTokenDays` 配置。
- Refresh Token 每次刷新后立即失效并轮换为新 Token。
- Refresh Token 数据库只保存 SHA-256 Hash，不保存明文。
- 密码 Hash 使用 ASP.NET Core Identity `PasswordHasher<SUser>`，不自行设计密码加密格式。
- JWT 必须校验签名、Issuer、Audience 和有效期。

JWT SigningKey 不允许提交真实生产密钥。生产环境通过 Secret / 环境变量提供。

## Chat 附件

聊天图片 / 文件默认使用私有 Storage 文件，不把私聊附件改成公开文件。

发送 `image / file` 消息时：

- 客户端先上传 `POST /api/v1/storage/files`，`isPublic=false`。
- `fileUrl` 提交 Storage 返回的 `/api/v1/storage/files/{id}/content`。
- Chat 保存消息后自动登记 `file_relation`，`biz_type=chat-message`、`biz_id=sessionId`、`biz_sub_id=messageId`。
- 返回消息时，Storage 文件地址统一改为 Chat 受权地址：`GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}/file`。
- 该下载接口先校验当前用户是会话成员，再读取私有 Storage 文件。

客户端不要直接把私有 Storage 地址作为 `<img src>` 或下载链接。Web / H5 应带 Bearer Token 拉取 Blob 后展示或下载。

