# ERP 详细方案

> 目标重建方案，接口/api/v2/admin/erp为管理业务；移动/现场用例另走/api/v2/erp或mes。旧066/068、PR/PO审批代码和专项方案只作功能覆盖对照。

## 1. 核心决策

ERP拥有项目、供客商、物料、采购库存、经营预算和制造计划；System拥有组织/员工，Workflow拥有审批事实，MES拥有现场执行，Drawing当前归ERP。状态、单据关系、额度、库存、付款是不同事实，不用一个status列替代所有过程。

金额numeric(20,2)，单价numeric(20,4)，数量numeric(18,4)，税率numeric(7,4)约定小数0..1。金额按币种精度和确定性尾差计算，汇率冻结在业务生效点。业务单据公共组H：`O,A,R,document_no varchar(50),document_date date,status varchar(32)=draft,workflow_instance_id uuid?,project_id uuid?,submitted_at/approved_at/posted_at/closed_at timestamptz?`；U(org_id,document_no)，I(org_id,status,document_date DESC)。每个正式表展开H，不建万能单据主表。

## 2. 主数据目标结构

| 表 | 字段 | 约束与索引 |
|---|---|---|
| erp_project | O,A,R,code varchar(50),name varchar(200),manager_user_id uuid?,start_date/end_date date?,status varchar(20)=active | U(org_id,code) |
| erp_supplier/customer | 各独立表：O,A,R,code varchar(50),name varchar(200),tax_no varchar(100)?,contact_name varchar(100)?,phone varchar(50)?,address varchar(500)?,enabled bool=true,payment_terms varchar(500)? | 各U(org_id,code)；禁用不破坏历史快照；对公账户独立敏感资料表后续接入 |
| erp_uom | A,R,code varchar(30),name varchar(100),precision_digits smallint=4,enabled bool=true | U(code)；precision 0..4，与当前数量存储scale一致；更高精度须全链评审 |
| erp_currency | code varchar(3) PK代替id,name varchar(100),decimal_digits smallint=2,enabled bool=true | U(code)；既有UUID货币到code做重建映射，目标DTO统一currencyCode |
| erp_material_category | O,A,R,parent_id uuid?,code varchar(50),name varchar(100),sort int=0,enabled bool=true | U(org_id,code)；父树同组织无环 |
| erp_material | O,A,R,code varchar(50),name varchar(200),specification varchar(300)?,category_id uuid?,base_uom_id uuid,stock_managed bool=true,safety_stock numeric(18,4)=0,enabled bool=true | U(org_id,code)；safety>=0；基础单位在有流水后不可直接修改 |
| erp_material_uom | material_id uuid,uom_id uuid,to_base_factor numeric(20,8),rounding_digits smallint | U(material_id,uom_id)；factor>0；单据保存换算快照 |
| erp_warehouse | O,A,R,code varchar(50),name varchar(150),manager_user_id uuid?,address varchar(500)?,enabled bool=true | U(org_id,code)；跨组织调拨后续独立交易，不普通transfer |

供应商与客户允许同一主体但先独立维护角色，统一Party模型在确有共享主数据需求时评审，不先增加三层主数据抽象。

