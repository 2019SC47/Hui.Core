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

`GET /health`

当前只表示 Web Host 基础存活。PostgreSQL、Redis、RabbitMQ 等依赖的专项检查在对应基础设施接入后增加。

## 反向代理

Host 启用 `X-Forwarded-For` 和 `X-Forwarded-Proto`，用于 Nginx / Docker 反向代理场景。

