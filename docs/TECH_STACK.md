# Hui.Core 技术栈

本文件只记录 `Hui.Core` 的技术选型和边界。Hui 全项目技术栈见 `HUI_MASTER_ROADMAP.md`。

## 已确定

| 领域 | 选型 | 说明 |
| --- | --- | --- |
| Runtime | .NET 10 | 使用 LTS 基线 |
| Framework | ABP Framework 稳定版 | 优先遵循 ABP 官方模块和约定 |
| Web | ASP.NET Core | HTTP API Host |
| 架构 | 模块化单体 + DDD | 不在初期拆微服务 |
| ORM | EF Core | 默认唯一主 ORM |
| Auth | OpenIddict / ABP Auth 能力 | 不重新手搓完整认证框架 |
| Test | xUnit | 单元测试与集成测试 |
| API | OpenAPI | 为多客户端提供稳定契约 |

## 开发前待确定

### 数据库

候选：

- PostgreSQL
- SQL Server
- 其他确有价值的数据库

原则：第一阶段只确定一个默认数据库，不同时维护多套 Provider。

### 多租户

需要在正式创建 ABP Solution 前决定：

- 默认开启；或
- 默认关闭但保留能力；或
- 当前版本完全不接入。

### 缓存

Redis 不作为最小启动骨架的必选依赖。

只有出现分布式缓存、共享 Session、分布式锁等真实需求后再接入。

### 后台任务

先判断 ABP Background Jobs 是否满足基础需求，再决定是否接入 Quartz 或 Hangfire。

不同时维护多套调度框架。

### 消息队列

当前不选型。

出现明确异步解耦、事件投递或削峰需求时再确定 RabbitMQ、Kafka 或其他方案。

### 文件存储

第一版先定义文件抽象和客户端协议，再根据部署环境决定本地文件、S3 兼容对象存储或云厂商实现。

## 明确不采用

当前基础版本不采用：

- EF Core + SqlSugar + Dapper 多 ORM 同时作为主访问层。
- 公共项目反向引用 API Host。
- 超级 `Startup` / `Extensions` 聚合全部基础设施。
- 多层 Generic Repository 封装 ABP Repository。
- 为简单 CRUD 强行创建复杂 Domain Service / Specification / Aggregate。
- 在没有真实使用场景时预装 Redis、MQ、MongoDB、ElasticSearch、Quartz、Hangfire。

## 版本策略

- 总路线只锁定主要技术方向。
- 创建工程时选择当时稳定版本。
- 小版本升级不修改本文件，除非引入兼容性变化。
- 大版本升级需要记录升级原因和影响。
