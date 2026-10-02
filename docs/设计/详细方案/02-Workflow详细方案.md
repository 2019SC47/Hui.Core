# Workflow 详细方案

## 1. 现有边界

业务场景参考 [完整方案](../../../Core/docs/设计/Workflow动态表单与流程平台完整方案.md)，目标结构以本文为准。062定义表、067表单记录、069运行表在DbInit清单；024/059属于旧V1，当前不在默认清单。wf_instance/wf_task在两代引擎同名且结构不同，不能在已装V1数据库上仅运行CREATE IF NOT EXISTS当成升级成功。

现有定义表：wf_application、wf_application_draft、wf_application_version、wf_application_route；运行表：wf_instance、wf_execution、wf_node_instance、wf_task、wf_task_actor、wf_event、wf_business_link、wf_form_record。全部字段与索引见基线。

现有Approve/Reject方法无commandId/expectedRevision，StartBusiness有commandId但Revision校验需在同事务内重验。先补命令和状态一致性，再扩并行、退回和运维能力。

## 2. 相对旧基线的运行模型差异（目标规划）

| 表/动作 | 字段 | 约束与索引 |
|---|---|---|
| wf_instance差异 | revision int=0,suspended_at timestamptz?,last_event_sequence bigint=0 | 同业务purpose活动唯一覆盖running/returned/suspended；业务类型/组织包含在接入校验中 |
| 扩wf_business_link | org_id uuid?,revision int=0 | 活动唯一(biz_type,biz_id,purpose)覆盖running/returned/suspended；保存终态历史不删除 |
| 扩wf_execution | revision int=0,join_key varchar(128)?,generation int=1 | I(instance_id,state)；同一次并行join按generation聚合，不混入旧尝试 |
| 扩wf_node_instance | attempt_no int=1,definition_node_id varchar(64)? | U(instance_id,execution_id,node_id,attempt_no)；原sequence用于排序，新增尝试不重置旧节点 |
| 扩wf_task | revision int=0,node_attempt_no int=1 | I(status,due_at)；不能以UI禁用替代待办状态守卫 |
| 扩wf_task_actor | revision int=0,assignment_no int=1 | U(task_id,user_id,actor_type,sequence,assignment_no)，相同审批人配置先去重；转办关闭旧actor，保留sequence位置、增加assignment_no追加新actor |
| 新wf_command | instance_id uuid?,task_id uuid?,actor_user_id uuid,command_id uuid,command_type varchar(48),request_hash varchar(64),expected_revision int?,result jsonb,status varchar(20)=succeeded,created_at timestamptz | U(command_id)；I(instance_id,created_at)；含调用者/目标/业务参数的规范化hash，业务与结果同事务 |
| 新wf_cc | instance_id uuid,node_instance_id uuid,recipient_user_id uuid,read_at timestamptz?,created_at timestamptz | U(node_instance_id,recipient_user_id)；I(recipient_user_id,read_at,created_at) |
| 新wf_timer | R,instance_id uuid,node_instance_id uuid,timer_type varchar(32),due_at timestamptz,status varchar(20)=pending,claim_until timestamptz?,attempt_count int=0,command_id uuid?,fired_at timestamptz? | U(node_instance_id,timer_type)；I(status,due_at)；C status pending/claimed/fired/cancelled/failed |
| 新wf_service_execution | R,instance_id uuid,node_instance_id uuid,provider_code varchar(128),request_snapshot jsonb,command_id uuid,status varchar(20)=pending,attempt_count int=0,next_retry_at timestamptz?,result_snapshot jsonb?,last_error varchar(1000)? | U(node_instance_id,command_id)；I(status,next_retry_at)；外部副作用不纳入审批数据库事务 |

wf_event继续只追加；新增事件payload固定含commandId、generation、attempt、before/after摘要、操作者和原因。现有bigserial是全局序号，不承诺实例内连续整数；timeline按sequence稳定排序，断点补拉比较大于lastSequence，不能凭数字有间隙判定丢事件。

## 3. 状态与审批语义

