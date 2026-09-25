# Hui.Core 技术栈规划

本文件只做规划，不代表当前已经接入对应组件。正式开发前，以本文件和 `DEVELOPMENT_PLAN.md` 为准逐项确认。

## 1. 定位

`Hui.Core` 是 Hui 系列的统一后端基础框架。

目标不是把所有基础设施都塞进一个项目，而是提供一套可长期维护、可独立部署、可以为 Admin Web、ExtJS、H5、UniApp、WPF、Electron 等客户端统一提供能力的后端平台。

核心原则：

- ABP 负责模块化、DDD 基础设施、权限、审计、事件等框架能力。
- PostgreSQL 作为默认主数据库。
- SqlSugar 作为主要 ORM。
- EF Core 作为 ABP 原生模块和特定场景的辅助 ORM。
- Dapper 只用于明确适合手写 SQL 的高性能查询、报表和批处理场景。
- RabbitMQ 作为默认消息中间件。
- 不为“技术齐全”提前引入无真实使用场景的组件。

## 2. 核心技术基线

### 2.1 Runtime / Framework

- .NET 10 LTS
- ASP.NET Core
- ABP Framework 稳定版
- C# 当前稳定语言版本

ABP 主要承担：

- 模块化
- DDD 基础模型
- Application Service
- Unit of Work
- Permission Management
- Identity / Authorization 基础能力
- OpenIddict 集成
- 审计
- 本地事件 / 分布式事件抽象
- Background Jobs 基础能力
- 配置与模块生命周期

原则：优先使用 ABP 已有能力，不再建立一套平行的基础框架。

## 3. 数据存储

### 3.1 PostgreSQL

PostgreSQL 作为默认主数据库。

原因：

- 开源、跨平台。
- JSON、全文检索、窗口函数等能力完整。
- 适合作为个人长期技术仓库默认数据库。
- Docker 和 CI 环境部署简单。

第一阶段只保证 PostgreSQL。

Oracle、SQL Server、MySQL 等不作为初始目标。后续有真实需求再评估，不为了“多数据库支持”提前抽象。

### 3.2 ORM 分工

#### SqlSugar：主要 ORM

主要承担 Hui 自有业务模块的数据访问。

适合：

- CRUD。
- 多表联查。
- 动态条件查询。
- 分页。
- 批量操作。
- 复杂业务查询。
- 需要较高开发效率的后台业务。

约束：

- 不额外再包装多层 Generic Repository。
- Repository 只在 DDD 聚合边界或确有复用价值时建立。
- Application Service 不应散落大量数据库细节。
- 大批量 IN、批量写入等场景保留明确的批次策略，不能只依赖 ORM 自动处理。

#### EF Core：辅助 ORM

主要用于：

- ABP 官方模块天然依赖 EF Core 的部分。
- Identity / OpenIddict / Permission 等 ABP 基础模块。
- Migration / Schema 管理。
- 少量更适合 EF Core 的领域模型。

原则：

- 不要求 Hui 自有业务同时维护 SqlSugar + EF 两套映射。
- 同一个业务聚合默认只选一种主要数据访问方式。
- 明确 DbContext 和 SqlSugarClient 的事务边界，禁止隐式混用事务。

#### Dapper：补充工具

只用于：

- 复杂报表。
- 手写 SQL 明显更清晰的查询。
- 极端性能敏感的读取。
- 批处理或数据库特性操作。

Dapper 不形成独立业务架构，不建立第二套 Repository 体系。

## 4. 事务策略

这是多 ORM 架构必须提前明确的重点。

规划原则：

- 单个业务用例优先只使用一种 ORM 完成写事务。
- ABP Unit Of Work 作为应用层事务边界概念。
- SqlSugar 写事务需要建立与 ABP UoW 的明确适配方式。
- EF Core 与 SqlSugar 同事务只有确有必要时才支持，并要求显式共享连接 / 事务。
- 禁止业务代码默认认为 SqlSugar、EF Core、Dapper 会自动处于同一事务。