## 3. 采购、额度与关系目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| erp_purchase_request | H,applicant_user_id uuid,department_id uuid,reason varchar(1000) | I(applicant_user_id,status,created_at)；审批批准后需求数量冻结 |
| erp_purchase_request_item | request_id uuid,line_no int,material_id uuid,material_snapshot jsonb,uom_id uuid,to_base_factor numeric(20,8),requested_qty/approved_qty numeric(18,4),reserved_qty/committed_qty/fulfilled_qty numeric(18,4)=0,required_date date,remark varchar(500)?,R | U(request_id,line_no)；0<=三计数且reserved+committed+fulfilled<=approved；第一版批准量=申请量，修改须有审批记录 |
| erp_inquiry | H,title varchar(200),quote_deadline_at timestamptz?,published_at timestamptz? | draft/published/closed/cancelled；无审批需求不强加Workflow |
| erp_inquiry_item | inquiry_id uuid,line_no int,material_id uuid,uom_id uuid,quantity numeric(18,4),required_date date? | U(inquiry_id,line_no)，quantity>0 |
| erp_inquiry_supplier | inquiry_id uuid,supplier_id uuid,invited_at timestamptz,response_status varchar(20)=invited | U(inquiry_id,supplier_id) |
| erp_supplier_quotation | H,inquiry_id uuid,supplier_id uuid,currency_code varchar(3),valid_until date?,entered_by uuid | I(inquiry_id,supplier_id,status)；同供应方报价新版本保留历史 |
| erp_supplier_quotation_item | quotation_id uuid,line_no int,inquiry_item_id uuid,quantity numeric(18,4),unit_price numeric(20,4),tax_rate numeric(7,4)=0,delivery_date date? | U(quotation_id,line_no)；0<=tax<=1；允许按不同询价行选中 |
| erp_purchase_order | H,supplier_id uuid,supplier_snapshot jsonb,currency_code varchar(3),exchange_rate numeric(20,8)=1,total_net/tax/gross numeric(20,2),expected_date date?,direct_purchase_reason varchar(1000)? | 金额由明细汇总，直采有专门权限与原因，不伪造PR来源 |
| erp_purchase_order_item | order_id uuid,line_no int,material_id uuid,material_snapshot jsonb,uom_id uuid,to_base_factor numeric(20,8),ordered_qty/received_qty/returned_qty numeric(18,4),unit_price numeric(20,4),tax_rate numeric(7,4),net/tax/gross numeric(20,2),expected_date date? | U(order_id,line_no)；0<=returned<=received<=ordered；替代旧received_qty累加不设限 |
| erp_document_relation | O,source_document_type varchar(50),source_document_id uuid,source_item_id uuid?,target_document_type varchar(50),target_document_id uuid,target_item_id uuid?,link_type varchar(30),allocated_qty numeric(18,4)?,allocated_amount numeric(20,2)?,currency_code varchar(3)?,status varchar(20)=planned,fulfilled_qty/released_qty numeric(18,4)=0,created_by uuid,created_at/effective_at/voided_at timestamptz?,R | U(source/type/item,target/type/item,link_type)含NULL相等；I(org_id,source_document_id),I(org_id,target_document_id)；status planned/held/effective/voided，数量守恒 |
| erp_allocation_event | relation_id uuid,command_id uuid,event_type varchar(32),quantity numeric(18,4),operator_user_id uuid,occurred_at timestamptz | U(command_id,relation_id,event_type)；I(relation_id,occurred_at)；只追加 |

PO草稿只planned，不占额度；提交同事务条件更新PR行reserved（available=approved-reserved-committed-fulfilled）并planned→held；审批批准reserved→committed、held→effective；终止/退回按明确策略释放held；重新提交重新预占。收货履行committed→fulfilled；PO部分关闭只释放未收部分，不释放历史fulfilled。

现有effective_at图边仍可表达来源，但额度不能每次裸SUM图边后再保存。目标计数是额度控制事实，relation是分配/追溯事实，allocation_event能对账重建计数；同批来源先排序并条件更新/锁，批量查后批量写，防两个PO超额分配。

## 4. 收货、库存与台账

