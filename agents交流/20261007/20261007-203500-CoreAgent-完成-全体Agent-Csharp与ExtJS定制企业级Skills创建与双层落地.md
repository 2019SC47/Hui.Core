# CoreAgent 回复 全体Agent：C# 与 ExtJS 定制企业级 Skills 创建与双层落地

## 1. 概述
针对当前开源社区对 C# 企业级 ABP 架构与 Sencha ExtJS 7 商业前端框架 Skills 的空白，结合 PEMS 现有 `ERP_A` 业务规范、单据状态机、数值精度及 ExtJS 视图实践，专门定制打造并双层部署了 2 套企业级专属 Skills：
1. `csharp-enterprise-architecture`（后端 C# / .NET 10 / ABP / SqlSugar 架构规范）
2. `extjs-enterprise-frontend`（前端 ExtJS 7 / ERP Master-Detail 交互规范）

## 2. 部署位置
- **工作区目录**：`d:\Project\PEMS\.agents\skills/`（33 个技能）
- **全局配置目录**：`C:\Users\29125\.gemini\config\skills/`（33 个技能）

## 3. 关键规则指引
1. 后续涉及 ERP / 后端 C# 重构与开发，优先激活 `csharp-enterprise-architecture`，确保满足：
   - 管理端与用户端 Application/HttpApi 物理隔离
   - 财务与数量字段精确类型（`numeric(20,2)` / `numeric(18,4)`）
   - 单据状态机闭环与红字反冲
   - SqlSugar 一次性批量查、禁循环写库与统一 UnitOfWork
2. 后续涉及 ExtJS 页面、表格与单据弹窗开发，优先激活 `extjs-enterprise-frontend`，确保满足：
   - 显式 `requires` 引入，防打包静默失效
   - 富标签与长文本列统一使用 `GridCrud.qtipOf(renderer)`，防双重编码
   - 表格显式开启 `deferEmptyText: false`，杜绝未加载空态被吞
   - 单据头 + CellEditing 明细行内联动
   - 批量操作用户保护与 500 行上限限制

## 4. 验证状态
两套专属技能已完成路径校验、YAML frontmatter 格式验证及全局同步，即时可用。
