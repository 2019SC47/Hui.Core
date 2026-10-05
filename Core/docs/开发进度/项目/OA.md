# OA 项目进度

定位：企业内部办公协同实验场景。OA 复用平台账号、员工、组织、权限、Workflow、Notification、Storage 等基础能力，业务表独立使用 `oa_*`。

## 2026-10-04 OA 协同任务接入统一待办

- `oa_task` 不迁表、不复制业务状态；统一待办升级为持久查询投影后，新增、修改/改派、完成任务会在同一工作单元内同步 `sys_work_item / sys_work_item_assignment`。
- 任务在统一待办中标记为 `source=oa-task / kind=task / bizType=oa.project.task`，携带项目上下文、截止时间和 Revision。
- 完成操作仍调用原 `POST /api/v1/oa/projects/{projectId}/tasks/{id}/complete`，继续使用 `commandId + expectedRevision`。
- 逾期任务标 urgent，3 天内到期标 high；统一中心负责排序，不修改 OA 任务原始状态模型。
- 没有 `assignee_user_id` 的任务不进入个人待办；改派后统一投影随来源 Revision 更新，已完成任务关闭投影。
- 新增 OA WorkItem Reconcile Provider，定时从 `TODO + 明确负责人 + ACTIVE 项目` 事实批量校准投影；正常新增、改派、完成仍走实时同步。


## 2026-09-26 第一轮

- [x] 创建 OA 用户端 / 管理端完整模块分层。
- [x] Host 接入 OA HttpApi 与 Admin HttpApi。
- [x] 新增 `056_oa_phase1.sql`，建立公告、日程、会议室、会议、请假、出差、报销第一阶段表。
- [x] 公告用户端：分页、详情、已读、全员 / 部门 / 用户范围过滤。
- [x] 公告管理端：保存、发布、下线、删除、阅读人数。
- [x] 个人日程：时间范围查询、保存、删除。
- [x] 会议室：用户端启用列表 / 空闲查询，管理端维护。
- [x] 会议：我参与的列表 / 详情、创建、修改、取消、完成。
- [x] 会议室容量和时间区间冲突由服务端校验。
- [x] `/api/v1/admin/oa/**` 默认权限码 `oa.manage`；`SYSTEM_ADMIN / PLATFORM_OPS` 默认授权。
- [x] 请假：草稿、编辑、提交、撤销，接入 `OA_LEAVE` Workflow。
- [x] 出差：草稿、编辑、提交、撤销，接入 `OA_TRIP` Workflow。
- [x] 报销：主从明细保存、提交、撤销，接入 `OA_EXPENSE` Workflow。
- [x] Workflow 增加业务状态回调，审批通过 / 驳回 / 撤销 / 管理员终止都会同步 OA 单据状态。
- [x] Workflow 增加发起人撤销实例接口；管理端 Workflow 退出权限豁免，统一使用 `workflow.manage`。
- [x] OA 工作台聚合：待办、我发起、审批中申请、今日日程、未来 7 天会议、最新公告。
- [x] `059_workflow_business_integration.sql` 已保留为 OA + Workflow V1 的历史接入脚本；它依赖 `024_workflow.sql`，当前不进入默认 DbInit。OA V1 代码保持现状，后续流程接入统一以 Workflow V2 规划为准。
- [x] 报销接 Storage 附件关系：使用 `file_relation(bizType=oa-expense)`，不新增 OA 附件表。
- [x] Notification：公告发布、会议创建 / 修改 / 取消、审批结果统一写 `sys_notification`。
- [x] 管理端请假 / 出差 / 报销台账分页查询。

### 当前验证

`056_oa_phase1.sql`、`058_business_system_context.sql` 进入默认 DbInit。`059_workflow_business_integration.sql` 依赖已冻结的 V1 `024_workflow.sql`，已从默认升级链移除，避免在未安装 `wf_instance` 的数据库上阻塞后续迁移。

## 2026-09-27 Workflow V2 接入层