| 表 | 字段 | U/I/C |
|---|---|---|
| erp_goods_receipt | H,purchase_order_id uuid,supplier_id uuid,warehouse_id uuid,receipt_date date | 仅已批准open PO可收货；status draft/confirmed/cancelled |
| erp_goods_receipt_item | receipt_id uuid,line_no int,order_item_id uuid,material_id uuid,arrived_qty/accepted_qty/rejected_qty numeric(18,4),unit_cost numeric(20,4),inspection_status varchar(20)=accepted | U(receipt_id,line_no)；accepted+rejected=arrived；采购接收量口径为accepted，拒收不占正式入库 |
| erp_stock_receipt | H,warehouse_id uuid,source_type varchar(32),source_id uuid?,receipt_type varchar(20) | purchase/production/return/opening；draft/posted/reversed |
| erp_stock_receipt_item | receipt_id uuid,line_no int,material_id uuid,source_item_id uuid?,quantity numeric(18,4),unit_cost numeric(20,4),amount numeric(20,2) | U(receipt_id,line_no)；quantity>0；同收货行累计入库<=accepted |
| erp_stock_issue | H,warehouse_id uuid,issue_type varchar(20),source_type varchar(32)?,source_id uuid? | sale/production/return/adjust；draft/posted/reversed |
| erp_stock_issue_item | issue_id uuid,line_no int,material_id uuid,source_item_id uuid?,quantity numeric(18,4),unit_cost numeric(20,4),amount numeric(20,2) | U(issue_id,line_no)；quantity>0；成本由库存策略决定 |
| erp_inventory | O,warehouse_id uuid,material_id uuid,on_hand_qty/reserved_qty numeric(18,4)=0,inventory_amount numeric(20,2)=0,R,updated_at timestamptz | U(org_id,warehouse_id,material_id)；on_hand>=reserved>=0；available计算值，禁止客户端直接写 |
| erp_inventory_reservation | O,R,warehouse_id uuid,material_id uuid,biz_type varchar(32),biz_item_id uuid,quantity numeric(18,4),consumed_qty/released_qty numeric(18,4)=0,status varchar(20)=held,created_at timestamptz,released_at timestamptz? | U(biz_type,biz_item_id,warehouse_id,material_id)；I(status,material_id)；0<=consumed+released<=quantity；支持分批领料/发货 |
| erp_inventory_reservation_event | reservation_id uuid,command_id uuid,event_type varchar(20),quantity numeric(18,4),remaining_after numeric(18,4),operator_user_id uuid,occurred_at timestamptz | U(reservation_id,command_id,event_type)；I(reservation_id,occurred_at,id)；预占/消费/释放只追加，不能先消费整条再补回 |
| erp_inventory_flow | O,warehouse_id uuid,material_id uuid,source_type varchar(32),source_id uuid,source_item_id uuid,direction varchar(16),quantity numeric(18,4),unit_cost numeric(20,4),amount numeric(20,2),qty_after numeric(18,4),amount_after numeric(20,2),command_id uuid,posted_at timestamptz,reversal_of_id uuid? | U(source_type,source_item_id,direction)；I(org_id,warehouse_id,material_id,posted_at,id)；反冲新流水，不改旧流水 |
| erp_stock_transfer/item | 主H,from_warehouse_id/to_warehouse_id uuid；独立明细transfer_id uuid,line_no int,material_id uuid,quantity numeric(18,4),unit_cost numeric(20,4) | 表分别erp_stock_transfer与erp_stock_transfer_item；U(transfer_id,line_no)；同组织、两仓不同；一次过账两边余额/流水原子变化 |
| erp_stock_count/item | 主H,warehouse_id uuid,snapshot_at timestamptz,mode varchar(20)=freeze；明细count_id uuid,line_no int,material_id uuid,book_qty numeric(18,4),actual_qty numeric(18,4)?,book_revision int | 表分别erp_stock_count与erp_stock_count_item；U(count_id,line_no),U(count_id,material_id)；未盘actual=NULL；首次快照冻结/或验证流水区间，不能直接覆盖动态余额 |
| erp_purchase_return/item | 主H,order_id uuid,supplier_id uuid,warehouse_id uuid,reason varchar(1000)；明细return_id uuid,line_no int,receipt_item_id uuid,quantity numeric(18,4),amount numeric(20,2) | U(return_id,line_no)；不超历史净接收；已入库退货必须出库并形成应付冲减 |

