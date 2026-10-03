# 业务详细开发方案

> 2026-10-03，设计版。范围是主框架、Workflow/OA、内容与商城管理、ERP、School、PartnerPortal、BigScreen、AI Platform；新字段/新表/新接口未实施，不代表已经发布。

## 1. 阅读顺序

| 文件 | 内容 |
|---|---|
| [现有DDL与接口基线索引](现有DDL与接口基线索引.md) | 当前实体、迁移、Controller、权限同步和数据库核对入口；不复制过时快照 |
| [主框架](01-主框架详细方案.md) | 登录上下文、菜单工作区、权限、布局、通知、配置与扩展 |
| [Workflow](02-Workflow详细方案.md) | 定义运行表、企业审批、命令、单引擎重建与发布 |
| [OA](03-OA详细方案.md) | 基础办公、行政资源、协作、公文与V2接入 |
| [内容管理](04-内容管理详细方案.md) | 内容审核、版本、举报处置、批量治理与跨模块索引 |
| [商城管理](05-商城管理详细方案.md) | 商品、库存、支付履约、售后优惠券、账务与运营 |
| [ERP](06-ERP详细方案.md) | 采购来源、收货库存、应付、销售合同预算、制造与图纸 |
| [School](07-School详细方案.md) | 教务、排课选课、成绩、事务、独立审批与师生接口 |
| [制造图纸MES](09-制造图纸MES详细方案.md) | 版本化BOM/工艺、MRP、工单、在线设计、MES执行及指标 |
| [门户与各端UI重建](10-门户与各端UI重建方案.md) | 类bilibili门户、频道与聚合契约、各端布局和草稿推进 |
| [AdminWeb与ExtJS布局](11-AdminWeb与ExtJS布局详细规划.md) | 保留合理壳结构、分端尺寸、页面模板、Grid与实施路线 |
| [Core实施方案](12-Core开发实施方案.md) | 模块边界、平台契约、优化要求、完整链与发布 |
| [WPF实施方案](13-WPF开发实施方案.md) | 原生壳、社交聊天、布局、本地模型与批次 |
| [Electron实施方案](14-Electron开发实施方案.md) | 存量收口、IPC/传输、布局、本地模型与发布 |
| [H5实施方案](15-H5开发实施方案.md) | 移动浏览器导航、内容实时交易、弱网与发布 |
| [UniApp实施方案](16-UniApp开发实施方案.md) | 微信优先、平台适配、真机与多目标验收 |
| [ExtJS实施方案](17-ExtJS开发实施方案.md) | 高密度Grid、采购流程、布局与资源生命周期 |
| [AdminWeb实施方案](18-AdminWeb开发实施方案.md) | 工作区状态、管理业务、表单命令与真实联调 |
| [WPF与Electron现代桌面UI](19-WPF与Electron现代桌面UI方案.md) | 导航轨、分区、浅深色、业务页面、原生适配与交互草稿 |
| [H5与UniApp移动端视觉](20-H5与UniApp移动端视觉规范.md) | 用户参考图、深色蓝色、六类模板、主题迁移与目标平台验收 |
| [PartnerPortal](21-PartnerPortal详细方案.md) | 外部企业身份、供应商RFQ/报价/PO/ASN/发票协作、客户与外协扩展 |
| [BigScreen](22-BigScreen详细方案.md) | 多业务只读实时可视化、经营/供应链/生产驾驶舱、3D制造场景与Kiosk运行 |
| [AI Platform](23-AIPlatform详细方案.md) | 本地模型、Assistant、Tool Calling、RAG、权限、知识、用量审计与后续Agent扩展 |
| [互联网社区扩展](24-互联网社区扩展详细方案.md) | Circle长期社区、Poll公共投票能力及Topic/Feed等互联网生态扩展 |
| [重点扩展实施](25-重点扩展实施方案.md) | 当前真正值得推进的 Feed、Creator、收藏历史、评分媒体库、AI A0-A4、IntegrationHub、DocumentPlatform、CRM/QMS/WMS 及统一实施顺序 |
| [DocumentPlatform](26-DocumentPlatform详细方案.md) | 文档版本、PDF处理，以及单/多文件下载、异步打包、下载缓存、Ticket 与 HTTP Range 断点续传的统一下载中心 |
| [优化要求与实施批次](08-优化要求与实施批次.md) | 已确认结构问题、建议变更、依赖、迁移和验收 |

用户已明确支持整体重做。本组以目标架构为主，现有DDL/接口仅作业务覆盖与迁移参考，不强制兼容旧结构。目标接口统一规划 /api/v2，用户与管理端分离；实施完成后所有测试客户端一次性切换，默认不长期维护双版本。旧专项方案中的业务场景继续保留，结构冲突以本组目标设计为准；未经实现的新设计不能标记为已发布。

## 2. 字段记法

每个新表默认包含 `id uuid PK`，由 `IdGenerator.New()` 创建UUID v7；明确写了其他主键或复合PK时替代默认id。以下字段组仅为文档简写，不要求建继承基类。

