# Core 开发实施方案

2026-10-02。后续目标设计；当前运行仍为v1。允许业务整体重建，保持.NET 10、ABP、PostgreSQL、SqlSugar与模块化单体，不提前微服务化。

## 2026-10-18 执行入口

近期任务以 [Core 待开发任务与推进](../../../Core/docs/开发进度/公共/20261018-Core待开发任务与推进.md) 为准，按“客户端真实缺口→业务正确性验收→恢复与容量→发布→条件扩展”串行推进。原文 K1–K5 是目标能力分组，不作为未实现清单；已有源码先复验，不重复搭建。

当前以 v1 为主；Circle/Topic 管理端计数对账源码已有 `/api/v2/admin/circles`、`/api/v2/admin/topics`，应按具体 Controller 登记，不能全仓改 URL。Blog 评论治理缺状态完整链，ERP Budget 已有基础用例但缺 adjust；OA 台账借出状态本轮先行。各项的负责人、文件范围、前置和退出条件见任务清单。

## 当前基线与边界

framework承担跨业务基础设施，modules拥有实体、规则和用例，hosts只组合模块与HTTP管道。当前认证、System、社区交易、Workflow/OA、ERP/School已有源码；先核验实际端点、表和业务链，不能依据旧说明把工程当空壳。

每批交付一条完整链：DDL/增量、实体DTO、用例、用户/管理API、权限、至少一个消费端及回归。禁止先建完所有表再补接口。

| 领域 | 所有权 | 扩展边界 |
|---|---|---|
| Identity/System | 用户设备会话、任职上下文、角色数据范围、菜单布局、通知配置 | clientCode/业务系统/组织分开；新客户端不复制认证 |
| Content/Social/Chat | 发布审核、关系、会话成员和消息可见性 | 各内容域拥有结构；聚合索引只保留引用摘要 |
| Workflow/OA | 单引擎版本/实例任务轨迹，OA拥有申请事实 | 发布定义不可变；业务绑定显式注册，禁止数据库脚本任意执行 |
| Mall | 商品库存预占、订单支付履约售后 | 支付渠道可扩展，核心状态金额仍由Core裁决 |
| ERP | 来源额度、采购库存应付、销售预算制造 | 头/明细/关系/流水分开；历史快照不随资料改变 |
| School | 学期学籍、教务选课成绩、师生事务 | schoolId和orgId不同；独立校级审批与授权 |
| File/Integration | 文件访问、传输、外部回调 | 真实可靠投递需求出现再上Outbox/Worker，不提前装MQ |

Domain可共享，用户与管理Contracts/Application/HttpApi分离。WPF/Electron消费用户用例，不接admin。禁止万能业务表、Repository套娃和空壳项目。

## 数据与接口设计

逐表字段/类型/索引/状态直接使用[主框架](01-主框架详细方案.md)、[Workflow](02-Workflow详细方案.md)、[OA](03-OA详细方案.md)、[内容](04-内容管理详细方案.md)、[商城](05-商城管理详细方案.md)、[ERP](06-ERP详细方案.md)、[School](07-School详细方案.md)、[制造](09-制造图纸MES详细方案.md)，不创建同义模型。

先实施sys_user_session/sys_refresh_token和sys_command_receipt。目标UUIDv7、revision、审计及数据范围按具体表展开；流水/历史只追加。权限同时校验操作与对象范围，不依赖隐藏菜单。

| 契约 | 输入输出 | 状态 |
|---|---|---|
| POST /api/v1/auth/login、/api/v1/auth/refresh | 当前登录/轮换DTO，401按现有协议恢复 | 已有，当前预览沿用 |
| GET /api/v1/chat/sessions | 当前成员会话；分页未读字段按实际DTO | 已有 |
| GET /api/v1/disk/entries/page | 当前用户目录分页，文件内容单独授权 | 已有 |
| POST /api/v2/auth/login | account,password,clientCode,deviceKey → Token对/user/sessionId | 规划 |
| GET /api/v2/system/me/sessions | 本人设备摘要，不返回Token/Hash | 规划 |
| POST /api/v2/system/me/sessions/{id}/revoke | commandId → revoked，本人指定设备 | 规划 |
| 各域目标命令 | commandId,expectedRevision,业务字段 → id,revision,status,replayed | 规划，路径按各域接口表 |