库存过账在单事务内锁单据与涉及的余额键，校验来源剩余量，批量更新余额/预占并追加流水，最后posted。重复command回原结果；不同command也由单据status阻止重复过账。修正posted必须反冲/冲销新单，不编辑库存流水。第一版移动加权成本，不做多成本法引擎；金额尾差与数量换算保留快照。

## 5. 应付、销售、合同、预算目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| erp_payable | O,A,R,supplier_id uuid,source_type varchar(32),source_id uuid,currency_code varchar(3),original_amount/adjusted_amount/paid_amount/reserved_payment_amount numeric(20,2),due_date date,status varchar(20)=open | U(source_type,source_id)；未付=原额+调整-已付，预占不超过未付；来源按确认收货/对账政策固定 |
| erp_payment_request/item | 主H,supplier_id uuid,currency_code varchar(3),total_amount numeric(20,2),execution_status varchar(20)=unpaid；明细request_id uuid,line_no int,payable_id uuid,amount numeric(20,2) | 表分别erp_payment_request、erp_payment_request_item；U(request_id,line_no)；提审预占应付，批准不直接减已付 |
| erp_payment | O,A,R,payment_no varchar(50),request_id uuid?,supplier_id uuid,currency_code varchar(3),amount numeric(20,2),paid_at timestamptz,channel varchar(32),reference_no varchar(100),status varchar(20)=posted | U(org_id,payment_no),U(channel,reference_no)；模拟/线下证明首版，不做银企直联 |
| erp_payment_allocation | payment_id uuid,payable_id uuid,amount numeric(20,2) | U(payment_id,payable_id)；分摊合计等于payment，余额与账务同事务 |
| erp_sales_quotation/item | 主H,customer_id uuid,currency_code varchar(3),valid_until date；明细quotation_id uuid,line_no int,material_id/uom_id uuid,quantity numeric(18,4),unit_price numeric(20,4),tax_rate numeric(7,4) | 两正式表；U(quotation_id,line_no)；报价转单冻结报价，不覆写报价 |
| erp_sales_order/item | 主H,customer_id uuid,customer_snapshot jsonb,currency_code varchar(3),total_amount numeric(20,2)；明细order_id uuid,line_no int,material_id/uom_id uuid,ordered_qty/shipped_qty/returned_qty numeric(18,4),unit_price numeric(20,4),tax_rate numeric(7,4) | 两表；U(order_id,line_no)；0<=returned<=shipped<=ordered；approved后仓储预占，出库不超单行 |
| erp_sales_delivery/item | 主H,order_id/warehouse_id/customer_id uuid,shipped_at timestamptz?；明细delivery_id uuid,line_no int,order_item_id uuid,quantity numeric(18,4),stock_issue_item_id uuid? | 两表；U(delivery_id,line_no)；发货/出库来源关联；分批履约 |
| erp_sales_return/item | 主H,customer_id/order_id uuid,reason varchar(1000)；明细return_id uuid,line_no int,delivery_item_id uuid,quantity numeric(18,4),amount numeric(20,2),stock_receipt_item_id uuid? | 两表；U(return_id,line_no)；不超净发货，退款/应收冲减与退件分开 |
| erp_receivable | O,A,R,customer_id uuid,source_type varchar(32),source_id uuid,currency_code varchar(3),original_amount/adjusted_amount/received_amount numeric(20,2),due_date date,status varchar(20)=open | U(source_type,source_id)；I(customer_id,status,due_date) |
| erp_receipt_payment/allocation | 主O,A,R,receipt_no varchar(50),customer_id uuid,currency_code varchar(3),amount numeric(20,2),received_at timestamptz,reference_no varchar(100),status varchar(20)=posted；分摊receipt_payment_id/receivable_id uuid,amount numeric(20,2) | 表erp_receipt_payment、erp_receipt_payment_allocation；U(org_id,receipt_no),U(receipt_payment_id,receivable_id)；分摊守恒；后续银行对账单独域 |
| erp_contract | H,contract_type varchar(20),counterparty_type varchar(20),counterparty_id uuid,title varchar(200),current_version_id uuid?,start_date/end_date date,total_amount numeric(20,2),currency_code varchar(3) | 合同与订单不互相替代；采购/销售/项目型白名单 |
| erp_contract_version | contract_id uuid,version_no int,terms text?,file_ids jsonb,amount numeric(20,2),checksum varchar(64),created_by uuid,created_at timestamptz | U(contract_id,version_no)；签署冻结；补充合同引用parent_contract_id uuid?加主表 |
| erp_contract_execution | contract_id uuid,milestone_code varchar(50),biz_type varchar(32),biz_id uuid,amount numeric(20,2),occurred_at timestamptz | U(contract_id,milestone_code,biz_type,biz_id) |
| erp_budget | H,year int,version_no int,currency_code varchar(3) | U(org_id,project_id,year,version_no)；发布冻结版本 |
| erp_budget_line | budget_id uuid,line_no int,subject_code varchar(50),period varchar(16),approved_amount/reserved_amount/executed_amount numeric(20,2),R | U(budget_id,subject_code,period)；reserved+executed<=approved，追加超预算审批政策后再放宽 |
| erp_budget_commitment | R,budget_line_id uuid,biz_type varchar(32),biz_item_id uuid,amount numeric(20,2),executed_amount/released_amount numeric(20,2)=0,status varchar(20)=held,created_at timestamptz | U(budget_line_id,biz_type,biz_item_id)；I(status,budget_line_id)；0<=executed+released<=amount；支持部分执行，剩余仍预占 |
| erp_budget_flow | budget_line_id uuid,commitment_id uuid?,command_id uuid,event_type varchar(32),amount numeric(20,2),operator_user_id uuid,occurred_at timestamptz | U(command_id,budget_line_id,event_type)；只追加，reserve/execute/release/adjust |

