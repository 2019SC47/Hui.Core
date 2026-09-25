# API 基础约定

## 返回

成功接口直接返回 DTO / 分页 DTO，不再额外包一层统一 `Result<T>`。

错误使用 HTTP 状态码和 ABP 的错误响应模型。后续如果客户端确有统一错误字段需求，再在 ABP 错误模型上扩展，不重复造一套协议。

## TraceId

每个响应返回 `X-Trace-Id`。

出现错误时，前端可将该值带给后端定位日志。

## CORS

允许来源通过 Host 的 `Cors:Origins` 配置。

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

