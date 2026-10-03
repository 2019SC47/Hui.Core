# Hui.Core

Hui 仓库的后端核心工程。

当前进入业务闭环、跨端联调和容量治理阶段。已有 23 个业务模块；实现与真实验收分别查[项目进度](docs/开发进度/项目/Core.md)。技术基线保持：

- ABP 模块化组织方式
- SqlSugar 作为主 ORM
- PostgreSQL
- Redis / Memory 双缓存实现
- EF Core、Dapper 作为补充能力
- RabbitMQ、SignalR、Quartz、对象存储按需接入

原则：不过度拆项目，不过度封装，先保证边界清楚。

目录约定：

- `framework/`：通用框架与基础设施，不放业务。
- `modules/`：业务模块，模块之间保持清晰依赖。
- `hosts/`：启动入口。允许多个 Host 组合不同模块。
- `docs/`：开发进度与必要设计说明。

Framework 保持精简。Application / Application.Contracts 属于具体业务模块，不在根 Framework 再建空壳项目。
