# 制造、图纸与 MES 详细方案

> 目标设计，依赖ERP采购库存与Workflow核心完成；此文补齐ERP第三阶段目标字段和接口，不提前安装工业协议或CAD内核。

## 1. 所有权与公共字段

ERP拥有BOM/工艺/计划/工单与库存，Drawing归ERP拥有设计/版本/下发，MES拥有执行任务/报工/质量/设备事件。所有关系校验同组织。主数据用O/A/R，单据H按ERP详细方案展开；下列未标?字段均必填，流水只追加。

## 2. 制造目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| erp_bom | O,A,R,code varchar(50),material_id uuid,name varchar(200),current_version_id uuid?,enabled bool=true | U(org_id,code)；同物料可多用途BOM，首版发布默认用途规则唯一 |
| erp_bom_version | bom_id uuid,version_no int,output_qty numeric(18,6),status varchar(20)=draft,valid_from date?,valid_to date?,checksum varchar(64),published_by uuid?,published_at timestamptz?,R | U(bom_id,version_no)；output>0；发布前检查组件环 |
| erp_bom_item | version_id uuid,line_no int,component_material_id uuid,uom_id uuid,quantity numeric(18,6),loss_rate numeric(7,4)=0,operation_key varchar(64)?,remark varchar(500)? | U(version_id,line_no)；quantity>0，loss 0..1；基础单位换算快照jsonb补字段uom_snapshot |
| erp_work_center | O,A,R,code varchar(50),name varchar(150),calendar_id uuid?,enabled bool=true | U(org_id,code)；日历不依赖OA私人日程 |
| erp_production_line | O,A,R,work_center_id uuid,code varchar(50),name varchar(150),enabled bool=true | U(org_id,code) |
| erp_work_station | O,A,R,line_id uuid,code varchar(50),name varchar(150),enabled bool=true | U(org_id,code) |
| erp_process_route | O,A,R,code varchar(50),material_id uuid,name varchar(150),current_version_id uuid?,enabled bool=true | U(org_id,code) |
| erp_process_route_version | route_id uuid,version_no int,status varchar(20)=draft,checksum varchar(64),published_by uuid?,published_at timestamptz?,R | U(route_id,version_no)；发布冻结 |
| erp_process_operation | route_version_id uuid,operation_key varchar(64),line_no int,name varchar(100),work_center_id uuid,standard_minutes numeric(12,4),setup_minutes numeric(12,4)=0,predecessor_keys jsonb=[],quality_required bool=false | U(route_version_id,operation_key)，U(route_version_id,line_no)；依赖图无非法环 |
| erp_manufacturing_calendar | O,A,R,code varchar(40),name varchar(100),time_zone varchar(64),week_pattern jsonb | U(org_id,code) |
| erp_manufacturing_calendar_day | calendar_id uuid,day date,available_minutes int,shift_snapshot jsonb | U(calendar_id,day)；available>=0 |
| erp_mrp_run | O,A,R,run_no varchar(50),scope jsonb,input_snapshot jsonb,input_checksum varchar(64),status varchar(20)=pending,started_at/completed_at timestamptz?,last_error varchar(1000)? | U(org_id,run_no)；I(org_id,status,created_at)；输入版本冻结，不在计算过程中读动态余额 |
| erp_mrp_requirement | run_id uuid,material_id uuid,required_date date,gross_qty/on_hand_qty/open_order_qty/net_qty numeric(18,4),recommendation_type varchar(20),source_refs jsonb | U(run_id,material_id,required_date,recommendation_type)；net=max(0,gross-可用库存-有效在途)，具体损耗/安全库逻辑版本化 |
| erp_mrp_conversion | requirement_id uuid,target_type varchar(32),target_item_id uuid,converted_qty numeric(18,4),command_id uuid,created_at timestamptz | U(command_id,requirement_id)；累积转化量不超建议量，建议调整先新run |
| erp_production_plan | H,period_start/end date,version_no int=1 | 期有效；发布不随MRP建议自动变更 |
| erp_production_plan_item | plan_id uuid,line_no int,material_id uuid,quantity numeric(18,4),required_date date,mrp_requirement_id uuid? | U(plan_id,line_no)；quantity>0 |
| erp_work_order | H,plan_item_id uuid?,material_id uuid,bom_version_id/route_version_id uuid,planned_qty/completed_qty/scrap_qty numeric(18,4),planned_start_at/planned_end_at timestamptz?,execution_snapshot jsonb,release_command_id uuid? | U(release_command_id)非NULL；数量非负且完工+报废<=计划或受批准超产策略 |
| erp_work_order_material | work_order_id uuid,bom_item_id uuid,material_id uuid,required_qty/issued_qty/returned_qty numeric(18,4),operation_key varchar(64)? | U(work_order_id,bom_item_id)；0<=returned<=issued；领退料关联库存单 |
| erp_work_order_change | H,work_order_id uuid,old_snapshot/new_snapshot jsonb,reason varchar(1000),effective_operation_key varchar(64)? | 未开工变更重新发布；已执行部分不改历史工序/图纸版 |