- A：`created_by uuid NOT NULL, created_at timestamptz NOT NULL, updated_by uuid NULL, updated_at timestamptz NULL`。
- R：`revision integer NOT NULL DEFAULT 0 CHECK(revision>=0)`，修改用条件更新递增。
- O：`org_id uuid NOT NULL`，由服务端当前组织取值。
- S：`school_id uuid NOT NULL`，由绑定身份与授权解析，不能信任请求中的学校ID。
- 所有未标 `?` 的字段均NOT NULL；`?`表示允许NULL，无默认值时调用端必须提供。`=值`表示数据库默认值。
- `text`用于真实长文本；短字段明确varchar长度；金额decimal映射numeric，数量不能使用float。
- U列写唯一约束/部分唯一索引，I列写查询索引，C列写CHECK与业务跨行校验。没有机械物理外键，跨对象关联校验同属域、组织/学校和状态。
- 明细一般用 `line_no int>0`、U(parent_id,line_no)；历史快照/流水只追加，禁止修改历史金额、审批或执行事实。

新表的默认值/约束以本文记法展开，实施生成完整目标DDL；后续演进再生成独立增量迁移。索引名沿用项目现有uk/ix风格。状态字符串长度明确在每表声明，旧smallint枚举不直接带入目标模型。

## 3. 接口记法

所有新业务JSON响应使用 `success/msg/code/data`，分页使用 `items/totalCount/pageIndex/pageSize`；流和SignalR除外。每表HTTP方法+路径为精确建议；花括号路径变量为UUID，`*`或范围表达式只用于说明路由族，不是实际通配端点。

查询Q：`pageIndex:int>=1,pageSize:int[1,100]=20,keyword?:string,status?:string,from?:DateTimeOffset,to?:DateTimeOffset`；只接收端点明确支持的过滤/排序字段，不能传任意SQL字段名。现有接口沿用当前分页上限，不因文档默认值破坏旧端。

命令C：`commandId:Guid,expectedRevision:int,reason?:string`；创建新对象尚无Revision时只要求commandId。用于本组新增的不可逆业务命令；关键命令不允许前端缺少commandId后由服务端生成来冒充客户端重试幂等。身份、组织、操作者由服务端解析，不允许请求覆盖。

新命令结果D：`{id,revision,status,replayed}`；需要业务额外数据时扩展明确字段。同commandId同规范化请求返回原结果，不同请求返回冲突；幂等重放仍校验当前调用者身份和访问权限。

只有已存在的接口标“现有”，目标接口标“规划”。v1是旧实现对照，目标v2可以调整DTO和状态；切换前各客户端按同一批契约联调，默认不增加长期兼容分支。

HTTP错误遵循 [API规范](../../../Core/docs/API基础约定.md)：既有UserFriendlyException仍403/1300001。新增Revision/幂等冲突建议409/1000003；通过集中异常映射实现，不在客户端各自猜测。状态失败/资源不存在分别按现有规范；不可把已授权主体无权限误归为可刷新401。

## 4. 事务和异步

IUnitOfWork保证单库关键状态、数量/金额、来源关系、历史记录和审批回调同事务。多行先收集ID批量读取；同资源竞争按固定键顺序锁定/条件更新，影响行数不符整体回滚。

关键外部副作用需可靠性时规划持久任务/Outbox，同事务写业务与投递记录；不把HTTP、文件和MQ算进ACID。当前没有需求时不装MQ。外部失败保持可观察的处理中/失败状态，支持重试和人工对账，不吞异常。

## 5. 交付门槛

每批必须交付目标DDL或后续增量、实体/DTO、应用用例、接口/权限、至少一个客户端页面和针对性验收。方案当前只完成设计；实施前验证DbInit空库初始化、重复启动、升级路径、真实角色矩阵、事务/并发和Diff。旧测试数据仅在明确需要导入时验证映射。

## 6. 整体重建决策

- 保留.NET/ABP/SqlSugar/PostgreSQL技术路线和模块化单体；重新设计用例、表、状态与契约，不机械复制旧服务。
- 新目标业务状态统一为小写机器码，varchar长度按表中声明；现有smallint/大写枚举只是旧基线。数据库在目标完整DDL验收后按实施批次重建测试数据，不通过零散ALTER拼出不一致模型。
- 新增和重建接口统一/api/v2；本组列出的/api/v1路径仅表示旧实现对照，新增建议迁到对应v2。用户端工作台、管理治理、公共认证和个人自服务各自隔离。
- 旧数据默认作为可导出测试样本，V1运行实例不迁入新引擎、不长期保留双引擎；确需保留的记录在重建前列出映射和导出方案。
- 表默认UUIDv7、明确类型、Revision、唯一约束、历史快照和审计；不因允许重写引入泛型业务表、通用插件系统或微服务。
- 此授权允许后续重写；本轮只写目标方案，不执行删库、覆盖Secret或清除其他Agent工作。
