# Hui.Core

Hui 系列的后端核心框架。

这是一个个人技术实验与长期维护项目，用于沉淀一套可复用、可演进的 .NET 后端基础框架，并为 Hui.Admin.Web、Hui.Web、Hui.H5、Hui.UniApp、Hui.ExtJS、Hui.Wpf、Hui.Electron 等客户端提供统一后端能力。

## 技术基线

- .NET 10
- ABP Framework 10.6
- ASP.NET Core
- DDD
- EF Core
- OpenIddict
- xUnit

基础设施按实际需要逐步接入，不为“技术齐全”提前堆叠 Redis、MQ、MongoDB、搜索引擎等组件。

## 目标

Hui.Core 不是旧 `Hui.Api.Core` 的直接升级版。

旧仓库用于参考历史业务能力和实现，新仓库从零设计。核心原则：

- 遵循 ABP 的模块化与 DDD 结构，不重复封装 ABP 已有能力。
- 保持依赖方向清晰，禁止公共基础层反向依赖业务宿主。
- 优先解决真实需求，不为未来假设提前抽象。
- 默认保持单体模块化架构，确有需要时再拆服务。
- 配置与 Secret 不进入源码仓库。
- 每个阶段保持可编译、可运行、可测试。

## 当前状态

项目处于基础设施与架构设计阶段。

- [开发计划](docs/DEVELOPMENT_PLAN.md)
- [开发进度](docs/DEVELOPMENT_PROGRESS.md)
- [架构说明](docs/ARCHITECTURE.md)
- [模块规划](docs/MODULES.md)

## 旧仓库

历史实现：`2019SC47/Hui.Api.Core`

旧仓库只作为能力参考。新项目不会机械复制旧代码和旧依赖结构。