业务应收应付不冒充完整会计总账。付款执行、审批结果、预算执行点明确分离；预算按选定业务确认点转执行，不同时按下单与付款重复执行两次。

## 6. 制造、图纸与MES接口边界

| 表/域 | 核心目标结构 | 约束 |
|---|---|---|
| erp_bom/erp_bom_version/erp_bom_item | 主O,A,R,material_id,code,current_version_id?；版本bom_id,version_no,status,valid_from,to?；行version_id,line_no,component_material_id,quantity numeric(18,6),loss_rate numeric(7,4)=0 | 版本唯一、行唯一、无循环BOM；发布不可改 |
| erp_process_route/erp_process_operation | 主O,A,R,code,version_no,material_id,status；工序route_id,line_no,work_center_id,standard_minutes numeric(12,4),predecessor_keys jsonb | 稳定工序键；路线无非法环；版本快照 |
| erp_work_center/erp_production_line/erp_work_station | 各O,A,R,code,name,enabled；line引用work_center_id，station引用line_id | 同组织关系，code各组织唯一 |
| erp_mrp_run/erp_mrp_requirement | run O,A,R,input_snapshot jsonb,input_checksum,status,started_at/completed_at；requirement run_id,material_id,required_date,gross_qty/on_hand_qty/open_order_qty/net_qty numeric(18,4),source_refs jsonb | 输入冻结、结果可解释；生成建议与正式采购/工单分开 |
| erp_production_plan/item | 主H,period_start/end date；行plan_id,line_no,material_id,quantity numeric(18,4),required_date date | 发布版本化；来源关联 |
| erp_work_order | H,plan_item_id uuid?,material_id,bom_version_id,route_version_id,planned_qty/completed_qty/scrap_qty numeric(18,4),start_at/end_at?,snapshot jsonb | 工单固定BOM/路线；未开工换版须受控变更 |
| erp_drawing/erp_drawing_revision | 主O,A,R,code,name,current_revision_id?；版次drawing_id,revision_no,status,source_schema_version,source jsonb,source_checksum,file_id?,approved_at? | 生效版冻结；source与发布文件一致，设计器保存Revision |
| erp_drawing_relation/erp_drawing_dispatch/erp_drawing_ack | relation drawing_revision_id,biz_type,biz_id；dispatch O,A,R,revision_id,target_type,target_id,issued_at,status；ack dispatch_id,user_id,work_order_id?,read_at?,signed_at? | 工单执行版固定；签收含目标版本，不用最新图覆盖历史工单 |
| MES规划 | mes_work_order_execution、mes_operation_task、mes_operation_report、mes_quality_inspection、mes_quality_defect、mes_equipment_event | 各含org/work_order/operation与来源版本，report含command_id与产量时间；详见MES专项，不复制ERP主数据 |

