# 开发进度

## 当前阶段

Stage 0 · Hui 全项目规划与技术路线对齐

当前暂停实际功能开发，只做仓库规范、技术栈、项目定位和开发路线设计。

## 已完成

- [x] 创建 `Hui.Core` 私有仓库。
- [x] 初始化 README。
- [x] 建立 `AGENTS.md`。
- [x] 建立 `docs/` 基础文档目录。
- [x] 建立架构说明。
- [x] 建立开发计划。
- [x] 建立开发进度文档。
- [x] 建立 Hui 全项目开发总线。
- [x] 建立 Hui.Core 技术栈文档。
- [x] 建立 `.editorconfig`。
- [x] 建立 `.gitattributes`。
- [x] 建立 `.gitignore`。
- [x] 建立 `Directory.Build.props`。
- [x] 建立 `Directory.Packages.props`。

## 当前不做

- 不创建 ABP Solution。
- 不创建 Domain / Application / HttpApi 等工程。
- 不接数据库。
- 不接 Redis、MQ、对象存储、后台任务。
- 不迁移旧 `Hui.Api.Core` 业务代码。
- 不创建其余 Hui 仓库的空代码工程。

## 当前需要继续对齐

1. 确认 Hui 系列仓库最终命名。
2. 确认每个项目的技术栈是否需要调整。
3. 确认每个项目希望达到的 UI / 交互 / 工程化效果。
4. 确认 Hui.Core 默认数据库与多租户策略。
5. 确认第一批真正进入开发的项目顺序。
6. 确认统一客户端协议第一版需要包含哪些内容。

## 已规划的仓库

- `Hui.Core`
- `Hui.Admin.Web`
- `Hui.Web`
- `Hui.H5`
- `Hui.UniApp`
- `Hui.ExtJS`
- `Hui.Wpf`
- `Hui.Electron`

后续每个仓库创建后，都必须先建立 `AGENTS.md` 和基础 `docs/` 文档，再进入实际开发。

## 约束

- 总路线见 `HUI_MASTER_ROADMAP.md`。
- 不机械迁移旧 `Hui.Api.Core`。
- 不为了“完整”提前接入无使用场景的组件。
- 大改动同步更新本文件。
- 开发阶段启动后，每个阶段结束时保证项目可编译、可启动、可测试。