MRP先输出采购/生产建议，审批后的convert生成草稿，不直接下单或释放工单。第一版按批次可复算，不接APS最优排产；净需求应区分已预占库存和其他需求，不能把同一在途量同时抵扣多次。

## 3. 图纸目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| erp_drawing | O,A,R,code varchar(64),name varchar(200),drawing_type varchar(32),current_revision_id uuid?,enabled bool=true | U(org_id,code)；drawing/instruction/process_card |
| erp_drawing_revision | drawing_id uuid,revision_no varchar(32),status varchar(20)=draft,source_schema_version int=1,source jsonb,source_checksum varchar(64),published_file_id uuid?,workflow_instance_id uuid?,effective_at/retired_at timestamptz?,A,R | U(drawing_id,revision_no)；published冻结源与文件；更改必须新版 |
| erp_drawing_relation | drawing_revision_id uuid,biz_type varchar(32),biz_id uuid,operation_key varchar(64)?,created_at timestamptz | U(drawing_revision_id,biz_type,biz_id,operation_key)含NULL相等 |
| erp_drawing_dispatch | O,A,R,revision_id uuid,target_type varchar(32),target_id uuid,status varchar(20)=issued,issued_at timestamptz,issued_by uuid,due_at timestamptz?,withdrawn_at timestamptz?,reason varchar(1000)? | I(target_type,target_id,status)；只有effective版可下发；范围work_order/station/line |
| erp_drawing_ack | dispatch_id uuid,user_id uuid,work_order_id uuid?,revision_id uuid,read_at timestamptz?,signed_at timestamptz? | U(dispatch_id,user_id,work_order_id)含NULL相等；签收revision须等于dispatch |
| erp_drawing_feedback | O,A,R,dispatch_id uuid?,revision_id uuid,work_order_id uuid?,author_user_id uuid,content varchar(2000),annotation jsonb?,status varchar(20)=open | 注释/红线不直接改正式源；附件走Storage |
| erp_drawing_print | revision_id uuid,work_order_id uuid?,operator_user_id uuid,copies int,reason varchar(500),printed_at timestamptz | copies>0；受控打印编号后续按实际需求增加 |

源schema含units、layers、entities、dimensionStyles与stable entityId。撤销重做是客户端命令栈，不用每个鼠标移动写数据库；保存携带expectedRevision，自动保存冲突需提示，不能最后写者静默覆盖。SVG/PDF导出绑定checksum和版次。DXF、完整DWG/3D CAD、多用户实时编辑后置。

## 4. MES目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| mes_work_order_execution | O,A,R,erp_work_order_id uuid,erp_revision int,plan_snapshot jsonb,status varchar(20)=received,received_at/released_at/started_at/completed_at timestamptz? | U(erp_work_order_id)；重复release同版本重放；升级工单通过受控change，不覆盖已报工事实 |
| mes_operation_task | O,A,R,execution_id uuid,operation_key varchar(64),attempt_no int=1,station_id uuid?,assignee_user_id uuid?,planned_qty/good_qty/scrap_qty numeric(18,4),status varchar(20)=ready,started_at/completed_at timestamptz?,drawing_revision_ids jsonb=[] | U(execution_id,operation_key,attempt_no)；工序依赖状态检查，返工新attempt |
| mes_operation_event | task_id uuid,command_id uuid,event_type varchar(32),operator_user_id uuid,occurred_at timestamptz,payload jsonb | U(command_id,task_id,event_type)；start/pause/resume/complete只追加 |
| mes_operation_report | O,task_id uuid,command_id uuid,operator_user_id uuid,good_qty/scrap_qty numeric(18,4),work_minutes numeric(12,4),started_at/ended_at timestamptz,reported_at timestamptz,reversal_of_id uuid? | U(command_id)；数量/工时非负；修正反冲新记录 |
| mes_quality_inspection | O,A,R,task_id uuid,inspection_type varchar(20),sample_qty/good_qty/defect_qty numeric(18,4),result varchar(20),inspector_user_id uuid,inspected_at timestamptz,rule_snapshot jsonb | first/in_process/final；数量守恒；result pass/fail/conditional |
| mes_quality_defect | inspection_id uuid,defect_code varchar(50),quantity numeric(18,4),disposition varchar(20),remark varchar(1000)? | quantity>0；scrap/rework/release需授权处置 |
| mes_rework_order | O,A,R,source_task_id uuid,source_inspection_id uuid,quantity numeric(18,4),route_snapshot jsonb,status varchar(20)=draft | 不直接将旧任务status改回ready；新返工路线与attempt留来源 |
| mes_equipment | O,A,R,code varchar(50),name varchar(150),station_id uuid?,enabled bool=true | U(org_id,code)；维护域后续独立，不在事件里建主数据 |
| mes_equipment_event | O,equipment_id uuid,source_code varchar(64),external_event_id varchar(128),event_type varchar(32),occurred_at/received_at timestamptz,payload jsonb,is_simulated bool=true | U(source_code,external_event_id)；I(equipment_id,occurred_at)；乱序不能覆盖新状态 |
| mes_andon_event | O,A,R,task_id uuid?,equipment_id uuid?,severity varchar(16),type varchar(32),status varchar(20)=open,raised_at timestamptz,acknowledged_at timestamptz?,closed_at timestamptz?,owner_user_id uuid?,reason varchar(1000) | I(org_id,status,severity,raised_at)；状态变化与处理事件同事务 |
| mes_andon_action | event_id uuid,action varchar(32),operator_user_id uuid,command_id uuid,occurred_at timestamptz,comment varchar(1000)? | U(event_id,command_id)；I(event_id,occurred_at,id)；只追加 |
| mes_shift_metric | O,shift_key varchar(64),line_id uuid,metric_date date,planned_minutes/run_minutes/downtime_minutes numeric(12,4),planned_qty/good_qty/scrap_qty numeric(18,4),source_revision bigint,calculated_at timestamptz | U(org_id,line_id,metric_date,shift_key)；OEE派生口径、理想周期和数据完整度明确，不伪造分母 |