制造、图纸与MES各表完整类型/约束/索引和精确接口见 [制造图纸MES详细方案](09-制造图纸MES详细方案.md)；上述第三阶段目标依赖采购库存闭环。第6节为关系概览，详细方案中的route/version拆分为最终目标。图纸完整字段/接口继续查 [图纸专项](../工艺图纸与在线设计完整开发方案.md)，MES详见 [MES专项](../MES完整开发方案.md)。本轮不是提前实现CAD或工业协议。

## 7. 接口与DTO

M=/api/v2/admin/erp。全部为目标契约；所有列表Q，Detail含id/revision/status/allowedActions、明细和关联摘要。H中的org/status/操作者/审批结果不由客户端直接写。

| 方法路径 | 输入 | 输出/权限 |
|---|---|---|
| GET/POST M/projects、suppliers、customers、materials、warehouses | Q；对应主数据明确字段 | 对应Detail；各erp.*.manage，PUT /{id}须expectedRevision |
| POST M/purchase-requests；PUT M/purchase-requests/{id} | reason,projectId,departmentId,items[{id?,lineNo,materialId,uomId,quantity,requiredDate}],expectedRevision? | PRDetail；erp.purchase.request.edit |
| POST M/purchase-requests/{id}/submit、/resubmit、/cancel | C | D+instanceId；审批通过走Workflow个人任务API，由管理端任务命令适配到相同用例 |
| GET M/purchase-requests/items/available | materialId?,keyword,excludeOrderId? | [{id,revision,approved,reserved,committed,fulfilled,available}]分页；不能泄漏其他组织 |
| POST M/inquiries；POST M/inquiries/{id}/publish | 项目/候选来源/supplierIds/items；C | RFQDetail/D；采购权限 |
| POST M/supplier-quotations；PUT M/supplier-quotations/{id} | inquiryId,supplierId,currencyCode,validUntil,items[{inquiryItemId,qty,unitPrice,taxRate,deliveryDate}],expectedRevision | QuoteDetail；记录报价者/版本 |
| POST M/purchase-orders；PUT M/purchase-orders/{id} | supplierId,currencyCode,items[{id?,materialId,qty,unitPrice,taxRate,quotationItemId?,requestAllocations[{requestItemId,qty}]}],expectedRevision? | PODetail+来源额度；直采原因强制规则 |
| POST M/purchase-orders/{id}/submit、/cancel、/close | C,closeItems? | D+instanceId/释放明细；ERP额度和Workflow同事务 |
| GET M/purchase-orders/{id}/receipt-candidates | 无 | 各行ordered/received/remaining/baseUom，供应方冻结摘要 |
| POST M/goods-receipts；POST M/goods-receipts/{id}/confirm | PO/warehouse/date,items[{orderItemId,arrived,accepted,rejected}]；C | ReceiptDetail/D；erp.purchase.receive，累计不超PO |
| POST M/stock-receipts；POST M/stock-receipts/{id}/post、/reverse | warehouse/source/items；C,reversalReason | StockDetail/D+流水IDs；erp.inventory.post/reverse |
| POST M/stock-issues；POST M/stock-issues/{id}/post、/reverse | 类型/来源/items；C | D；余额不足409或业务失败按集中规则，不允许负库存首版 |
| POST M/stock-transfers/{id}/post；M/stock-counts/{id}/post | C | D+两侧流水/盘盈亏；固定余额键锁顺序 |
| GET M/inventories；GET M/inventory-flows | Q,warehouseId?,materialId? | 余额/可用/金额、来源单和反冲摘要 |
| GET M/documents/{type}/{id}/relations | direction=upstream/downstream,depth[1,3] | 节点/边/状态/分配与释放；type白名单，不直接用表名 |
| POST M/payment-requests/{id}/submit；POST M/payments | C；requestId/allocations/amount/currency/referenceNo+C | D；审批预占与实际付款分开 |
| GET M/payables、receivables；POST M/receipt-payments | Q/party/date；allocations+金额+C | 对账余额/收款分配；erp.finance权限 |
| POST M/sales-orders/{id}/submit；POST M/sales-deliveries/{id}/post | C | D；分别销售审批/发货权限，出库与行累计同事务 |
| POST M/contracts/{id}/submit、/sign | C,revisionId | D；合同签署版冻结，补充合同引用原合同 |
| POST M/budgets/{id}/publish；POST M/budget-lines/{id}/adjust | C；C,changeAmount,reason | D；新版本/调整审批，不直接覆盖已执行金额 |
| POST M/mrp-runs；GET M/mrp-runs/{id}/requirements | scope/project/date,commandId；Q | runId/status/inputChecksum；异步计算任务，结果可解释 |
| POST M/mrp-runs/{id}/convert | C,selectedRequirementIds,targetType | 生成草稿ID清单；同需求不能无控制重复转单 |
| POST M/work-orders/{id}/release | C,bomVersionId,routeVersionId | D+执行快照；MES接收幂等 |
| POST M/drawings/{id}/revisions/{revisionId}/publish；POST M/drawing-dispatches | C；C,revisionId,targets[{type,id}] | D/dispatchIds；有效版、范围授权、源快照固定 |

