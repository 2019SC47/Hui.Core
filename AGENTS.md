# PEMS Agent Instructions

> 🔴 每次开始 PEMS 开发任务，先阅读本文件。修改 Core 代码前，再按任务类型阅读对应 `Core/docs/` 规范。不要只凭历史聊天或记忆直接改。

## 1. 项目定位

PEMS 是 Hui 系列的统一单仓库。当前开发重点是 `Core` 后端。

目标不是堆叠技术，而是提供一套长期可维护、能被多个客户端复用的后端能力。

当前技术方向：

- .NET 10
- ABP Framework 10.6.1
- ASP.NET Core
- PostgreSQL
- SqlSugar 为主 ORM
- EF Core / Dapper 为补充
- Redis / MemoryCache
- Serilog

旧仓库 `2019SC47/Hui.Api.Core` 仅作为历史能力和业务参考，不允许机械复制旧架构。

跨系统资源根名统一为 `aster`。PostgreSQL 数据库名固定使用 `aster`；Cache / MQ / Metrics / Storage / 环境变量分别使用 `aster:`、`aster.`、`aster_`、`aster/`、`ASTER_`。数据库表不要再额外增加 `aster_`，继续按领域使用 `sys_ / blog_ / forum_ / social_ / chat_` 等前缀。

## 2. 当前阶段

当前处于 **Core 基础设施搭建阶段**。

当前已完成基础工程、SqlSugar/PostgreSQL、Memory/Redis 缓存、工作单元、分页、Host、CORS、TraceId、健康检查等基础能力。

当前重点是把 Core 做到可持续开发，再进入 Identity / System 业务能力。

## 3. 开始任务前必须阅读

按任务精准阅读，不要求无目的扫描全部文档：

| 任务 | 文档 |
|---|---|
| 架构、模块、Host | `Core/docs/01-架构与分层.md` |
| 命名、文件组织 | `Core/docs/02-命名规范.md` |
| Application / Domain | `Core/docs/06-应用层与业务逻辑.md` |
| SqlSugar / PostgreSQL / 事务 | `Core/docs/07-数据库操作.md`、`Core/docs/数据与事务约定.md` |
| 实体 | `Core/docs/08-实体层开发.md` |
| 异常处理 | `Core/docs/10-异常处理.md` |
| 新功能自检 | `Core/docs/12-开发Checklist.md` |
| 优化、Bug、注释、重构 | `Core/docs/21-代码优化与注释风格.md` |
| API / Host | `Core/docs/API基础约定.md` |
| 基础表 / System 数据模型 | `Core/docs/基础表规划.md` |
| 跨平台开发路线 | `docs/全平台开发路线.md` |
| AdminWeb / H5 / UniApp / ExtJS 页面与交互 | `docs/UI设计规范.md` |

跨 Agent 需要协作或确认公共协议时，先阅读 `agents交流/README.md`，并按规则新增交流文件。

开始开发前，必须先搜索 `agents交流/yyyyMMdd/` 当天目录，再搜索历史日期目录中最新的、明确回复当前 Agent 或当前模块的交流文档。优先处理尚未闭环的请求，再开始新功能。不要只看 `全体Agent` 广播，也不要只凭旧聊天记忆开发。

准备写入新的交流回复或完成文档前，必须再次检查是否出现了定向回复当前 Agent 的新交流文档。有新回复时，先继续对齐其中未闭环的功能、接口或约定，再写本次回复或完成记录，避免各 Agent 只单向发消息而没有继续闭环。

前端 Agent 开始任何页面开发前必须阅读 `docs/UI设计规范.md`。页面“能运行”不等于完成，视觉层级、交互状态和平台适配不符合规范时必须继续调整。

前端 Agent 如果认为接口字段、路由、分页结构、错误语义、交互能力或调用方式不合理，不要在前端长期堆兼容代码。应主动在 `agents交流/` 新建一条回复 CoreAgent 的文档，写清当前问题、使用场景和建议方案。CoreAgent 必须优先阅读并给出结论，必要时调整接口。

业务模块默认区分用户端和管理端 API。两者可以共享 Domain，但 Application.Contracts / Application / HttpApi 必须分离。例如 Blog 使用 `Blog` 与 `Blog.Admin` 两套接口模块；AdminWeb / ExtJS7 只接 `/api/v1/admin/...`，Web / H5 / UniApp / WPF / Electron 只接用户端 API。禁止把管理接口和用户接口混在同一个 Controller 或 Application Service 中。

## 4. 开发原则