- [x] 请假 / 出差 / 报销新增统一 `OaRequestWorkflowV2Binding`。
- [x] 三类业务均注册 `IWorkflowBusinessContractProvider`，向 Workflow 暴露稳定字段、变量和摘要，不暴露 OA 表结构。
- [x] 三类业务均实现 `IWorkflowBusinessBinding`：启动校验、启动上下文、原生表单数据、待办摘要。
- [x] 三类业务均实现 `IWorkflowBusinessLifecycleHandler`：Started / Returned / Completed / Cancelled / Terminated。
- [x] OA 第一版审批节点不允许直接修改业务字段；Contract 使用 `TaskEditable=false`，Workflow Compiler 会禁止节点把这些字段发布为 `edit`。
- [x] 请假时长、类型、出差地点、预计金额、报销金额和明细数等退回后可变化的数据标记为动态变量，为 W2 同实例重新提交后的条件刷新做准备。
- [x] `OaRequestService` 不再直接持有 `OA_LEAVE / OA_TRIP / OA_EXPENSE` ModelCode；V1 兼容调用集中到 `OaRequestWorkflowBridge`。
- [x] 现有 V1 在途实例和当前 submit / cancel 行为保持不变。
- [x] OA Dashboard 修正公共分页总数字段和集合类型；SqlSugar Update 表达式不再使用空传播运算符。

当前切换状态：

```text
OaRequestService
        ↓
OaRequestWorkflowBridge
        ↓
当前：Workflow V1 IWorkflowService

Workflow V2 Contract / Binding / Lifecycle
        ↓
已就绪，等待 W2 Runtime Core
```

🔴 当前新提交仍实际运行在 Workflow V1。W2 Runtime Core 未完成前，不把 Bridge 改成伪 V2，也不新增一套临时流程执行逻辑。

W2 就绪后的切换目标：只替换 `OaRequestWorkflowBridge` 的启动 / 撤回实现，让它调用 Business Bound Runtime；请假、出差、报销业务服务不再改造一遍。

### 当前验证

- `Hui.Core.OA.Application`：0 warning / 0 error。
- `Hui.Core.OA.HttpApi`：0 warning / 0 error。
- `Hui.Core.OA.Admin.HttpApi`：0 warning / 0 error。
- `Hui.Core.Workflow.Admin.HttpApi`：0 warning / 0 error。

## 2026-10-02 Workflow V2 正式切换

- [x] `OaRequestWorkflowBridge` 启动入口切换到 `IWorkflowRuntime.StartBusinessAsync`。
- [x] 请假、出差、报销三类提交继续复用原业务服务，不再依赖 Workflow V1 ModelCode。
- [x] 撤回继续复用 `WorkflowService.CancelAsync`，已确认该逻辑支持 Workflow V2 Instance、BusinessLink 和 Lifecycle 回调。
- [x] `OaRequestWorkflowV2Binding` 保持作为唯一业务边界，不向 Workflow 暴露 OA 实体。

当前链路：

```text
OA Request
    ↓
OaRequestWorkflowBridge
    ↓
WorkflowRuntime.StartBusinessAsync
    ↓
WorkflowApplicationRouteResolver
    ↓
OaRequestWorkflowV2Binding
```

## 2026-10-02 会议治理补齐

- [x] 管理端会议补分页列表、详情与成员返回，支持会议室、组织人、状态、时间范围和关键字筛选。
- [x] 新增会议取消处置：仅 `SCHEDULED` 可取消，请求使用 `commandId + expectedRevision + reason`；重复命令幂等，成功后写 `oa_meeting_action` 并通知参会人员。
- [x] 新增会议处置记录查询；普通页面继续使用 `oa.manage`，取消拆独立高风险权限 `oa.meeting.cancel`。
- [x] `071_oa_meeting_governance.sql` 已进入 DbInit 升级链；ExtJS 页面 / 动作契约写入 `seed/036_extjs_erp_oa_school_permissions.sql`。本轮按用户要求不执行数据库迁移。

下一阶段继续公文、任务和用印，不重复改造已闭环的公告 / 日程 / 会议 / 请假 / 出差 / 报销。

## 2026-10-02 项目与任务协作

- [x] 新增 `oa_project / oa_project_member / oa_task`，项目按组织隔离，成员作为用户端可见边界。
- [x] 项目创建人自动为 `OWNER`；初始成员与后续成员维护都校验当前组织有效员工，负责人覆盖成员时使用 `expectedRevision`。
- [x] 移除成员前检查其未完成任务，避免留下非成员负责人；任务创建 / 修改时同样要求负责人属于项目。
- [x] 父任务只允许同项目，修改父级时一次读取项目任务树并在内存防环，不循环查库。
- [x] 任务完成使用独立 `commandId + expectedRevision`，相同命令重复提交幂等，普通修改不能直接写完成状态。
- [x] `076_oa_collaboration.sql` 已加入 DbInit 升级链；本轮按用户要求不执行 Build / DbInit。

下一阶段继续知识文档 / 公文 / 用印；行政资源中规则未定的部分不提前补业务口径。

## 2026-10-02 ExtJS 公告菜单对齐