正式开发前需要专门验证 PostgreSQL + ABP UoW + SqlSugar 的事务集成方案。

## 5. 消息与事件

### 5.1 RabbitMQ

RabbitMQ 作为默认消息中间件。

主要场景：

- 业务事件异步化。
- 模块间解耦。
- 邮件 / 通知等异步任务。
- 文件处理。
- 长耗时任务。
- 将来拆服务时的分布式事件。

优先评估 ABP Distributed Event Bus + RabbitMQ Provider，不先自研一套 EventBus。

### 5.2 事件分层

明确区分：

- Domain Event：领域内部状态变化。
- Local Event：进程内模块解耦。
- Distributed Event：跨进程 / RabbitMQ 消息。

不是所有事件都发 RabbitMQ。

### 5.3 消息可靠性

需要规划：

- 幂等消费。
- 重试。
- Dead Letter Queue。
- Outbox / Inbox。
- 消息版本。
- CorrelationId / TraceId。
- 消费失败日志。

第一版优先使用 ABP 提供的 Outbox / Inbox 与 Distributed Event Bus 能力，只有实际不足时再补充。

## 6. 缓存

### Redis

Redis 规划为标准可选基础设施，但不要求最小 Host 启动必须依赖 Redis。

用途：

- 分布式缓存。
- 高频字典 / 配置缓存。
- Token / Session 辅助数据（具体视认证方案）。
- 分布式锁（确有需要时）。
- 轻量实时状态。

原则：

- 数据库是真实数据源。
- 不把 Redis 当普通数据库使用。
- Cache Aside 优先。
- 缓存必须明确 TTL 和失效策略。
- 不默认缓存所有查询。

## 7. 认证与授权

基础方案：

- ABP Identity
- OpenIddict
- JWT / OAuth2 / OIDC
- Permission Management

需要覆盖：

- Web 管理后台。
- ExtJS。
- H5 / UniApp。
- WPF / Electron。

规划统一：

- 登录。
- Refresh Token。
- 用户信息。
- 权限列表。
- 菜单。
- Client 类型。
- Token 撤销。
- 登录日志。
- 多端登录策略。

不自研完整 OAuth Server。

## 8. API 与通信

### HTTP API

- ASP.NET Core Web API。
- ABP Conventional Controllers 可用时优先使用。
- OpenAPI / Swagger。
- REST 为主。

统一：

- 分页。
- 排序。
- 动态筛选。
- 错误码。
- Validation。
- 时间 / 时区。
- 文件上传下载。
- 幂等键（需要的接口）。
- CorrelationId。

### 实时通信

SignalR 作为默认实时通信方案。

场景：

- 在线通知。
- Chat。
- 任务进度。
- 服务端主动推送。

不把普通业务查询改成 WebSocket。

## 9. 后台任务与调度

分两类：

### Background Job

短期规划优先使用 ABP Background Jobs。

适合：

- 邮件。
- 通知。
- 异步处理。
- 非精确时间执行。

### Scheduler

需要 Cron、任务管理、暂停恢复、执行记录时，再引入 Quartz.NET。

暂不同时引入 Quartz + Hangfire。

默认规划：

- ABP Background Jobs：基础异步任务。
- Quartz.NET：复杂调度。

Hangfire 保留为备选，不默认接入。

## 10. 文件与对象存储

抽象使用 ABP Blob Storing 能力优先。

后端实现初步考虑：

- Local：开发环境。
- MinIO：默认自建对象存储候选。
- S3 Compatible：云环境扩展。

业务代码不直接依赖 MinIO SDK。

统一能力：

- 上传。
- 下载。
- 临时 URL。
- 文件元数据。
- 文件权限。
- 大文件 / 分片方案后续独立设计。

## 11. 日志与可观测性

### 日志

- Microsoft.Extensions.Logging 抽象。
- Serilog 作为默认实现候选。
- Structured Logging。