实例：running→approved/rejected/cancelled/terminated；新增returned和suspended需扩状态与活动唯一约束。返回发起人时保持同实例，关闭当前活动任务/执行分支并生成Return事件；重提创建新尝试，使用已冻结流程版本与重新计算的动态业务变量。终止驳回rejected不可同实例重开，新发起需新业务轮次。

any：一个合法审批人批准后条件关闭其他pending actor。all：所有required actor批准才完成节点。顺签按sequence每次仅激活当前actor。加签明确before/after/parallel位置，不能把任何附加成员都默认为必需；委托/转办留下来源和操作日志。

并行join键为instance+split尝试+joinNode+generation，全部所需分支完成后一次性推进；分支驳回需按发布策略“结束全实例/退回发起人/局部分支退回”，不可让业务回调重复释放同一资源。

## 4. 定义、表单与路由

目标保留应用/草稿/发布版本的领域概念，字段按第8节重建；发布保存checksum、schemaVersion、业务contract快照和runtime_definition。编辑草稿expectedRevision，发布必须验证节点连通、字段权限、审批人、条件AST、无任意脚本执行、业务契约版本兼容。

路由按bizType+组织+稳定变量筛选，明确优先级和同分冲突；无匹配或同优先级多条匹配返回可定位校验错误，不能隐式随机命中。发起冻结applicationVersionId和route摘要，不追随currentVersion变化。新增停用仅影响新实例，旧实例可继续。

表单JSON字段可扩展但需schema验证、数值/时间类型和字段权限。Business Bound只保存引用/摘要，不在wf_form_record复制ERP/OA正式业务数据。

## 5. 接口设计

W=/api/v2/workflow，M=/api/v2/admin/workflow。以下均为目标接口；旧v1声明见基线索引。任务用户接口必须校验本人actor，管理接口同时校验API权限、组织范围和干预能力。

| 状态/方法路径 | 输入 | 输出/规则 |
|---|---|---|
| 规划GET W/me/tasks | Q,category=pending/completed | PageResult<TaskSummary>；本人actor；未完成按dueAt/createdAt排序 |
| 规划GET W/me/instances | Q | 我的实例分页 |
| 规划GET W/instances/{id}、/{id}/timeline | id,afterSequence?仅timeline | InstanceView/Timeline；先对象级校验 |
| 规划GET W/tasks/{id}/context | id | taskRevision,instanceRevision,form/nativeSummary,fieldPermissions,allowedActions,definitionVersion |
| 规划POST W/tasks/{id}/commands | C,action,comment?,targetUserIds?,returnTargetNodeId?,fieldChanges? | D+instanceStatus；action白名单approve/reject/return/transfer/delegate/add-sign；命令成功后轨迹可查 |
| 规划POST W/instances/{id}/resubmit | C,businessRevision | D；仅发起人returned；Business Bound仍由业务submit调用内部Runtime，不允许用户直接传bizType越过业务用例 |
| 规划POST W/instances/{id}/commands | C,action=cancel | D；本人且状态允许，业务回调同事务 |
| 规划GET M/instances | Q,bizType?,starterId?,applicationId? | 目标监控分页，组织和可见范围由后端裁决 |
| 规划POST M/instances/{id}/commands | C,action=suspend/resume/terminate,reason必填 | D；action分别权限，不提供force-complete |
| 规划POST M/tasks/{id}/reassign | C,targetUserId,reason | D；关闭旧actor并追加新actor |
| 规划POST M/service-executions/{id}/retry | C,reason | 执行状态；只可重试失败项，外部provider幂等 |
| 规划POST M/instances/{id}/corrections/preview | targetNodeId,expectedRevision,reason | affectedExecutions/tasks,businessEffects,token,expiresAt |
| 规划POST M/instances/{id}/corrections | C,previewToken | D；revision/定义/hash再校验，管理员不改发布图 |

定义接口：GET/POST M/applications，PUT M/applications/{id}使用目标ApplicationInput及expectedRevision；GET/PUT M/applications/{id}/draft返回/保存第8节schema组，保存必须expectedRevision；GET M/applications/{id}/versions和/{versionId}返回版本摘要/冻结定义；GET M/applications/{id}/versions/{versionId}/diff?compareVersionId返回字段/节点差异。POST M/applications/{id}/publish-preview输入draftRevision，返回issues、schema摘要与checksum；POST M/applications/{id}/publish输入commandId,draftRevision,checksum，返回versionId/versionNo。真正发布重验Revision/checksum，preview不能代替后端校验。