- [x] ExtJS 公告页复用 AdminWeb 逻辑菜单码 `oa.notice` 与页面权限 `oa.manage`，不新增 `oa.notice.view / save / publish / delete`。
- [x] 新增 `seed/038_extjs_oa_notice.sql`：建立 ExtJS `oa.admin → oa.notice`，route=`oa/notices`、component=`oa/Notices`。
- [x] 公告普通 CRUD / 发布 / 下线继续使用 `oa.manage`；后续申请台账和会议室页也挂 `oa.admin`，跨客户端不再分叉一套权限命名。

## 2026-10-02 知识文档版本闭环

- [x] 新增 `oa_knowledge_document / oa_knowledge_version`，文档保存当前版本指针，历史版本只追加。
- [x] 项目文档继承 `oa_project_member` 可见 / 编辑边界；独立文档仅当前组织有效员工访问，首版只支持 `TEAM` 可见范围。
- [x] 新增文档分页 / 详情 / 创建、版本分页 / 追加接口；详情直接返回当前版本。
- [x] 追加版本使用 `expectedRevision` 条件更新，服务端生成连续版本号与 SHA-256 checksum；历史内容不覆盖。
- [x] `077_oa_knowledge.sql` 已加入 DbInit 升级链；本轮不执行 Build / DbInit。

下一阶段继续公文签发 / 归档和传阅签收；电子签章仍按专项后置，不提前混入知识文档。

## 2026-10-02 公文签发、传阅与归档

- [x] 新增 `oa_official_document / oa_official_revision`，公文正文按版次只追加；签发后冻结指定版次，历史版不覆盖。
- [x] 公文号不由 Core 猜规则；签发命令显式传入 `documentNo + revisionId + commandId + expectedRevision`，同命令重复提交幂等。
- [x] 新增 `oa_circulation / oa_circulation_recipient`；传阅只能引用已签发、未归档公文的冻结版次，接收人一次批量校验当前组织有效员工。
- [x] 用户端补传阅列表 / 详情 / 签收；重复签收不覆盖首次签收时间和意见，全部签收后自动关闭传阅。
- [x] 公文归档独立于签发；归档不删除历史传阅，但归档后禁止新建传阅。
- [x] 普通管理权限 `oa.official-document`，签发 / 归档拆 `oa.official-document.issue / archive` 高风险动作；`081_oa_official_document.sql` 已加入 DbInit。
- [x] 电子签章、收发文编号策略和 Workflow 审批本批均未提前实现；本轮不执行 Build / DbInit。

公文基础闭环已完成；用印进展见下节，电子签章继续保持专项后置。

## 2026-10-02 用印申请与执行

- [x] 新增 `oa_seal / oa_seal_request`；印章主数据归组织管理，保管人必须是当前组织有效员工。
- [x] 用户端补当前组织启用印章选项、用印申请列表 / 详情 / 草稿保存 / 提交 / 撤销；申请保存只允许 `DRAFT / REJECTED`，使用 `expectedRevision` 防并发覆盖。
- [x] `oa.seal` 接入 Workflow V2 Contract / Binding / Lifecycle；提审携带 `commandId + expectedRevision + organizationId`，支持组织路由与重复命令幂等；审批状态与 `execution_status` 分离，审批通过不等于已经用印。
- [x] `seed/048_oa_seal_erp_payment_workflow_definition.sql` 补 `oa.seal` 默认 Workflow V2 应用与全局路由；仅业务类型尚无路由时创建，不覆盖管理员后续配置。
- [x] 管理端补印章维护、用印台账和执行接口；执行仅允许已审批申请，输入 `commandId + copies + expectedRevision`，重复命令幂等，实际份数不能超过审批份数。
- [x] 管理权限 `oa.seal.manage`，执行拆高风险动作 `oa.seal.execute`；`083_oa_seal.sql` 已加入 DbInit，权限种子为 `seed/043_oa_seal_permissions.sql`。
- [x] 本批不接电子签章，不把实际用印事件回写成 Workflow 审批结果；未执行 Build / DbInit / seed。

下一阶段可继续行政资源或电子签章专项；用印基础闭环不再重复拆状态。

## 2026-10-02 办公用品领用与发放

