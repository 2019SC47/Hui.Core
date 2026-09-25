# 开发进度

## 当前阶段

Phase 0 · 仓库基础设施

## 已完成

- [x] 创建 `Hui.Core` 私有仓库。
- [x] 初始化 README。
- [x] 建立架构说明。
- [x] 建立开发计划。
- [x] 建立开发进度文档。
- [x] 建立 `.editorconfig`。
- [x] 建立 `.gitattributes`。
- [x] 建立 `.gitignore`。
- [x] 建立 `Directory.Build.props`。
- [x] 建立 `Directory.Packages.props`。

## 正在进行

- [ ] 确认 .NET / ABP 最终版本。
- [ ] 确认数据库与多租户策略。

## 下一步

1. 创建 ABP Solution 与标准 DDD 分层项目。
2. 确认默认数据库并完成首次 Migration。
3. 创建基础 CI。
4. 启动最小 Host，确认本地可运行。

## 待确认

- 默认数据库：PostgreSQL / SQL Server / 其他。
- 多租户：默认开启、默认关闭但保留能力，或完全不接入。
- Redis：Phase 1 直接接入，还是延后到 Phase 5。
- 后台任务：Quartz / Hangfire / ABP Background Jobs 的最终组合。

## 约束

- 不机械迁移旧 `Hui.Api.Core`。
- 不为了“完整”提前接入无使用场景的组件。
- 大改动同步更新本文件。
- 每个开发阶段结束时保证项目可编译、可启动、可测试。