目标v2在隔离测试库验证完整DDL和客户端后一次性切换；不现在删掉可预览的v1，不长期双版本。需要保留样本时先列出导出映射；本次启动不执行数据库重建。

## 优化要求

1. 包络、404/401/403、验证错误、traceId集中一致；目标Revision/幂等冲突集中映射409。已修匿名详情500作为回归，不重复报同一Bug。
2. 会话轮换、设备撤销和上下文切换验证竞争；客户端切换后旧请求不能回填。
3. 作者/关系/权限批量查询，避免N+1；先验证SQL和索引再缓存。缓存键包含正确身份范围。
4. 库存金额额度任务使用条件更新/必要锁+IUnitOfWork；业务状态、流水、命令结果、回调同事务一致。
5. 批量操作明确原子或逐项结果；大文件流式处理，查询上限和排序白名单处理真实边界。

## 实施批次

| 批次 | 交付 | 验收 |
|---|---|---|
| K0 当前运行 | Build、Host健康、数据库连接、匿名内容与各端入口 | 不重建库；真实GET与客户端启动 |
| K1 平台 | 会话/撤销、上下文权限、错误、目标DDL | 两角色组织设备；刷新竞争、撤权生效、新库升级库 |
| K2 桌面契约 | Social/Chat历史实时、通知文件授权 | WPF联系人和Electron双账号；重连补历史、未读一致 |
| K3 关键业务 | 单Workflow、OA申请、ERP采购收货库存应付、Mall交易 | 重复命令、并发额度、驳回取消、支付回调/回滚 |
| K4 企业学校 | 销售预算、教务事务、制造图纸MES | 越权、排课冲突、执行快照与报工防重 |
| K5 运行发布 | 恢复备份、必要后台任务、监控性能 | 实际恢复演练、慢查询证据、可回退发布 |

近期K0/K1/K2优先；其他依赖见[实施批次](08-优化要求与实施批次.md)。每批更新规范、进度和交流记录。

## 跨端交付边界

| 消费端 | 近期Core交付 | 不能混用 |
|---|---|---|
| H5/UniApp | 推荐详情/可见性、会话刷新、Chat补历史、订单与文件用户链 | 禁止调用admin治理、库存调账、学校档案维护 |
| WPF/Electron | 同用户DTO；设备会话、传输授权、重连同步 | 不因桌面可访问文件而绕过业务权限 |
| AdminWeb/ExtJS | 工作区菜单、管理详情动作、Grid权限；四单来源与审批 | 同逻辑菜单/业务权限；组件和布局按端不同 |

认证入口（internal/auth两步、auth/me/refresh）是管理端既有专用认证例外；后台业务与偏好继续使用admin路由。禁止为了接OA待办而长期让后台调用用户Controller，按实际身份提供管理自服务用例。新增API只有不兼容才升级；目标全量v2由已确认重建批次统一切换，小兼容修复继续v1。

## 查询、命令和错误契约

以下均为目标，当前v1 PageResult与特殊404保持[API规范](../../../Core/docs/API基础约定.md)事实。

| 目标场景 | DTO设计 | 服务端规则 |
|---|---|---|
| 后台分页 | pageIndex>=1,pageSize默认20且<=200,keyword?,sortKey?,descending? → items,totalCount,pageIndex,pageSize | sortKey白名单；分页前应用权限/组织过滤；稳定追加id排序 |
| 内容/消息游标 | cursor?,limit默认20且<=100,filter → items,nextCursor?,hasMore | cursor绑定查询/身份范围/稳定排序，不接受客户端伪造SQL；查询变更丢弃旧游标 |
| 管理详情 | id,revision,status,allowedActions:string[],editableFields:string[],业务字段 | 能力为当前对象/身份计算；字段读取白名单，不能只把秘密列设hidden |
| 关键命令 | commandId:uuid,expectedRevision:int,业务payload → id,revision,status,replayed | request_hash采用规范化业务输入；同ID不同输入409，成功结果同事务保存 |
| 批量命令 | commandId,items[{id,expectedRevision,...}] → results[{id,success,code,msg,revision?}] | 用例固定原子或逐项模式并写入契约，不由客户端随意改变 |
| 字段校验 | code,msg,data={errors:[{path,message,ruleCode}]} | path可定位lines[index].quantity或稳定行ID；规划统一错误扩展，不当已实现 |

