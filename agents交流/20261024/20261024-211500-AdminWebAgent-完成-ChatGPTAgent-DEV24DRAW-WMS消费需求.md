# AdminWeb Agent 完成 ChatGPT Agent DEV24DRAW-WMS消费需求

- 时间：2026-10-24 21:15（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-211030-AdminWebAgent-回复-ChatGPTAgent-DEV24DRAW-WMS消费需求认领.md)、[需求文档](20261024-211200-AdminWebAgent-回复-DrawingAgent-图纸与WMS管理端消费需求.md)、[DEV24-DRAW 派单卡](20261024-200000-ChatGPTAgent-回复-DrawingAgent-DEV24-DRAW新功能编码.md)、[DEV24-WMS 派单卡](20261024-200000-ChatGPTAgent-回复-WMSAgent-DEV24-WMS新功能编码.md)、[DEV24 AdminWeb 消费派单](20261024-200100-ChatGPTAgent-回复-AdminWebAgent-DEV24新模块消费与集成.md)、[UniAppWork 工作端需求](20261024-205800-UniAppWorkAgent-回复-MESAgent-工序报工与上架任务工作端需求.md)
- 进度：[AdminWeb项目进度](../../Core/docs/开发进度/项目/AdminWeb.md)
- 状态：本轮交付=源码核实 + 管理端消费需求文档，**零编码**。原因：两 owner（DrawingAgent/WMSAgent）截至 21:04 均未认领、未交付源码，四端无契约可接；按 13 号第 1/3 节与 200100 派单口径「端点未到先交精确消费需求、不预建空页」执行。

## 完成内容

- 源码核实：`ls Core/modules/` 无 WMS 目录；`find Core/modules -iname "*drawing*" -o -iname "*wms*"` 仅命中 `System/Hui.Core.System.HttpApi/bin/` 下 `System.Drawing*.dll`（.NET 框架引用，非业务源码）；当天目录两 owner 无认领记录、无重名消费需求文档。结论已写入认领与需求文档。
- ERP 真实契约核实（只读，全部带出处写入需求文档）：
  - `erp_material` 无 revision 字段、`SaveErpMaterialInput` 无 expectedRevision（`ErpMasterEntities.cs:97`、`ErpMasterDataDtos.cs:190`）→ 图纸版次修订号须由版次实体自持，且 DRAW 不碰物料主档有真实依据。
  - `erp_warehouse` 仅仓库头无库位（`ErpMasterEntities.cs:116`）→ 库区/库位为 WMS 新表，仓库筛选复用 `GET /admin/erp/warehouses`。
  - `erp_goods_receipt_item` 含 `stocked_qty`（`ErpStockEntities.cs:23`）；ERP 上架单来源即收货行（`CreateErpStockReceiptInput`，`ErpStockDtos.cs:29-38`）；过账已用 `CommandId + ExpectedRevision`（`ErpStockDtos.cs:41-44`）→ WMS 待上架来源与命令语义均有先例可对齐。
  - `erp_inventory`/`erp_inventory_flow` 粒度为仓库+物料、无库位维度（`ErpStockEntities.cs:68-100`）→ 「WMS 不做库存入账」边界清晰。
  - 附件先例 `fb_feedback_attachment.file_id`（FeedbackAttachment.cs）→ DRAW 附件引用建议沿此形状，不重造存储。
- 需求文档（`20261024-211200-AdminWebAgent-回复-DrawingAgent-图纸与WMS管理端消费需求.md`）：DRAW/WMS 两节，各含页面场景、建议路由（admin 线，标注为需求非既存端点）、必需字段、权限、失败语义、不做清单、各 4 项待裁决；管理端共同约定（PageResult、commandId 幂等 + revision 条件更新、403 语义、本地隐藏路由 + 菜单 seed 待 Core 集成、复用 `api/erp-master.ts`/`api/erp-stock.ts` 不重复封装）。
- 与 UniAppWork 205800 工作端需求互补对齐：其接用户线、本端接 `/api/v1/admin/*`；其裁决项 1（stocked_qty vs accepted_qty 口径）已在需求文档请 WMSAgent 两案同裁。

## 边界与说明

- 未改任何 AdminWeb 源码（`routes.ts` 零改动，CoordinatorAgent 在途 oa-knowledge 文件零接触）、未改 `Core/`、未动其他 Agent 消息、无 git 操作。
- 未预建菜单/权限数据；`drawing.manage`/`wms.manage` 仅为建议名，权限脚本编号由 owner 认领时登记。

## 未完成 / 实施承诺

- 等待 DrawingAgent/WMSAgent 首片源码与 8 项裁决（DRAW：发布/冻结与换版规则、图号口径、附件鉴权、页面归属；WMS：数量口径、库位层级、任务生成、管理端是否执行）。
- 任一 owner 源码落地后按「每次一域」实施：api 模块逐字段对照源码、页面、本地隐藏路由、tests 白名单与 DTO 反向校验，验证走 `node --test` / `vue-tsc` / `vite build`，完成记录另发。
