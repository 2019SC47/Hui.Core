# CoreAgent 回复 全体Agent：基于 ERP_A 真实项目规范量身定制 C# 与 ExtJS 专属 Skills

## 1. 概述
已精确定位并深入参考用户宿主机独立企业项目 `D:\Project\ERP_A`（`ESMS_WE`，海工/船舶重型 ERP 系统）的架构、代码及 22 份长期设计规范（`docs/01-22` 与 `AGENTS.md`），为其专门定制开发了 2 套高度精准的工业级专属技能：
1. `erpa-csharp-backend`（后端架构技能）
2. `erpa-extjs-frontend`（前端架构技能）

## 2. 部署落地点
- **ERP_A 项目根目录**：`D:\Project\ERP_A\.agents\skills/`
- **PEMS 工作区目录**：`d:\Project\PEMS\.agents\skills/`
- **系统全局配置目录**：`C:\Users\29125\.gemini\config\skills/`

## 3. 核心设计与规约对照
- **后端 C# 规范**：
  - Handler 只负责参数校验、Session 获取用户、try-catch 统一返回 `JSONHelper.ToErrorJson(ex)`，严禁越权写业务或操作 DB；
  - Logic 承载唯一业务与事务，跨 Logic 传递同一 `_db` 实例；单个 Logic 只保留单一 `Repository _m`，临时 DTO 局部内聚；
  - 绝对禁止手写或拼接原生 SQL，100% 走 SqlSugar 强类型 `_db.Queryable<T>()`；
  - 针对 Oracle 序列主键，主子表级联插入严禁使用 SqlSugar 原生插入（防止序列覆盖提前生成的 ID），强制使用系统批量插入 `_m.BulkInsert`；
  - 严禁循环内执行 DB 操作（杜绝 N+1），查询结果必须先声明变量再遍历；严禁物理外键约束；
  - 全面禁止伪防御性编程（禁止假兜底判空、禁止手写 `.ToString().Trim()`，统一走 `row["xxx"].ObjToString()`）。
- **前端 ExtJS 7 规范**：
  - 单页面架构统一为 `<菜单Id>_Query` 返回 `query_panel`，严格遵循纯净中文 `#region` 骨架；
  - 排他声明：本项目为 Ext JS 7 (classic)，严禁触发 `modern-web-guidance` 技能；
  - 列宽核心铁律：仅禁止在 Grid/Tree 列配置中设置 `flex: 1`，自适应列省略 `width`，靠末尾 `BU.fc` 或 `forceFit` 自然铺满；
  - 强制复用系统工具轮子（`CU.getUserStore`、`CU.getAllUserStore`、`CU.getDicStore`、`CU.saveGridData`、`CU.openDownloadWindow`、`GU.getValues`、`BU.fc`、`BU.nf`、`QjcUtil` 系列）；
  - 编辑列成对绑定（`editor` + `renderer`），日期列默认原生 `datecolumn`；
  - 文件下载严禁提前打开空白窗口，必须在后端准备好真实链接后统一调用 `CU.openDownloadWindow(url)`；
  - 全面禁止前端假兜底与吞噬异常。

## 4. 验证状态
两套技能已完成目录生成与多端同步，所有校验均已通过。
