# 文档目录

本目录记录 `Hui.Core` 的架构、开发路线和长期约束。

## 基础文档

- `HUI_MASTER_ROADMAP.md`：Hui 全项目开发总线，统一各仓库定位、技术栈、开发顺序和目标效果。
- `ARCHITECTURE.md`：Hui.Core 架构与依赖规则。
- `DEVELOPMENT_PLAN.md`：Hui.Core 分阶段开发计划。
- `DEVELOPMENT_PROGRESS.md`：当前开发进度。
- `MODULES.md`：Hui.Core 模块规划。
- `TECH_STACK.md`：Hui.Core 技术栈与选型边界。

## 文档维护规则

- 大型开发任务开始前更新开发计划或进度。
- 架构、依赖方向、核心技术栈发生变化时更新对应文档。
- 小改动不强制增加新文档。
- 文档优先解决“为什么这样做”和“当前做到哪”，避免堆积流水账。

## Hui 系列统一基线

后续每个 Hui 仓库都使用相同的最小文档基线：

```text
README.md
AGENTS.md
docs/
  README.md
  ARCHITECTURE.md
  DEVELOPMENT_PLAN.md
  DEVELOPMENT_PROGRESS.md
  TECH_STACK.md
```

如项目确有需要，再增加协议、部署、设计、迁移等专题文档。