MES报工与ERP完工入库是独立动作，报工不能自动冒充库存入库。需要跨域自动联动时同库用例事务或可靠命令记录，保持来源唯一键。OEE定义包含Availability/Performance/Quality与基准周期快照，缺数据返回unknown，不返回虚假的100%。

## 5. 精确目标接口

M=/api/v2/admin/erp；D=/api/v2/admin/mes；U=/api/v2/mes。管理端主数据与发布，现场端只办理自身授权任务。

| 方法路径 | 输入 | 输出/权限与规则 |
|---|---|---|
| POST M/boms；POST M/boms/{id}/versions；POST M/bom-versions/{id}/publish | 主数据；items+expectedRevision；C | BOM/Version/D；发布检查环和单位，冻结版本 |
| POST M/process-routes；POST M/process-routes/{id}/versions；POST M/process-route-versions/{id}/publish | code/material；operations[{key,workCenterId,predecessorKeys,...}]；C | 路线/版本/D；有向图校验 |
| POST M/mrp-runs；GET M/mrp-runs/{id}；GET M/mrp-runs/{id}/requirements | commandId,scope,planningDate；id；Q | runId/status与输入checksum/建议分页 |
| POST M/mrp-runs/{id}/convert | C,items[{requirementId,qty,targetType}] | drafts[{type,id}]；累计不超未转量 |
| POST M/work-orders；POST M/work-orders/{id}/release | planItemId,qty,bom/routeVersion；C | 工单/D+MES执行ID；固定版本和资料 |
| GET/PUT M/drawing-revisions/{id}/source | id；expectedRevision,schemaVersion,source | source/checksum/revision；仅draft |
| POST M/drawing-revisions/{id}/export | commandId,format=svg/pdf,sourceChecksum | jobId/status/fileId?；文件生成任务失败可恢复 |
| POST M/drawing-revisions/{id}/submit；POST M/drawing-revisions/{id}/activate | C | Workflow实例/D；只有审核通过版可生效 |
| POST M/drawing-dispatches；POST M/drawing-dispatches/{id}/withdraw | revisionId,targets[{type,id}],commandId；C,reason | dispatchIDs/D；撤回影响范围预览 |
| GET U/tasks；GET U/tasks/{id}/context | Q/stationId?；id | 本人/工位范围任务+资料版本+allowedActions |
| POST U/tasks/{id}/start、/pause、/resume | C,stationId? | D；扫码站点必须在授权范围 |
| POST U/tasks/{id}/reports | C,goodQty,scrapQty,workMinutes,startedAt,endedAt | reportId/newRevision；数量并发与幂等 |
| POST U/tasks/{id}/complete | C | D；前序、数量、必需质检与签收满足 |
| POST U/tasks/{id}/inspections | C,type,sampleQty,goodQty,defects[{code,qty,disposition}],ruleVersion | inspectionId/result；检验权限，不由工人自报合格绕过规则 |
| POST U/drawing-dispatches/{id}/acknowledge | C,revisionId,workOrderId | signedAt；版本与工单匹配 |
| POST U/drawing-feedback | revisionId,dispatchId?,taskId?,content,annotation,fileIds,commandId | feedbackId/status |
| POST D/equipment-events/import | commandId,sourceCode,events[{externalId,equipmentId,occurredAt,type,payload}] | accepted/duplicates/errors；仅集成身份，模拟器标记 |
| POST U/andon-events；POST D/andon-events/{id}/acknowledge、/close | taskId/equipmentId,type,severity,reason,C；C | AndonDetail/D；关闭要求处理结论 |
| GET D/metrics/shifts；GET /api/v2/dashboards/manufacturing | from,to,lineId? | 数据口径/来源时间/完整度与指标，授权范围 |

## 6. 验收

BOM环拒绝、MRP固定输入、重复转单/工单release幂等、老工单冻结版、报工修正反冲、质检不良处置、换版签收、设备乱序去重、Andon关闭审计、缺分母OEEunknown。数据稳定后BigScreen消费聚合；不为大屏自己计算另一套指标。