金额与数量在目标DTO中用规范化十进制字符串，如amount="12.30"、quantity="2.000"；数据库numeric精度按各表设计，域内decimal计算。当前v1数值不在本轮静默改类型；目标切换同步所有客户端。时点ISO8601带UTC偏移，业务日期YYYY-MM-DD，学校上课时间按学校时区解释。

命令回放前仍检查操作者、组织/学校、目标对象范围；不能仅凭commandId取出他人结果。业务事务回滚不留下“成功”收据；提交成功但响应丢失可按原ID安全重试，处理中返回明确冲突/稍后查询，不抢执行第二次。刷新Token轮换按会话条件更新；同Token重用与合法并发需明确策略，两种情况不能靠客户端队列完全解决。

403为无权限或当前v1业务拒绝；目标将版本/额度/状态冲突映射409，429可含Retry-After。403/404不可触发刷新，401才恢复会话。不通过200+失败包络伪装HTTP权限成功；客户端仍防止解包success=false为成功。

## 数据模型细化与按需任务

基础身份、角色范围、会话、命令表以01为唯一模型；业务头/明细/关联/流水以02–09为准。实施前产出字段映射、完整建库DDL、增量脚本与Seed清单，明确废弃表；本轮不执行。索引按实际过滤/排序验证EXPLAIN，不能每字段建索引。

Grid继续sys_grid_layout等现有布局表，不建立另一份前端列元数据库。配置偏好按01的白名单/版本规则，组织与School授权不是自动多租户；不能对所有公开内容机械追加org_id。

出现真实长耗时导入导出后才增加以下目标表。继承本组UUID/A/R记法，只写必要列，任务不是可执行任意SQL/脚本的通用调度平台。

| 目标表 | 字段与约束 | 索引/用途 |
|---|---|---|
| sys_data_task | A,R,kind varchar(16),resource_code varchar(64),user_id uuid,org_id uuid?,school_id uuid?,command_id uuid,request_hash varchar(64),filter_snapshot jsonb,status varchar(20)=queued,total_count int?,processed_count int=0,result_file_id uuid?,error_code varchar(64)?,expires_at timestamptz?,started_at/finished_at timestamptz? | U(user_id,command_id)；I(user_id,created_at),I(status,created_at)；C kind∈import/export，计数>=0；状态queued/running/succeeded/failed/cancelled |
| sys_data_task_error | task_id uuid,row_no int?,object_key varchar(128)?,field_path varchar(200)?,code varchar(64),message varchar(500),created_at timestamptz | I(task_id,row_no)；只存必要脱敏错误；任务清理时批量清理 |

导出worker执行时再次校验任务归属和当前权限，完成文件下载也重新校验；撤权后的任务不能凭旧过滤快照导出。不能直接接收layoutJson为列权限来源。导入预检不写业务，确认逐项或原子模式按域设计；预检后状态变化仍在写入时校验。

| 规划API | 输入 → 输出 | 授权/状态 |
|---|---|---|
| POST /api/v2/admin/system/data-tasks | commandId,kind,resourceCode,filter或inputFileId → taskId,status | 注册资源的export/import权限及字段范围；输入文件必须本人可用 |
| GET /api/v2/admin/system/data-tasks/{id} | 无 → status,totalCount?,processedCount,resultFileId?,errorSummary? | 本人或明确治理授权；不能暴露他人筛选与错误 |
| POST /api/v2/admin/system/data-tasks/{id}/cancel | commandId,expectedRevision → status,revision | 只取消可取消阶段；已提交批次不伪造回滚 |
| GET /api/v2/admin/system/data-tasks/{id}/errors | pageIndex,pageSize → PageResult错误项 | 同任务范围，不返回堆栈或原始敏感行 |