路由：GET/POST M/routes、PUT M/routes/{id}使用目标RouteInput与expectedRevision；POST M/routes/resolve-preview输入bizType,variables,orgId?，返回匹配版本/规则摘要/冲突，组织必须在调用者范围；GET M/metadata返回节点与字段能力，POST M/metadata/data-sources/{code}/query只查询注册数据源。权限分为workflow.application.manage/publish、workflow.route.manage、workflow.instance.monitor/intervene，不能用单一“超级管理”动作替代。

## 6. 事务与V1迁移

关键命令：校验身份→定位command并核对hash→同事务锁实例/任务并校验Revision→改任务actor/执行→写event→业务Lifecycle回调→写command结果→Commit。失败全回滚。重放需先验证目标访问权，不因状态已推进就误判新命令重复。

用户已支持测试项目整体重建：默认导出必要样本后生成新目标数据库，安装完整新引擎DDL与确定性种子，不保留V1在途运行。实现时只装一种运行表形状，清除IsV2Task等多代分支。重建前仍核对环境与数据范围，不能把混合CREATE IF NOT EXISTS当作迁移策略。

旧实例仅作测试导出资料，不迁成新引擎运行实例。确需保留的历史以独立归档文件/只读导入存储处理，归档接口为可选项；默认不建设双引擎、legacy map或兼容办理链。OA新业务直接绑定新Runtime，不经过V1 Bridge。

## 7. 实施和验收

批次：单引擎目标DDL与发布→命令幂等/Revision→OA接入→退回重提/会签→CC/Timer→Service可靠执行→运维预览纠偏。

测试：同command并发仅一次、不同payload冲突、未授权actor拒绝、any/all不双推进、终止与批准竞态、退回新尝试不改历史、发布新版本不影响在途、业务回调失败回滚、全局event序号不被误读、默认DbInit只有一种运行表结构。

## 8. 完整目标核心表

以下字段组/约束加上第2节差异构成新目标；表名继续wf_*，目标版本代号不用于建立另一套永久wf_v2表。