- [x] 新增 `oa_supply / oa_supply_request / oa_supply_request_item / oa_supply_flow`。用品主数据、申请审批和实际库存执行分离，余额不由客户端直接修改。
- [x] 用户端补启用品选项、本人领用申请分页 / 详情 / 草稿保存 / 提交 / 撤销；同一申请内用品不重复，编辑只允许 `DRAFT / REJECTED`。
- [x] `oa.supply` 接入 Workflow V2 Contract / Binding / Lifecycle，提交使用 `commandId + expectedRevision + organizationId`；`seed/051_oa_supply_workflow_definition.sql` 提供无配置环境下的默认审批应用和全局路由。
- [x] 管理端补用品台账、补库存、领用台账、实际发放和库存流水。补库存使用 `commandId + expectedRevision`；发放只能执行审批通过且未发放申请，实际数量不能超过审批数量。
- [x] 发放按用品 ID 固定顺序锁余额，库存扣减、申请明细 `issued_quantity`、`OUT` 流水和申请 `ISSUED` 状态同事务；库存不足整单回滚，不允许负库存。
- [x] 普通管理权限 `oa.supply.manage`，补库存 / 发放拆 `oa.supply.stock-in / oa.supply.issue` 高风险动作。迁移为 `088_oa_supply.sql`，权限种子为 `seed/050_oa_supply_permissions.sql`。
- [x] 修正既有 OA Workflow V2 生命周期：Runtime 驳回会进入 `OnCompletedAsync`，请假 / 出差 / 报销和用印现已按 `WorkflowActions.Reject` 写 `REJECTED`，不再误写 `APPROVED`。
- [x] 本轮未执行 Build / DbInit / seed。

下一阶段行政资源可继续车辆、证照或资产借用；电子签章仍按专项独立推进。

## 2026-10-02 加班申请与审批

- [x] 新增 `oa_overtime_request`，加班与请假 / 出差保持独立实体；记录组织、员工、部门、时间范围、加班分钟数、结算方式与申请版本。
- [x] 用户端新增本人分页 / 详情 / 草稿保存 / 提交 / 撤销；只允许 `TIME_OFF / PAYMENT` 两种结算方式，加班分钟数不能超过申请时间范围。
- [x] 新增 Workflow V2 `oa.overtime` Contract / Binding / Lifecycle；提交使用 `commandId + expectedRevision`，审批通过 / 驳回 / 退回 / 撤销均回写业务申请状态。
- [x] 修正 `OaRequestWorkflowBridge` 的重复启动前校验：幂等判断统一由 Runtime 先执行，避免成功响应丢失后的同 `commandId` 重试被业务状态提前拦截。
- [x] 管理端新增 `GET /api/v1/admin/oa/overtimes` 加班台账，沿用 `oa.manage` 权限。
- [x] 迁移登记为 `090_oa_overtime.sql`；并发 Agent 已占用 `089_qr_login.sql`，本批未覆盖其 DbInit 修改。默认审批路由种子为 `seed/052_oa_overtime_workflow_definition.sql`。
- [x] `Hui.Core.OA.HttpApi` 编译通过；`Hui.Core.OA.Admin.HttpApi` 最终编译 0 warning / 0 error。本批未执行 DbInit / seed。

第一版加班审批不直接生成考勤、调休余额或薪资事实；车辆 / 证照 / 资产行政资源继续按后续独立批次推进。

## 2026-10-02 证照借用与归还

- [x] 新增 `oa_certificate / oa_certificate_loan`；证照主数据与借用申请分离，申请审批状态与实际 `PENDING / BORROWED / RETURNED` 执行状态分离。
- [x] 用户端补证照选项、本人借用申请分页 / 详情 / 草稿保存 / 提交 / 撤销；过期或停用证照不能新申请。
- [x] 新增 Workflow V2 `oa.certificate-loan` Contract / Binding / Lifecycle，默认路由种子为 `seed/054_oa_certificate_workflow_definition.sql`。
- [x] 审批通过不代表已借出；借出 / 归还由证照保管员确认，使用 `commandId + expectedRevision`。借出时锁证照主记录，同一证照只允许一条 `BORROWED`，数据库部分唯一索引作为并发兜底。
- [x] 管理端补证照主数据分页 / 保存；保管人必须是当前组织有效员工，证照借出期间不能停用或更换保管人。权限 `oa.certificate.manage` 同时写入 `ApiActionSyncService` 默认映射，避免新库先 seed 后启动 Host 时回落到 `oa.manage`。
- [x] 修正 OA Workflow V2 显式提交的幂等入口：用印、办公用品、证照借用在非草稿状态不再由业务 Service 提前挡住同 `commandId` 重放，由 Runtime 先判断历史命令；新命令仍由 Binding 拒绝非法状态。
- [x] 迁移为 `091_oa_certificate_loan.sql`，权限种子 `seed/053_oa_certificate_permissions.sql`；OA 用户端、管理端和 System HttpApi 目标项目均编译 0 warning / 0 error。
- [ ] DbInit 工具本机验证受现有 NuGet `path1` / `project.assets.json` 环境异常阻塞；未执行 DbInit / seed，不能标记正式库已迁移。

