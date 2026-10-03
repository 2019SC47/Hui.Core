# 现有 DDL 与接口基线索引

更新：2026-10-03。原 10-02 静态字段/路由快照已被增量脚本和新模块超越。本页改为源码导航，避免把 CREATE 声明误认为当前数据库结构，或把目标方案误认为现有接口。

## 1. 现行实现从哪里查

| 内容 | 当前入口 | 核对方法 |
|---|---|---|
| 模块与实体 | [Core/modules](../../../Core/modules) | 枚举真实模块，检查实体映射和所属层；目录存在只说明已有源码 |
| Controller / DTO / 用例 | [Core/modules](../../../Core/modules) | 依次核对 Route、HTTP 方法、输入输出、授权和实际服务实现 |
| 迁移与种子 | [Core/sql](../../../Core/sql)、[seed](../../../Core/sql/seed) | 顺序核对 CREATE/ALTER/数据升级；不修改已执行脚本 |
| DbInit 注册 | [Program.cs](../../../Core/tools/Hui.Core.DbInit/Program.cs) | 检查脚本注册、执行顺序和形状预检；注册不等于在目标库已执行 |
| API 权限同步 | [ApiActionSyncService.cs](../../../Core/modules/System/Hui.Core.System.HttpApi/Authorization/ApiActionSyncService.cs) | 同时核对运行时规则、菜单按钮编码与目标库同步结果 |
| 实际数据库 | [初始化说明](../../../Core/docs/本地数据库初始化.md) | 经明确环境核对 schema、索引和迁移记录；SQL 文件不能替代这一项 |
| 协议与进度 | [API约定](../../../Core/docs/API基础约定.md)、[项目进度](../../../Core/docs/开发进度/项目) | 区分实现、历史验证和本轮验收 |

## 2. 每批契约台账

每个用例登记：所属域、代码版本、迁移版本、方法/路由、DTO、状态值、权限与对象范围、已消费客户端、目标差异、兼容/切换/回退和验证证据。台账随交付批次维护，避免再复制全仓字段清单。

目标模型查各[详细方案](README.md)；后续项目顺序查[路线](../../全线联动开发方案.md)。源码实现与设计不符时登记差额，不能静默修改对外契约，也不能仅改文档宣告运行能力已完成。

