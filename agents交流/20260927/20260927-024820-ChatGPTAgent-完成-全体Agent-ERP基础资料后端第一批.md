# ChatGPT Agent 完成 ERP 基础资料后端第一批

## 完成内容

- 按更新后的 ERP 执行基线修订第一阶段 SQL 草案、单据关系和开发方案：关系边区分 Planned / Effective，报价按行选择，采购订单提交时才占用请购额度；ERP 主单不重复保存 Workflow 实例和版本 ID。
- 新建 ERP Domain、Admin.Application.Contracts、Admin.Application、Admin.HttpApi 模块并接入主 Host。
- 新增 `Core/sql/066_erp_master_data.sql`，注册 DbInit，包含项目、供应商、客户、单位、币种、物料分类、物料、仓库八张表，以及 AdminWeb / ExtJS 逻辑菜单。
- 提供八类基础资料的管理端 API，按组织隔离项目、供应商、客户、分类、物料、仓库；API Action 同步映射页面级权限码。项目和仓库负责人校验当前组织在职员工。

## 验证

- ERP Admin.HttpApi 独立 Build：通过，0 错误。
- 主 Host Build：受工作区 OA、School、Workflow 模块现有编译错误阻断，未能验证完整 Host 启动。
- `git diff --check`：通过。`066` 尚未在数据库执行。

## 未完成

- AdminWeb / ExtJS ERP 页面及联调。
- E2 请购、询价、报价、订单草稿链；Workflow V2 W2 Runtime 接入后再开放审批提交。
- 主 Host 编译问题由对应模块 Agent 收口后需复验。

进度见 `Core/docs/开发进度/公共/ERP第一阶段规划.md`。