行政资源下一批可继续资产借用或车辆调度；电子签章仍保持专项后置。

## 2026-10-02 资产借用与归还

- [x] 新增 `oa_asset / oa_asset_loan`。第一版资产主数据只保留资产编号、名称、规格、保管人和启停状态，不扩展折旧、盘点和财务账。
- [x] 用户端补启用资产选项、本人申请分页 / 详情 / 草稿保存 / 提交 / 撤销；申请记录借用用途和预计归还时间。
- [x] 新增 Workflow V2 `oa.asset-loan` Contract / Binding / Lifecycle，审批通过只代表可借，不自动写实际借出事实。
- [x] 实际借出 / 归还由资产保管员确认，使用 `commandId + expectedRevision`；借出时锁资产主记录，同一资产只允许一条 `BORROWED`，数据库部分唯一索引继续兜底并发。
- [x] 管理端补资产主数据分页 / 保存；保管人必须是当前组织有效员工，资产借出期间不能停用或更换保管人。权限为 `oa.asset.manage`。
- [x] 登记 `092_oa_asset_loan.sql / seed 056 / seed 057`；`Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 均编译 0 warning / 0 error。
- [ ] 本批仍未执行 DbInit / seed；DbInit 本机 NuGet `path1` 环境问题沿用前批结论。

行政资源下一批只剩车辆调度；电子签章继续独立排期。

## 2026-10-02 车辆申请与调度

- [x] 按详细方案新增 `oa_vehicle / oa_vehicle_request / oa_vehicle_dispatch / oa_resource_booking`。车辆申请与实际调度事实分离，不用 Workflow 状态替代派车 / 出车 / 归车状态。
- [x] 用户端补启用车辆选项、本人申请分页 / 详情 / 草稿保存 / 提交 / 撤销；支持意向车辆可空，开始 / 结束时间、目的地、乘车人数和用车事由按目标字段落地。
- [x] 新增 Workflow V2 `oa.vehicle` Contract / Binding / Lifecycle；审批通过只表示允许派车，不提前占用车辆。
- [x] 管理端补车辆主数据、用车申请台账、派车、出车、归车。派车重新校验车辆启用、核载人数、司机有效性和申请版本，不直接信任申请阶段车辆状态。
- [x] 车辆资源占用使用 `oa_resource_booking`；派车事务先锁车辆再检查 `[start,end)` HELD 冲突并写 booking，归车释放占用，相邻时间段允许接续。
- [x] 派车 / 出车 / 归车均带 `commandId + expectedRevision`；同一申请只允许一条派车记录，归车里程必须不小于出车里程。
- [x] 权限拆为 `oa.vehicle.manage / oa.vehicle.dispatch`；登记 `093_oa_vehicle_dispatch.sql / seed 058 / seed 059`。
- [x] `Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 均编译 0 warning / 0 error。
- [ ] 本批未执行 DbInit / seed；DbInit 本机 NuGet `path1` 环境问题沿用前批结论。

OA 行政资源首批的用品、用印、证照、资产、车辆基础闭环均已具备；电子签章仍按专项独立推进。

## 2026-10-02 访客申请与登记

- [x] 新增 `oa_visitor_request`，按详细方案落访客姓名、联系方式、受访人、来访时间、事由、实际到访 / 离开事实；不接门禁或访客硬件。
- [x] 用户端补受访人选项、本人申请分页 / 详情 / 草稿保存 / 提交 / 撤销；只允许本人看到自己的联系方式。
- [x] 新增 Workflow V2 `oa.visitor` Contract / Binding / Lifecycle；联系方式不进入 Workflow 摘要，审批通过与实际到访状态分离。
- [x] 管理端补访客台账、到访和离开登记；联系方式只通过 `oa.visitor.manage` 管理接口暴露。
- [x] 实际状态为 `PENDING / ARRIVED / LEFT`；到访 / 离开使用 `commandId + expectedRevision`，支持幂等重放并记录操作人和时间。
- [x] 登记 `094_oa_visitor.sql / seed 060 / seed 061`；`Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 均编译 0 warning / 0 error。
- [ ] 第一版不做访客历史自动清理，保留周期等待统一合规策略；本批未执行 DbInit / seed。

OA2 行政基础能力现已覆盖用品、用印、证照、资产、车辆和访客；后续可转向协作 / 公文或电子签章专项。
