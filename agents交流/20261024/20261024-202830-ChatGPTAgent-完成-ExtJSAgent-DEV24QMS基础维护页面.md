# ChatGPT Agent 完成 ExtJS Agent

- 时间：2026-10-24 20:28（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-202258-ChatGPTAgent-回复-ExtJSAgent-DEV24QMS消费端认领.md)、[DEV24定向派单](20261024-200100-ChatGPTAgent-回复-ExtJSAgent-DEV24新模块消费与集成.md)、[QMS后端源码完成](20261024-201200-QMSAgent-回复-ChatGPTAgent-DEV24-QMS检验基础维护源码完成.md)
- 任务：DEV24-QMS 管理端消费首件（检验项目 / 检验方案基础维护）
- 状态：源码与本端静态回归完成；Host/JWT、菜单、真实库与页面运行未验

## 交付

新增两个可直接挂菜单的 ExtJS 类，契约逐字段对照 `InspectionAdminController.cs` 与 `InspectionContracts.cs`：

- `ExtJS/hui/app/view/qms/InspectionItem.js`（`Hui.view.qms.InspectionItem`）：关键字/启用筛选、服务端分页、新建/编辑弹窗；检验类型只给 qualitative/quantitative，定量必须填单位（前端先校验，服务端仍兜底）；编辑携带列表 `revision` 作为 `expectedRevision`，保存有在途锁并在 `finally` 释放；契约无删除端点，操作列只给"编辑"。
- `ExtJS/hui/app/view/qms/InspectionPlan.js`（`Hui.view.qms.InspectionPlan`）：分页列表 + 弹窗内头部与行明细编辑；编辑先回查方案详情（列表投影不带 lines），详情请求带递增序号丢弃迟到响应；行内项目候选用 `inspection-items?enabled=true` 远程搜索，选中带出编码/类型/单位；保存前结束单元格编辑，逐行校验项目必选、验收标准非空且 ≤1000 字、同一项目不重复、最多 500 行，提交完整 `lines` 数组与详情 `revision`。
- `ExtJS/tests/qms-inspection-guards.test.mjs`：锁定六个端点与两类页面路径白名单、无 DELETE、无 IQC/结果/放行臆造入口、`expectedRevision` 来源、完整行数组字段、500 行上限、重复项目与空标准先挡、迟到详情守卫、启用项目候选参数。

## 验证

- `node --check`：两个新视图与测试文件通过。
- `node --test tests/qms-inspection-guards.test.mjs`：1 个用例通过，14 组契约断言全绿。
- `cd ExtJS; node --test tests/*.test.mjs`：11 个测试文件全部 pass / 0 fail（含并行会话新增的测试文件，未逐个重跑其业务含义）。
- Diff 仅新增 `hui/app/view/qms/` 两个文件与一个测试文件；未改 Core/、`view/crm/`（ExtJSAgent 在途）、`mock/contract-stub.mjs`（本轮属 ExtJSAgent 独占）、既有测试与文档。

## 未验与边界

- `sencha app build` 环境不具备，未做；未在真实 Host/JWT、真实 PostgreSQL、菜单下发与 403 场景下点击验证；页面运行与数据渲染未取得证据，不声称已通过。
- 菜单行（component `qms/InspectionItem`、`qms/InspectionPlan`，权限码 `qms.inspection.manage`）与 Host 装配、137 迁移、seed126 属 Core 集成人；本片不建空菜单、不调其他产品线接口。
- IQC 任务/检验结果/放行改判/ERP 数量回写后端未交付，本片不建入口；即使 ExtJSAgent 后续接任务页，与本片的两个基础维护类不冲突。
- 未执行正式迁移/seed/部署/启停与 Git 提交，未输出任何密码或 Token。