日志至少包含：

- TraceId / CorrelationId。
- UserId。
- Request Path。
- Module / Service。
- Exception。

禁止日志中记录密码、完整 Token、私钥等敏感数据。

### 可观测性

规划支持 OpenTelemetry：

- Logs。
- Metrics。
- Traces。

第一阶段只建立接口和最小规范，是否接 Prometheus / Grafana / Jaeger / OTLP Collector 在部署阶段决定。

## 12. 验证与对象映射

### Validation

优先使用 ABP / FluentValidation 集成方案。

原则：

- DTO 输入规则放 Validation。
- 领域业务规则留在 Domain。
- 不把数据库存在性验证全部塞到 Validator。

### Object Mapping

优先遵循 ABP 当前推荐方案。

不大量制造无价值映射配置。简单 DTO 可显式映射时保持简单。

## 13. 限流与安全

规划：

- ASP.NET Core Rate Limiting。
- CORS 白名单。
- HTTPS。
- 安全 Header。
- 文件类型 / 大小限制。
- 登录防爆破。
- 敏感配置通过 Secret 管理。
- API 审计。

不提前引入独立 API Gateway。

如果未来真正拆微服务，再评估 YARP / Ocelot / Kubernetes Gateway。

## 14. 健康检查

统一 Health Checks：

- PostgreSQL。
- RabbitMQ。
- Redis。
- 对象存储。

区分：

- Liveness。
- Readiness。

非核心可选基础设施故障不应无条件导致整个服务不可启动。

## 15. 测试策略

- xUnit。
- Domain Unit Tests。
- Application Tests。
- Integration Tests。
- PostgreSQL Integration Test。

需要真实基础设施的集成测试后续考虑 Testcontainers：

- PostgreSQL。
- RabbitMQ。
- Redis。

不追求机械覆盖率指标，重点保护核心规则、权限、事务、消息可靠性和复杂查询。

## 16. 部署与开发环境

规划：

- Dockerfile。
- docker-compose / compose.yaml。
- PostgreSQL。
- RabbitMQ。
- Redis（按阶段）。
- MinIO（按阶段）。

本地最小开发环境应尽量简单。

开发者不应为了启动一个普通 API，被迫启动所有可选基础设施。

## 17. 推荐的基础设施优先级

### P0 · 核心

- .NET 10
- ABP
- PostgreSQL
- SqlSugar
- EF Core
- OpenIddict
- Swagger / OpenAPI
- Logging
- Tests

### P1 · 第一批基础设施

- RabbitMQ
- ABP Distributed Event Bus
- Outbox / Inbox
- Redis
- SignalR
- Blob Storing / MinIO
- Health Checks

### P2 · 业务需要后加入

- Quartz.NET
- Dapper
- OpenTelemetry
- Rate Limiting 深度配置
- Testcontainers

### 暂不默认接入

- MongoDB
- Elasticsearch / OpenSearch
- Kafka
- Hangfire
- API Gateway
- 微服务拆分
- 多数据库自动适配层

## 18. 需要在正式开发前完成的 PoC

由于 Hui.Core 同时采用 ABP + SqlSugar + EF Core，正式开发前先做小型验证，不直接全面铺开。

必须验证：

1. ABP Module 中 SqlSugar 的 DI 生命周期。
2. ABP Unit Of Work 与 SqlSugar Transaction 的集成方式。
3. PostgreSQL 下 SqlSugar CRUD / Join / Paging / Bulk 基础能力。
4. EF Core 和 SqlSugar 共存时连接、事务和 Migration 的边界。
5. ABP Identity / OpenIddict 使用 EF Core，Hui 业务使用 SqlSugar 时是否保持清晰。
6. ABP Distributed Event Bus + RabbitMQ。
7. Outbox / Inbox 与主要 ORM 的集成方式，特别是 SqlSugar 业务事件可靠发布。

这些 PoC 通过后，再固定正式项目骨架。
