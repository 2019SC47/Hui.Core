# AGENTS.md

本文件用于约束在 `Hui.Core` 中工作的 AI Agent / Coding Agent。

## 1. 项目定位

`Hui.Core` 是 Hui 系列的统一后端基础框架。

目标不是堆叠技术，而是提供一套长期可维护、能被多个客户端复用的后端能力。

当前技术方向：

- .NET 10
- ABP Framework
- ASP.NET Core
- DDD
- EF Core
- OpenIddict

旧仓库 `2019SC47/Hui.Api.Core` 仅作为历史能力和业务参考，不允许机械复制旧架构。

## 2. 当前阶段

当前处于 **规划阶段**。

在开发阶段正式开始前：

- 不创建 ABP 业务工程。
- 不接数据库、Redis、MQ、对象存储等基础设施。
- 不迁移旧业务模块。
- 不进行为了“先搭起来”而产生的大量占位代码。

当前工作重点是统一 Hui 系列的技术栈、项目定位、协议和开发路线。

## 3. 开始任务前必须阅读

至少阅读：

1. `README.md`
2. `docs/README.md`
3. `docs/HUI_MASTER_ROADMAP.md`
4. `docs/ARCHITECTURE.md`
5. `docs/DEVELOPMENT_PLAN.md`
6. `docs/DEVELOPMENT_PROGRESS.md`

涉及具体模块时，再阅读对应模块文档。

## 4. 开发原则

- 不过度设计。
- 不过度封装。
- 优先使用 ABP 官方已有能力，不重复造轮子。
- 没有真实需求时，不提前引入 Redis、MQ、MongoDB、ElasticSearch、Quartz、Hangfire 等组件。
- 不为了展示 DDD 而把简单 CRUD 设计成复杂聚合。
- 不建立多层 Generic Repository 套娃。
- 公共层不得反向依赖具体业务宿主。
- 技术平台之间拆仓库，单个平台内部尽量保持单仓库。
- 前端之间不强行共享 UI 代码，统一的是协议、权限和交互规则。

## 5. 修改范围

大型任务：

- 开始前先确认目标与范围。
- 需要同步更新 `docs/DEVELOPMENT_PROGRESS.md`。
- 架构或技术路线改变时更新对应文档。

小型修改：

- 不额外制造无价值的设计文档。
- 不做与任务无关的重构。

## 6. 验证要求

进入编码阶段后：

- 修改后做与改动规模匹配的验证。
- 不进行无意义的全量反复编译。
- 基础设施、依赖、启动流程修改必须验证 Build。
- 每个开发阶段结束时要求项目可编译、可启动、可测试。

## 7. 配置与安全

- 禁止提交密码、Token、私钥、真实连接字符串。
- 本地 Secret 使用环境变量、User Secrets 或本地忽略文件。
- 示例配置只能使用假值。

## 8. 文档风格

- 简短、直接、低抽象。
- 一个段落只表达一个主要观点。
- 避免重复描述和模板化“AI 腔”。
- 重要约束优先写清楚，不堆大量背景说明。

## 9. Hui 系列统一规则

后续创建 `Hui.Admin.Web`、`Hui.Web`、`Hui.H5`、`Hui.UniApp`、`Hui.ExtJS`、`Hui.Wpf`、`Hui.Electron` 时，每个仓库都必须建立自己的：

- `AGENTS.md`
- `docs/README.md`
- `docs/ARCHITECTURE.md`
- `docs/DEVELOPMENT_PLAN.md`
- `docs/DEVELOPMENT_PROGRESS.md`
- `docs/TECH_STACK.md`

各仓库的规则以自身 `AGENTS.md` 为准，总体路线以 `Hui.Core/docs/HUI_MASTER_ROADMAP.md` 为准。