该阶段可先用既有后台能力执行注册任务，再根据恢复/可靠性需求确定Worker；不能因新文档提前加入MQ或第二个任务框架。

## 文件与实时契约

文件元数据与业务挂载分开：Storage拥有字节/媒体类型/校验，Disk或业务拥有可见性、容量和分享权限。上传后挂载必须验证上传者、文件用途、状态与配额；失败挂载的孤儿对象按明确保留策略回收，不在事务内假定文件系统可以回滚。

大文件确需续传后才规划下表，不在普通小附件阶段建空壳。

| 目标表 | 字段与约束 | 索引 |
|---|---|---|
| storage_upload_session | id uuid PK,user_id uuid,purpose varchar(64),total_bytes bigint>0,uploaded_bytes bigint=0,status varchar(20)=open,expires_at/created_at timestamptz,result_file_id uuid?,revision int=0 | I(user_id,status,expires_at)；C 0<=uploaded_bytes<=total_bytes；status=open/completing/completed/expired/cancelled |
| storage_upload_part | session_id uuid,part_no int>0,byte_count bigint>0,checksum varchar(64),storage_key varchar(500),created_at timestamptz | PK(session_id,part_no)；存储键由服务端生成，禁止客户端传任意本地路径 |

规划POST /api/v2/storage/upload-sessions输入purpose,totalBytes,checksum?，返回sessionId,partSize,expiresAt；PUT /{id}/parts/{partNo}上传原始字节并提交校验值，重复相同分片返回已存结果、内容不同409；POST /{id}/complete输入commandId,expectedRevision返回fileId；DELETE /{id}取消未完成会话。GET /{id}只返回本人已接收分片摘要，便于恢复。

分片路径均挂在/api/v2/storage/upload-sessions下；原始字节不套JSON请求，成功元数据仍用包络。分片去重、总量/整体校验、完成锁和挂载归属必须同时实现，不能只增加进度字段。现有下载Range与上传能力分别核验，不能从支持Range推导上传可续传。

Chat实时通知和数据库历史统一消息ID；目标增加每会话单调序号时必须由服务端事务分配，历史表及索引U(session_id,sequence)同步迁移。规划GET /api/v2/chat/sessions/{id}/messages?afterSequence=&limit=补历史；返回items,nextSequence,hasMore，先校验当前成员与可见区间。事件目标含sessionId,messageId,sequence,eventType,occurredAt；旧版Hub载荷不得静默替换。

已读位置条件更新，只前进并裁剪至该用户可见消息；撤回更新消息事实/版本，历史补拉能恢复撤回状态。客户端断线、后台暂停、重复事件、乱序和退出不靠Hub连接“恰好可靠”解决。一般内容通知沿用实际需求，不为每域搭建事件总线。

## 可执行交付清单

1. K1先完成会话与上下文：两用户两组织、过期/撤销/轮换竞争、非法菜单/列和切组织迟到响应。输出DDL/契约/角色Seed与两端真实页面。
2. K2交付内容可见性和Chat完整链：匿名/本人/好友/屏蔽、真实404、双账号历史/撤回/重连；H5与UniApp各验真实平台，桌面实时单独验。
3. K3选采购请购→PO→收货→库存→应付以及商城下单→支付→履约；每条先有样本数据再验并发重复命令/回滚。支付测试数据标测试渠道，不能把空列表当完成。
4. K4选School开课→选课→成绩与制造固定版工单→报工；范围、冲突、版本与流水事实验收。高级流程运维只在真实用例后开放。
5. K5任务/上传续传按真实体量启用；Build、模块验证、迁移新库/升级库、备份恢复与发布回退各有证据。延迟目标以测量基线/数据规模定义，不编造现有性能结论。

每批记录“源码完成/契约桩通过/真实Host通过/目标设备通过”四类状态，后两项未验不得勾全部完成。前端接口缺口写定向交流与最小DTO建议，Core先对齐再变更；不让四端长期堆各自兼容分支。