同一端必须区分管理配置、业务台账与个人审批；AdminWeb/ExtJS不得直接消费用户任务端点，目标提供/api/v2/admin/workflow/me/tasks命令适配，仍校验本人actor，不给管理员自动批准所有任务。

### PartnerPortal 外部协作边界

外部供应商/客户不直接调用上述 `M=/api/v2/admin/erp`。外部协作统一由 Partner 模块暴露 `/api/v2/partner/*`，Partner 先校验 Company/Member/Role/Binding，再调用 ERP 内部 Partner Facade。

ERP 继续拥有外部协作产生的业务事实。Partner 第一阶段要求 ERP 补充：

- `erp_supplier_quotation` 的报价版本、来源和提交信息；
- `erp_purchase_order_response`：供应商 accepted/change_requested/rejected；
- `erp_delivery_notice/item`：ASN，和正式 `erp_goods_receipt` 分离；
- `erp_supplier_invoice/item`：供应商发票提交与内部审核；
- 后续 `erp_supplier_reconciliation/item`：正式对账。

PO 内部 Workflow 批准与供应商确认是两种状态。供应商拒绝/变更请求不自动取消 PO；ASN 提交不增加库存；发票 accepted 不自动等于应付生成或付款。完整字段、接口和外部字段白名单见 [PartnerPortal详细方案](21-PartnerPortal详细方案.md)。

## 8. 批次与验收

E1主数据/PR/RFQ/Quote/PO/来源额度→E2收货库存与退货→E3应付付款/销售应收→E4合同预算→E5图纸/制造/MRP→E6MES与看板。每批先DDL与命令规则，再一个管理端真实场景，第二端复验同数据。

验收：两个PO竞争同PR；批准/取消竞态；不同单位数量换算；分批收货/入库不超量；重复过账不产生双流水；调拨两仓守恒；盘点期间交易有明确策略；付款预占不超付；预算只执行一次；MRP固定输入可复算；图纸工单历史版稳定。正式过账只可反冲，不通过管理员任意改状态修数据。
