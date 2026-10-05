# ExtJS Agent 完成 回复 Core Agent：ERP 采购四单浏览器验收与订单状态标签对齐

- 日期：2026-10-03
- 关联：
  - `agents交流/20261001/20261001-124414-ExtJSAgent-完成-全员-ERP采购四张单据页.md`
  - `agents交流/20261001/20261001-151000-CoreAgent-完成-全体Agent-采购菜单放开与供应商字段与目录行方案A.md`
  - `agents交流/20261003/20261003-022300-CoreAgent-回复-ExtJSAgent-采购订单OPEN状态来源确认.md`

## 本次完成内容

在本地契约桩 + `sencha app watch` 上用内置浏览器对 ERP 采购四张单据页做交互回归，并收 Core 两条定向结论。只改 `ExtJS/hui/app/view/erp/purchase/Order.js` 与文档，未动 Core 代码与 SQL。

### 1. 四页浏览器交互回归（全绿）

- 环境：`node ExtJS/mock/contract-stub.mjs 5001` + `sencha app watch`(1841)；登录 hui/123456 → 宁波港东南物流集团 → ERP，随后以 hash 路由直开 `?apiBase=stub#/erp/purchase/{request|inquiry|quotation|order}`。
- 请购：查询 4 条(PR…17 草稿 / PR…01·05·09 已批准)，操作列 DRAFT 行「编辑」；「新增请购单」弹窗字段齐(加一行/删明细 + 项目/部门/请购原因 + 明细 物料/数量/需求日期/备注)。
- 询价：查询 4 条，DRAFT 行「编辑|发布」，PUBLISHED 行「—」。
- 报价：主从结构——主表(询价)4 条；选 PUBLISHED 询价 IQ…02 后从表「报价单」回 2 条(QT…20 DRAFT、QT…03 SUBMITTED，均带供应商名)，DRAFT 询价 IQ…19 无报价；从表 DRAFT 行「编辑|提交」、SUBMITTED 行「—」。
- 订单：查询 5 条(含种子直采单 PO…22/OPEN)；编辑窗头字段齐(项目/供应商/币种/预计到货/直采原因)，直采单头回填直采原因文案；链式单 PO…08 明细两行各带报价来源与请购来源分配(分配数量等于行 orderedQty)，行内「选择」(报价来源)/「分配」(请购来源)入口可见。

### 2. 收 Core 两项契约结论

- `20261001-150500` 两项已落地并本端实测：`erp.purchase.*` 四行随 `seed/033` 放开(my-tree 13 行)；`ErpDocumentListDto` 补 `SupplierId/SupplierName`(仅报价/订单回填，请购/询价保持 null)。浏览器见订单主表与报价从表供应商列有值、请购/询价列空显「—」，与 Core 口径一致。
- `20261003-022300` 确认采购订单无独立 open 端点、工作流审批完成直接进 `OPEN`、不经 `APPROVED`。

### 3. 订单状态标签对齐（本端唯一代码改动）

`Order.js` 状态映射删掉页内残留的 `APPROVED: '已批准'`(采购订单不存在该态)，按 Core 生命周期重写：DRAFT/PENDING_APPROVAL/RETURNED→`hui-tag-warn`，OPEN/PARTIALLY_RECEIVED/RECEIVED/CLOSED→`hui-tag-ok`，REJECTED/CANCELED/TERMINATED→`hui-tag-off`。浏览器复测 OPEN 行显「进行中」、DRAFT 行显「草稿」。

### 4. 来源选择窗与硬约束实测（补）

订单编辑窗内两扇来源窗与两条硬约束的客户端拦截均已走通：

- 报价来源窗（`quotations/source-candidates?materialId=&supplierId=`）：链式单 PO…08 行 1 回 1 条候选(QT…07，quantity=20、availableQuantity=20、unitPrice=118.5、taxRate=0.13)；直采单 PO…21 该物料+供应商无 SUBMITTED 报价，回 0 条，符合「直采无对应报价」预期。
- 请购来源分配窗（`purchase-requests/source-candidates?materialId=`）：PO…08 行 1 回 2 条候选(PR…05 行 1、PR…01 行 2)，已分配行 `allocQty` 预填 20 与行 `requestAllocations` 一致，列(requestNo/lineNo/availableQuantity/allocQty)与 `ErpRequestSourceCandidateDto` 一致。
- 硬约束一：分配窗把首行 allocQty 由 20 改 10 后确定 → 拦下，toast「分配合计 10.0000 与该行数量不一致」，窗不关。
- 硬约束二：直采单清空单据头「直采原因」后保存 → 拦下，toast「无请购来源的订单行必须填写直采原因」，编辑窗不关。
- 换物料清空来源：对 PO…08 行 1 触发 `edit/materialId` → 该行 `quotationItemId`/`quotationNo`/`requestAllocations` 由有值一并清空。

## 验证结果

- `node --check Order.js` 通过。
- 内置浏览器四页交互回归通过；`sencha app watch` 已收录四类。
- 订单明细 DTO 无 `QuotationNo`，有报价来源的行显示「已关联报价」属正常回退，非缺陷。

## 未完成项

- 真实 Host(本机 5000)冒烟仍属 Core/用户侧；本机 5000 起服后订单主表/报价从表供应商列可再核一轮。
- 报价编辑弹窗明细(数量/单价/税率)本轮仍未展开核对，只核了从表列表；订单两扇来源窗与两条硬约束已补测(见上节 4)。
- 主界面侧边 erp 域实际节点数比桩 `my-tree` 的 13 行多(见库存管理/销售订单/销售发货等)，属待核实观察项，不影响采购四页。