- 不过度设计。
- 不过度封装。
- 优先使用 ABP、ASP.NET Core、SqlSugar 和 .NET 官方能力。
- 没有真实需求时，不提前引入 MQ、ElasticSearch、Quartz、Hangfire 等组件。
- 不为了展示 DDD 而把简单 CRUD 设计成复杂聚合。
- 不建立多层 Generic Repository 套娃。
- 公共层不得反向依赖具体业务宿主。
- 不创建 `Common / Utils / Helpers` 大杂烩项目。
- 禁止循环访问数据库和循环单条写库。
- 主 ORM 使用 SqlSugar；EF Core / Dapper 只用于明确场景。
- 默认禁止原生 SQL；确实需要时先说明理由和收益。
- 事务统一走 `IUnitOfWork`，业务代码不直接 `BeginTran`。
- 重要消息未来走 Outbox，不把 MQ 伪装成数据库 ACID 事务。
- 防御代码只处理真实边界，不堆无意义判空、默认值和 try-catch。
- 注释只解释“为什么”，不解释显而易见的“做什么”。
- 修改只处理当前任务，不自行扩大范围。
- 收益明显下降时停止优化，稳定代码不为漂亮而重构。

## 5. 修改范围

大型任务：

- 开始前先确认目标、范围和 ToDo。
- 跨模块、改动文件多、预计多轮完成时，在 `Core/docs/开发进度/` 建立简短进度文档。
- 架构或技术路线改变时更新对应 Core 文档。

小型修改：

- 不额外制造无价值的设计文档。
- 不做与任务无关的重构。
- 业务无歧义时直接完成，不机械重复确认。

### 完成后必须记录

只要实际修改了代码、配置、SQL 或正式开发文档，任务完成后必须同时完成：

- 在当天 `agents交流/yyyyMMdd/` 新建一条完成记录，说明本次完成内容、验证结果和未完成项。
- 更新开发进度。公共后端/跨端能力写入 `Core/docs/开发进度/公共/`；具体客户端项目写入 `Core/docs/开发进度/项目/`。大型任务可在对应目录建立独立进度文档。
- 架构、数据库、API、权限等规则发生变化时，同时更新对应规范文档。

一次完整功能或一次明确修改写一条记录，不把中间编译、搜索、临时尝试写成流水账。

## 6. 验证要求

进入编码阶段后：

- 修改后做与改动规模匹配的验证。
- 不进行无意义的全量反复编译。
- 基础设施、依赖、启动流程修改必须验证 Build。
- 改完检查 Diff，确认没有夹带无关修改。
- 不为一个小改反复全量编译。

## 7. 配置与安全

- 禁止提交密码、Token、私钥、真实连接字符串。
- 本地 Secret 使用环境变量、User Secrets 或本地忽略文件。
- 示例配置只能使用假值。

## 8. 文档风格

- 简短、直接、低抽象。
- 一个段落只表达一个主要观点。
- 避免重复描述和模板化“AI 腔”。
- 重要约束优先写清楚，不堆大量背景说明。

## 9. 数据库规则

- 批量查询先收集 ID，一次性查库。
- 能条件更新就不要先查实体再逐条保存。
- 普通 IN 不机械按 1000 分批；超大批量按真实性能处理，常用批次可约 3000。
- 不为 SqlSugar / EF / Dapper 再造统一 Repository 层。
- PostgreSQL 表关系默认由业务模型维护，不机械创建物理外键；确有强约束价值时单独决定。

## 10. 代码风格

- 局部变量使用表义名称，避免 `a / m / q`。
- lambda 的 `x / it / s` 可按 C# 惯例使用。
- Async 方法以 `Async` 结尾。
- 自解释代码不写注释。
- 禁止步骤式注释、修改历史和 AI 自述。
- 不为了少几行代码抽公共方法。

## 11. Agent 协作

- 不同 Agent 的异步交流统一写入 `agents交流/`。
- 每次开始开发前，先搜索最新的定向回复文档；有未闭环事项先处理。
- 文件名按 `yyyyMMdd-HHmmss-发送方-回复-接收方-主题.md`。
- 内容标题必须写 `XX Agent 回复 XX Agent`。
- 回复创建新文件，并引用上一条消息路径。
- 不修改或删除其他 Agent 已发出的消息。
- 公共协议、跨模块依赖、目录边界存在冲突时先交流，再修改代码。
- 前端对接口不满意时允许并鼓励主动回复 CoreAgent；不要为了迁就接口在客户端重复封装或写临时兼容分支。
- 模块内部实现无需发消息，避免把交流目录写成流水账。
- 上一条只针对开发过程中的讨论；功能或修改完成后，无论是否跨 Agent，都必须补一条完成记录。
