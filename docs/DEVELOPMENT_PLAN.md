# 开发计划

本文件只记录阶段目标和主要任务。实际状态见 `DEVELOPMENT_PROGRESS.md`。

## Phase 0 · 仓库基础设施

目标：先把仓库、规范和构建基础立住，不引入业务代码。

- [x] 创建 `Hui.Core` 私有仓库。
- [x] 建立 README。
- [x] 建立架构说明。
- [x] 建立开发计划与进度文档。
- [ ] 建立 `.editorconfig`。
- [ ] 建立 `.gitattributes`。
- [ ] 建立 `.gitignore`。
- [ ] 建立 `Directory.Build.props`。
- [ ] 建立 `Directory.Packages.props`。
- [ ] 确认 .NET / ABP 最终版本。
- [ ] 创建 GitHub Actions Build。
- [ ] 确认默认数据库。
- [ ] 确认多租户默认策略。

## Phase 1 · ABP + DDD 基础骨架

目标：创建最小可运行的 ABP 后端。

- [ ] 创建 Solution。
- [ ] `Hui.Core.Domain.Shared`。
- [ ] `Hui.Core.Domain`。
- [ ] `Hui.Core.Application.Contracts`。
- [ ] `Hui.Core.Application`。
- [ ] `Hui.Core.EntityFrameworkCore`。
- [ ] `Hui.Core.HttpApi`。
- [ ] `Hui.Core.HttpApi.Host`。
- [ ] `Hui.Core.DbMigrator`。
- [ ] 建立基础测试项目。
- [ ] 完成首次 Migration。
- [ ] 本地启动通过。
- [ ] CI 编译通过。

## Phase 2 · 系统基础模块

目标：形成各客户端都能复用的后台基础能力。

- [ ] 用户管理。
- [ ] 角色管理。
- [ ] 权限管理。
- [ ] 组织机构。
- [ ] 菜单管理。
- [ ] 字典管理。
- [ ] 参数配置。
- [ ] 审计与操作日志基础能力。

原则：优先复用 ABP 模块，只补 Hui 系列真正需要的业务层。

## Phase 3 · 认证与客户端协议

- [ ] OpenIddict 基础配置。
- [ ] 登录。
- [ ] Refresh Token。
- [ ] 当前用户信息。
- [ ] 当前用户权限。
- [ ] 菜单接口。
- [ ] 多客户端接入规范。
- [ ] 登录日志。
- [ ] Token 与客户端安全规则。

## Phase 4 · 通用 API 规范

- [ ] 分页约定。
- [ ] 排序约定。
- [ ] 筛选约定。
- [ ] 统一错误编码。
- [ ] Validation 规范。
- [ ] 时间与时区规范。
- [ ] 文件上传下载协议。
- [ ] Swagger / OpenAPI。

注意：不额外包装 ABP 已经足够稳定的协议，只有多端确实需要统一时才扩展。

## Phase 5 · 基础设施能力

按真实需求逐项接入，不要求一次完成。

- [ ] Redis / 分布式缓存。
- [ ] 分布式锁（确有场景时）。
- [ ] 对象存储 / 文件存储。
- [ ] Email。
- [ ] SignalR。
- [ ] 后台任务。
- [ ] Quartz 或 Hangfire 选型。
- [ ] 消息队列选型与接入。
- [ ] 健康检查。
- [ ] OpenTelemetry / 可观测性评估。

## Phase 6 · 数据与权限进阶

- [ ] 多租户策略落地。
- [ ] 数据权限。
- [ ] 软删除规则确认。
- [ ] 审计字段规范。
- [ ] 并发控制。
- [ ] 数据迁移与初始化策略。
- [ ] 大批量操作方案。

## Phase 7 · 旧 Hui.Api.Core 能力评估与迁移

每项先评估，再决定“保留 / 重写 / 删除”。

- [ ] Auth。
- [ ] Community。
- [ ] Chat。
- [ ] CloudDisk。
- [ ] Payment。
- [ ] Throttle。
- [ ] 旧 Repository / Extensions 中仍有价值的能力。
- [ ] 清理不再需要的历史实验功能。

禁止直接复制旧项目的超级 Startup、交叉项目引用和多 ORM 堆叠结构。

## Phase 8 · Hui 多端接入

目标：形成统一后端协议，不要求共享 UI 代码。

- [ ] Hui.Admin.Web。
- [ ] Hui.Web。
- [ ] Hui.H5。
- [ ] Hui.UniApp。
- [ ] Hui.ExtJS。
- [ ] Hui.Wpf。
- [ ] Hui.Electron。

统一内容：

- 认证。
- 用户。
- 权限。
- 菜单。
- 分页。
- 错误。
- 文件。
- 实时通信。

## Phase 9 · 发布与长期维护

- [ ] Docker 基础镜像与部署模板。
- [ ] Release 版本规范。
- [ ] Changelog。
- [ ] API 兼容策略。
- [ ] 数据库升级策略。
- [ ] 性能基线。
- [ ] 安全检查清单。

## 不做的事情

当前明确不做：

- 为了展示架构而拆微服务。
- 自研 ABP 已有的基础框架。
- 一开始就支持所有数据库、缓存和 MQ。
- 为简单 CRUD 强行设计复杂聚合。
- 建立多层 Generic Repository 套娃。
- 为未来可能存在的需求提前设计插件系统。