| 表 | 目标字段 | U/I/C |
|---|---|---|
| wf_application | A,R,application_code varchar(128),name varchar(150),business_system_code varchar(32),application_type varchar(16),biz_type varchar(128)?,category varchar(64),enabled bool=true,current_version_id uuid? | U(application_code)；dynamic/business；business须注册biz_type |
| wf_application_draft | application_id uuid PK代替id,R,designer_data/data_schema/form_schema/ui_schema/rule_schema/flow_schema/settings jsonb={},updated_by uuid,updated_at timestamptz | 设计器JSON和运行Definition分离；同Revision覆盖保护 |
| wf_application_version | application_id uuid,version_no int,schema_version int,contract_version varchar(64)?,business_contract_snapshot jsonb?,designer_snapshot/data_schema/form_schema/ui_schema/rule_schema/flow_definition/runtime_definition/settings jsonb,checksum varchar(64),published_by uuid,published_at timestamptz | U(application_id,version_no)；发布只追加，checksum规范化后计算 |
| wf_application_route | A,R,org_id uuid?,biz_type varchar(128),application_id uuid,rule_schema jsonb={},priority int=0,enabled bool=true | org_id允许NULL表示全局；I(biz_type,org_id,enabled,priority DESC)；同分重叠发布检查 |
| wf_instance | R,instance_no varchar(40),application_id/application_version_id uuid,business_system_code varchar(32),org_id uuid?,biz_type varchar(128),biz_id varchar(128),purpose varchar(32)=approval,title varchar(200),starter_id uuid,status varchar(32)=running,variables jsonb={},generation int=1,current_summary varchar(500)?,command_id uuid,started_at timestamptz,completed_at/cancelled_at/suspended_at timestamptz?,last_event_sequence bigint=0 | U(instance_no),U(command_id)；活动U(biz_type,biz_id,purpose) WHERE running/returned/suspended |
| wf_execution | R,instance_id uuid,parent_execution_id uuid?,current_node_id varchar(64)?,state varchar(24)=running,branch_key/join_key varchar(128)?,generation int=1,created_at timestamptz,completed_at timestamptz? | I(instance_id,state)；执行令牌不等同业务状态 |
| wf_node_instance | instance_id/execution_id uuid,node_id varchar(64),node_type varchar(32),name varchar(100),attempt_no int=1,status varchar(24)=running,input_snapshot/output_snapshot jsonb?,entered_at timestamptz,completed_at timestamptz? | U(instance_id,execution_id,node_id,attempt_no)；I(instance_id,entered_at,id) |
| wf_task | R,instance_id/node_instance_id uuid,name varchar(100),approval_mode varchar(16),status varchar(24)=pending,field_permissions jsonb,due_at timestamptz?,created_at timestamptz,completed_at timestamptz? | I(instance_id),I(status,due_at)；any/all/sequential；任务Context按冻结字段权限 |
| wf_task_actor | R,task_id/user_id uuid,actor_type varchar(24)=approver,sequence int=1,assignment_no int=1,status varchar(24)=pending,required bool=true,action varchar(24)?,comment varchar(1000)?,delegated_from/transferred_from uuid?,handled_at timestamptz? | U(task_id,user_id,actor_type,sequence,assignment_no)；I(user_id,status,task_id)；from指原actor.id，转办回来仍可追加历史 |
| wf_event | instance_id uuid,sequence bigint由数据库生成,event_type varchar(48),node_instance_id uuid?,operator_user_id uuid?,command_id uuid?,payload jsonb,occurred_at timestamptz | U(sequence)；I(instance_id,sequence)；只追加，实例序列可有间隙 |
| wf_business_link | R,org_id uuid?,biz_type varchar(128),biz_id varchar(128),purpose varchar(32),application_id/application_version_id/instance_id uuid,status varchar(24),created_at timestamptz,completed_at timestamptz? | 活动U(biz_type,biz_id,purpose)；I(instance_id)；biz_id必须全域稳定，不只组织内局部编号 |
| wf_form_record | A,R,application_id/application_version_id uuid,owner_user_id uuid,org_id/department_id uuid?,status varchar(32)=draft,data jsonb={},workflow_instance_id uuid? | I(owner_user_id,status,updated_at),I(application_id,status)；仅dynamic应用 |

补充表wf_command/cc/timer/service_execution按第2节；所有活动唯一索引一并覆盖returned与suspended，不沿用只覆盖running的漏洞。wf_instance与business_link的biz_type/biz_id/purpose定义相同，不能一个64字另一个128字。

目标命令路由为/api/v2/workflow/*；管理为/api/v2/admin/workflow/*；AdminWeb/ExtJS办理本人任务通过管理自服务适配 GET /api/v2/admin/workflow/me/tasks 与 POST /api/v2/admin/workflow/me/tasks/{id}/commands，复用任务用例并校验当前actor。不得因管理员身份获得任意代批权。

目标删除客户端通用Business Start入口：动态申请用POST /api/v2/workflow/form-records/{id}/submit，原生OA/ERP通过自己业务submit调用内部StartBusiness。定义CRUD、publish-preview/publish、version diff、routes/resolve-preview按application/draft/version DTO单独提供，发布要求draftRevision/checksum与调用者权限。

## 9. 并行汇合协调表

- wf_parallel_join：id UUID，instance_id UUID、split_node_instance_id UUID、join_node_key varchar(64)、generation int、expected_count int、arrived_count int=0、state varchar(20)=waiting、branch_snapshot JSONB、revision int=0；U(instance_id,split_node_instance_id,join_node_key,generation)，0<=arrived<=expected。
- wf_parallel_join_arrival：id UUID、join_id UUID、execution_id UUID、arrived_at timestamptz；U(join_id,execution_id)。同事务写arrival并推进计数，达到expected后只有一个命令能waiting→completed并继续执行；重复分支到达不增加计数。退回/纠偏新generation，旧join不复活。
