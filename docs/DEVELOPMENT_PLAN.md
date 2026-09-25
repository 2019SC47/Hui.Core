# 开发计划

本文件记录 `Hui.Core` 自身的开发阶段。

Hui 全项目的技术栈、开发顺序和目标效果见 `HUI_MASTER_ROADMAP.md`。

当前只执行 Stage 0，不进入实际功能开发。

## Stage 0 · 规划与仓库基础

目标：先把 Hui 系列的方向、边界和文档基线对齐。

- [x] 创建 `Hui.Core` 私有仓库。
- [x] 建立 README。
- [x] 建立 `AGENTS.md`。
- [x] 建立 `docs/` 基础文档目录。
- [x] 建立架构说明。
- [x] 建立开发计划与进度文档。
- [x] 建立 Hui 全项目开发总线。
- [x] 建立 Hui.Core 技术栈文档。
- [x] 建立 `.editorconfig`。
- [x] 建立 `.gitattributes`。
- [x] 建立 `.gitignore`。
- [x] 建立 `Directory.Build.props`。
- [x] 建立 `Directory.Packages.props`。
- [ ] 确认默认数据库。
- [ ] 确认多租户策略。
- [ ] 确认第一版客户端统一协议范围。
- [ ] 确认正式开发启动时间。

Stage 0 未结束前，不创建 ABP 业务工程。

## Stage 1 · ABP + DDD 最小骨架

目标：创建最小可运行、可测试的模块化单体后端。

计划结构：

- `Hui.Core.Domain.Shared`
- `Hui.Core.Domain`
- `Hui.Core.Application.Contracts`
- `Hui.Core.Application`
- `Hui.Core.EntityFrameworkCore`
- `Hui.Core.HttpApi`
- `Hui.Core.HttpApi.Host`
- `Hui.Core.DbMigrator`
- Tests

主要任务：

- [ ] 创建 Solution。
- [ ] 建立标准依赖方向。
- [ ] 完成数据库 Provider 与 DbContext。
- [ ] 完成首次 Migration。
- [ ] 建立基础测试。
- [ ] 建立 GitHub Actions Build。
- [ ] 最小 Host 本地启动通过。

## Stage 2 · 系统基础模块

目标：形成所有 Hui 客户端都能复用的后台基础能力。

- [ ] 用户。
- [ ] 角色。
- [ ] 权限。
- [ ] 组织机构。
- [ ] 菜单。
- [ ] 字典。
- [ ] 参数配置。
- [ ] 审计 / 操作日志基础能力。

原则：优先使用 ABP 现有模块，只补 Hui 真正需要的业务层。

## Stage 3 · 认证与客户端协议

- [ ] OpenIddict 基础配置。
- [ ] 登录。
- [ ] Refresh Token。
- [ ] 当前用户。
- [ ] 当前用户权限。
- [ ] 菜单 / 导航接口。
- [ ] 多客户端认证规则。
- [ ] 登录日志。
- [ ] 第一版 Hui Client Protocol。

## Stage 4 · 通用 API 能力

- [ ] 分页。
- [ ] 排序。
- [ ] 筛选。
- [ ] Validation。
- [ ] 错误编码。
- [ ] 时间与时区。
- [ ] 文件上传下载协议。
- [ ] OpenAPI。

不额外包装 ABP 已经足够稳定的协议。

## Stage 5 · 基础设施扩展

按真实需求逐项接入：

- [ ] Redis / 分布式缓存。
- [ ] 文件 / 对象存储。
- [ ] Email。
- [ ] SignalR。
- [ ] 后台任务。
- [ ] Quartz 或 Hangfire 评估。
- [ ] MQ 评估与接入。
- [ ] 健康检查。
- [ ] OpenTelemetry / 可观测性。

不是所有能力都必须实现。

## Stage 6 · 数据与权限进阶

- [ ] 多租户落地。
- [ ] 数据权限。
- [ ] 软删除规则。
- [ ] 审计字段。
- [ ] 并发控制。
- [ ] 数据初始化 / 迁移策略。
- [ ] 大批量操作方案。

## Stage 7 · 旧 Hui.Api.Core 能力迁移

逐项评估“保留 / 重写 / 删除”：

- [ ] Auth。
- [ ] Community。
- [ ] Chat。
- [ ] CloudDisk。
- [ ] Payment。
- [ ] Throttle。
- [ ] Repository / Extensions 中仍有价值的能力。

禁止直接复制旧项目的超级 Startup、交叉项目引用和多 ORM 堆叠结构。

## Stage 8 · 多端联调

与以下客户端分别完成协议验证：

- [ ] `Hui.Admin.Web`
- [ ] `Hui.ExtJS`
- [ ] `Hui.H5`
- [ ] `Hui.UniApp`
- [ ] `Hui.Web`
- [ ] `Hui.Wpf`
- [ ] `Hui.Electron`

## Stage 9 · 发布与长期维护

- [ ] Docker / 部署模板。
- [ ] Release 规范。
- [ ] Changelog。
- [ ] API 兼容策略。
- [ ] 数据库升级策略。
- [ ] 性能基线。
- [ ] 安全检查清单。

## 不做的事情

- 为了展示架构拆微服务。
- 自研 ABP 已有的基础框架。
- 一开始支持所有数据库、缓存和 MQ。
- 多层 Generic Repository 套娃。
- 为简单 CRUD 强行设计复杂聚合。
- 为未来可能存在的需求提前设计插件系统。
