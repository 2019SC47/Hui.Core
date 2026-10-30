# 查询参数空值约定

> 2026-10-24新增源码接口：[CRM与QMS首期接入](CRM与QMS首期接入.md)、[Partner供应商PO读侧](Partner供应商采购订单接口.md)。宿主装配/编译和目标库、真实JWT、客户端页面验收分开记录。

- 可选查询参数不参与筛选时，客户端应直接省略该参数。
- `?groupId=`、`?status=` 这类空字符串不作为合法的 `Guid?`、`bool?`、数值或枚举输入；客户端不要依赖框架把空串自动解释为 `null`。
- 字符串搜索参数可以省略；服务端收到空白字符串时是否忽略，以具体接口实现为准。

## 用户姓名与显示名解析约定

为保证跨客户端（AdminWeb / ExtJS / Web / H5 / UniApp）人名回显的一致性并彻底杜绝空串空白项，统一以下解析口径：

1. **管理端（`/api/v1/admin/**` 及 ExtJS / AdminWeb 后台）**：
   - 面向责任归属、风控审计与业务协同，统一采用**真实姓名优先**口径。
   - 解析退化链：`真实姓名(Name) -> 昵称(Nickname) -> 登录名(LoginName) -> 账号(Account)`。
   - 判空语义：逐级进行非空白字符校验（`!string.IsNullOrWhiteSpace(...)` / `String(v || '').trim()`），杜绝空字符串导致的列表整列空白。
2. **用户端（前台社区、博客、论坛、文学、素材等）**：
   - 面向社区交流与用户隐私保护，统一采用**昵称优先**口径。
   - 解析退化链：`昵称(Nickname) -> 真实姓名(Name) -> 登录名(LoginName) -> 账号(Account)`。
   - 判空语义：同样逐级进行非空白字符校验。

已按管理端链条改写作者/用户展示名的接口：Blog 文章、Forum 主题、Space 动态、Social 好友与申请、Literature 作品、Feedback 列表与详情、CreativeAsset 拥有者、Video 作品/评论/弹幕、Podcast 专辑、Chat 消息发送人与会话拥有者、OA 会议的组织者/成员/处置操作人、OA 请假/出差/加班/报销申请人、Workflow 设计器用户回显、School 学籍异动的创建人与审核人、School 资助操作人、School 奖惩的创建人与操作人。分页列表先按 SQL 投影，再按本页用户 Id 批量回填。学生主数据姓名（含毕业资格里的学生姓名），以及 OA 用车、物资、印章上的员工主数据姓名，不是这套用户显示链，仍用原字段。用户端投影本轮没有改。

## 统一待办 WorkItem

个人待办使用可重建的统一投影查询，不建立第二套业务状态机。`sys_work_item / sys_work_item_assignment` 只保存查询所需的派生数据；Workflow、OA、ERP、School 等来源业务表仍是唯一事实源，审批、完成、确认等动作仍调用来源业务命令。

接口：

```text
GET /api/v1/work-items/pending
GET /api/v1/work-items/summary
POST /api/v1/work-items/{id}/claim
POST /api/v1/work-items/{id}/release
```

`pending` 查询参数沿用 `PageRequest`，并支持 `source / kind / businessSystemCode / claimState / keyword`。`claimState=unclaimed` 只查当前用户有资格领取的公共池事项，`claimState=mine` 只查当前用户已领取事项。`summary` 使用相同筛选维度，返回总数、逾期数和按 kind 分组的数量，用于首页或角标，不为计数拉取完整列表。

当前来源：

- `source=workflow, kind=approval`：Workflow V2 当前用户待审批任务。
- `source=oa-task, kind=task`：OA 项目协同中明确指派给当前用户的未完成任务。
- `source=erp-purchase-request-sourcing, kind=task`：已审批且仍有未采购数量的 ERP 请购，进入当前组织采购员公共池，领取后由领取人处理。

统一返回 `WorkItemDto`。`id` 是统一投影记录主键，`sourceItemId` 是来源任务主键，业务命令必须使用 `sourceItemId`。同一 `bizType + bizId` 可以同时产生多个 WorkItem；投影唯一定位使用 `source + sourceItemId`。

核心字段包括 `source / sourceItemId / kind / businessSystemCode / requiredPermissionCode / bizType / bizId / contextType / contextId / contextCode / contextName / title / actionLabel / actions / priority / revision / assignmentType / handleMode / isClaimed / claimedByMe / canClaim / canRelease / claimedAt / dueAt / createdAt / isOverdue`。`requiredPermissionCode` 是 WorkItem 级来源入口权限；管理员继续按现有超级权限语义放行。

`actions` 是跨客户端的稳定语义契约，不返回前端 URL 或业务 HTTP 地址。动作码使用命名空间，例如 `workitem.claim / workitem.release / workflow.task.open / workflow.approve / workflow.reject / oa.task.complete / erp.purchase.request.open`。每个动作包含 `behavior=command|navigate / isPrimary / requiredPermissionCode? / eligible / enabled / requiresClaim / disabledReason?`。`eligible` 表示当前用户是否具备该动作的资格；`enabled` 表示当前时刻是否满足领取等前置条件。 `canClaim` 与 `workitem.claim` 的资格和可用状态同时考虑当前用户的可领取 Assignment、来源入口权限及至少一个有资格的来源动作；无来源动作或无动作资格时不可领取，并返回 `disabledReason`。来源动作暂时 `enabled=false` 不等于失去 `eligible`，仍沿用领取接口的既有资格规则。复杂业务可以在同一个 WorkItem 上挂不同权限动作，服务端按当前用户权限计算动作可用性，客户端只维护薄 Action Registry，不按 `source` 猜业务权限。

Assignment 第一批支持：

- `user`：直接指派用户。
- `role`：按当前启用系统角色动态判断可处理人，不为每个角色成员复制 WorkItem。
- `fixed-role`：按平台固定业务角色判断，例如 ERP `PURCHASER`。固定业务角色与可编辑系统角色分开，系统角色通过 `sys_role_fixed_role` 绑定后取得该业务身份。

处理模式：

- `dedicated`：明确处理人。
- `shared-any`：多人共享处理资格，任一来源业务命令成功后关闭该 WorkItem。
- `claimable`：候选用户先共享看到公共池事项。领取使用 `POST /claim`，同一 WorkItem 只允许一个当前领取人；领取后其他候选人不再看到，领取人可用 `POST /release` 释放回公共池。

领取状态保存在 `sys_work_item.claimed_by / claimed_at`，不放在 Assignment 上。Assignment 只表达“谁有资格领取”，因此同一 WorkItem 同时存在多个角色候选时也只有一个全局领取状态。领取和释放使用数据库条件更新保证并发唯一；重复领取自己和重复释放按幂等处理，不另建第二套命令流水。

`claimable` 来源未领取时，`actions` 返回可执行的 `workitem.claim`，同时返回 `enabled=false / requiresClaim=true` 的后续来源动作。客户端因此能在领取前判断自己是否支持领取后的实际业务处理；不支持的客户端不能把用户先领进死胡同。领取后，符合资格的来源动作变为可执行，并追加 `workitem.release`。如果来源业务权限被撤销，或领取人已经不再满足原候选 Assignment，WorkItem 仍允许领取人看到以便释放，但来源动作变为 `eligible/enabled=false`，避免僵尸领取。

`claim` 接口本身也会重新校验候选 Assignment、WorkItem 来源权限和动作级权限，并要求领取后至少存在一个 `eligible` 的来源业务动作。客户端能力门禁只是体验层；用户没有来源业务处理资格时，不能通过旧客户端或直接调用 API 抢占公共任务。

角色或共享待办的最终权限、Revision、幂等和并发裁决仍由来源业务命令负责。WorkItem 只做查询前置过滤，不是权限安全边界，也不充当业务锁。

来源写命令优先在同一数据库事务内同步更新投影。`work-item-reconcile` Quartz 任务每 30 分钟按来源事实校准开放投影，修复漏写、异常中断和历史数据；它不是正常写入链路。校准只处理当前开放事实，来源内部使用批量查询/批量写入，不按业务行循环访问数据库。校准带观察时间，最终关闭也再次校验 `UpdatedAt`，不能用旧快照覆盖校准开始后刚完成、刚领取或刚更新的在线投影。正常来源刷新不写 claim 列；只有已关闭 WorkItem 再次开放或来源不再是 claimable 时才清空旧领取状态。

只有能明确解析当前处理用户或角色的业务才进入待办。仅有“待确认”状态、但没有负责人或角色解析规则的业务不能伪造成所有人的个人任务。

“必须行动才能结束”的事项进入 WorkItem；已阅、抄送、普通提醒进入 Notification，不混入待办数量。

# API 基础约定

2026-10-20 用户端会议增量：`GET /api/v1/oa/meetings`和详情增加 `organizerName`，详情members增加 `userName`。按用户端 `ForPublic` 昵称优先口径一次批查；停用账号保留历史回显，已删除账号返回null，不扩大会议可见性。UniAppWork成员直接使用内联字段，不额外调用users/batch。日程 `scheduleType` 为必填自由分类文本，最多30字符，默认WORK，保存Trim并转大写，不是固定枚举；`attendanceStatus`目前为预留字段，没有签到接口。见[会议与日程进度](开发进度/公共/20261020-用户端会议姓名与日程类型.md)。

2026-10-20 公文传阅通知：管理端发起传阅时，在同一数据库事务内批量写入点对点系统通知，`bizType=oa.circulation`、`bizId=传阅ID`，标题为「公文待签收」、content为传阅标题，不复制公文正文；沿NotificationService现有规则跳过操作者本人。UniAppWork落点为 `/pages/oa/circulation?id={传阅ID}`，详情仍仅当前组织接收人可读。通知已读与公文签收互不替代。完成通知及逾期提醒未实现；发起接口没有commandId，本次不新增请求级幂等语义。见[本批进度](开发进度/公共/20261020-公文传阅发起通知.md)。


2026-10-20 OA 办理人增量：管理端用印申请列表与详情增加 `usedByName`；访客列表增加 `arrivedByUserId / arrivedByName / leftByUserId / leftByName`。名称按 `ForAdmin` 链批量回填，停用用户仍可回显，用户已删除或未办理时名称为 null，不改变原员工关联和分页规则。同组织跨用印申请复用 `commandId` 返回业务错误，数据库唯一索引竞争也使用相同语义；同申请重复命令仍可重放。seed124仅恢复AdminWeb六个已落地ERP基础资料菜单的可见/启用状态，沿用原权限，不增加角色授权。详见[本批进度](开发进度/公共/20261020-OA办理人与ERP基础资料菜单.md)。

2026-10-18 管理菜单权限对齐：AdminWeb使用`system_code=admin`，ExtJS使用`extjs`；相同逻辑菜单码可拥有各端独立component。OA公文页权限为`oa.official-document`，印章/用品/证照/资产/车辆/访客分别为`oa.seal.manage / oa.supply.manage / oa.certificate.manage / oa.asset.manage / oa.vehicle.manage / oa.visitor.manage`，菜单短码不等于接口权限。公文签发/归档、用印执行、用品补库/发放、车辆调度继续独立动作授权。seed122对齐菜单、按钮和旧缺省API映射，保留自定义API权限；运行时同步为新端点提供对应默认值。seed123为商城物流页复用`mall.manage`。脚本存在不代表目标库已应用，见[任务与验证](开发进度/公共/20261018-Core待开发任务与推进.md)。

2026-10-18 OA 台账增量：`GET /api/v1/admin/oa/assets` 与 `GET /api/v1/admin/oa/certificates` 的每条列表记录增加布尔 `isOnLoan`，表示当前组织内该资源存在 `execution_status=BORROWED` 借用事实。无记录、待办理或仅有归还历史返回 false；不改变现有分页与权限码。客户端可据此限制借出期间停用/更换保管人的交互，保存时仍由服务端重新校验。见[本轮任务与验证](开发进度/公共/20261018-Core待开发任务与推进.md)。

AI采购业务增量：`POST /api/v1/admin/erp/purchase-orders/{id}/assistant`，当前采购权限和组织员工身份实时复验，仅本地模型；返回参考解释与裁剪事实/来源Revision。固定只读工具，不接受客户端业务上下文，不保存会话。输入、错误、日志和验收范围见[采购助手接口](AI采购助手接口.md)。运行Host尚未部署。

AI角色聊天增量：Chat.Admin以`system.user.ai.configure`配置指定账号人设；用户端`/api/v1/chat/sessions/{sessionId}/ai`提供状态、本地模型切换与失败重试。普通消息增加AI标识和实际模型，持久任务复用聊天事务/通知。私聊仅本地，见[AI角色聊天接口](AI角色聊天接口.md)。运行Host尚未部署。

AI Platform：要求登录的 `GET /api/v2/ai/models`、`GET /api/v2/ai/models/state`、`POST /api/v2/ai/chat` 与 `/chat:stream` 使用数据库中的 Provider / Model / Route 治理目录；管理员在 `/api/v2/admin/ai` 在线维护 Provider、模型、逻辑路由、Prompt、Assistant，并查询 Usage/Audit。正式 Host 下一次模型解析即读取新配置，无需重启。Cloud Provider 只允许 PUBLIC 自由文本并要求逐次外发同意；ERP采购助手和Chat AI私聊强制本地。独立 Conversation、通用 Tool Runtime、RAG 尚未完成。完整输入边界、Secret 和部署口径见 [AI 模块说明](../modules/AI/README.md)。

用户管理批量：新增POST /api/v1/admin/system/users/batch-enable与batch-delete，独立system.user.batch-enable/system.user.batch-delete，ids原始数组最多500。去重后返回实际变化/已启用/缺失计数；注销用户不能批量复活，删除含本人或有效固定ADMINISTRATOR身份整批拒绝，单条保存/删除共享保护和必要行锁。详见[用户批量操作](用户批量操作接口.md)。58项真实隔离数据库检查通过，运行Host与seed104尚未发布。

用户所见即所得导出：新增POST /api/v1/admin/system/users/export，独立system.user.export，原始xlsx文件流；同权限GET /api/v1/admin/system/users/export-schema提供可导出列描述。布局、查询排序、日期格式、5000行上限及部署状态见[接口文档](用户所见即所得导出接口.md)，复用已有DTO/Service的方法见[通用接入](通用导出接入.md)。此版源码已验证，运行Host与seed084尚未更新。

OA会议管理读取：现有`/api/v1/admin/oa/meetings`列表/详情增加`organizerName / roomName`，详情`memberNames`与`memberIds`逐项对应，处置记录增加`operatorName`。未知关联为null，禁用对象保留名称；姓名空白时用登录名。列表成员数组仍为空，成员明细只在详情读取。服务端批量补名，客户端不依赖用户候选全集解释历史记录；路由、权限和取消契约不变。

登录日志连续读取：新增`GET /api/v1/admin/system/login-logs/stream`，沿用`system.login-log`权限和现有用户/账号/平台/成功状态/时间过滤，limit默认50、1～200，cursor最多2048字符；data返回items/hasMore/nextCursor，不返回totalCount。旧分页保留，两入口统一trim、UTC时间与长度校验，按createdAt/id倒序。游标绑定viewer和规范化过滤，切换查询必须丢弃；它是无签名续读位置，不是授权凭据或数据库固定快照。日志无OrgId，维持全局安全日志权限边界，不推断历史组织。120迁移提供全局/用户复合索引，DbInit已登记，正式库未执行。

School 资助增量：奖学金/资助项目与本人申请，共19个端点（2026-10-05新增管理端项目Options）。表结构、路由、DTO、状态、额度并发及权限见 [School奖学金资助接口](School奖学金资助接口.md)。084与seed044已登记，正式库尚未升级。

School 最新增量：学生奖惩管理与本人奖惩/学籍异动查询，共13个端点。路由、输入、DTO、状态、权限与版本/幂等规则见[School学生事务接口](School奖惩与学生事务接口.md)。080与seed041只完成登记，正式库未升级，不能把隔离测试通过当发布完成。

> 目标设计补充（2026-10-02）：[业务详细方案](../../docs/设计/详细方案/README.md)规划整体重建后的/api/v2契约，采用同一JSON包络、显式命令幂等与Revision、用户/管理端分离。新冲突映射及门户游标分页均为待实现设计；本文件现有v1路由和异常行为仍是当前运行事实，不能仅凭新方案认定已切换。

## 版本

跨端目标分页/游标、十进制字符串、命令回放、字段错误、导出任务、上传续传及Chat补历史见[Core实施方案](../../docs/设计/详细方案/12-Core开发实施方案.md)。均为待实施v2契约，当前v1字段类型/特殊404不在文档任务中改变。

公开 HTTP API 使用 URL 版本号：

```text
/api/v1/...
```

当前默认版本为 `v1`。

- 版本只属于 HttpApi 暴露层，不进入 Domain。
- ApplicationService 不为了版本复制业务逻辑。
- 只有出现不兼容修改时才增加 `v2`。
- 小字段增加、兼容性增强继续留在当前版本。
- 不同时支持 Header / QueryString 等多套版本读取方式。

System 模块的 ABP Conventional Controller 当前统一配置为 `v1`，因此自动接口路径从 `/api/app/...` 调整为 `/api/v1/...`。

本地演示 Seed 的静态图片由 Core Host 公开提供：

```text
/api/v1/seed-assets/...
```

数据库只保存以上站内相对地址，不写死 Core 域名或端口。Web / H5 同源或代理环境可直接使用；UniApp / Electron 等独立客户端按自己的 Core Host 补全绝对地址。旧 `/seed-assets/...` 仅保留兼容，不再作为 Seed 数据写入口径。

## 返回

Application Service 继续返回 DTO / `PageResult<T>`；HttpApi Controller 统一继承 `BaseApiController`，显式返回 `ApiResponse<T>`：

```json
{
  "success": true,
  "msg": "success",
  "code": 0,
  "data": {}
}
```

失败统一为：

```json
{
  "success": false,
  "msg": "用户可读错误信息",
  "code": 1000001,
  "data": null
}
```

`success` 只表示业务是否成功；`code=0` 永远表示成功。`ApiResponse<T>` 只存在于 HttpApi 暴露层，不写进 Domain / Application 接口签名，也不通过 ResultFilter 隐式改写 Action 返回值。

分页统一返回 `PageResult<T>`，JSON 字段为：

```text
items
totalCount
pageIndex
pageSize
```

不要使用 `total` 作为分页总数字段。客户端以 `totalCount` 为准。

分页对象直接放在 `data` 内，不再套第二层分页模型。

文件下载、Storage content、HTTP Range、流式响应、SignalR、Health、Swagger 等非业务 JSON 响应不参与统一包装。文件类 Controller 可以继续直接返回 `IActionResult / FileResult`。

客户端只在公共请求层解包一次 `data`，不逐页面写 `res.data.data`。ExtJS 的 store 不使用全局 reader 覆写，直接由页面 reader 的点号路径进入包络：`rootProperty:'data.items'`、`totalProperty:'data.totalCount'`。同一次取数只保留两个解包点：非 store 调用在 `Hui.util.Api.send` 取 `body.data`，列表由页面 reader 直取。两层同时存在会把列表读成 0 行。

## TraceId

每个响应返回 `X-Trace-Id`。

出现错误时，前端可将该值带给后端定位日志。

## CORS

允许来源通过 Host 的 `Cors:Origins` 配置。

当前默认来源：

- `http://localhost:5173`：Web 开发。
- `http://localhost:3000`、`http://localhost:5174`、`http://localhost:5175`、`http://localhost:5183`：AdminWeb、H5、UniApp H5、Electron开发（Development显式配置）。
- `http://localhost:1841`：ExtJS 开发（仅 Development 配置）。
- `aster://app`：Electron 打包态渲染进程（自定义协议加载 dist，origin 固定）。

浏览器客户端可走开发代理或配置中的明确来源。WPF原生HttpClient不受浏览器CORS限制；Electron打包态必须放行实际 origin。

不在代码中使用 `AllowAnyOrigin + AllowCredentials`。

Host 已通过 `WithExposedHeaders("X-Trace-Id")` 暴露 TraceId 响应头，跨域客户端（如 ExtJS 的开发端口）可以在脚本里读取；只暴露这一个头，不使用 `ExposeAll`。前端不为 TraceId 做本地兜底生成。

## Health

当前主 Host 提供：

`GET /health/live`

只检查进程是否存活。

`GET /health/ready`

检查当前必要依赖是否可用。当前包含 PostgreSQL；当缓存 Provider 为 Redis 时，同时检查 Redis。

## 异常

未处理异常统一由 Host 中间件记录日志并返回统一 `ApiResponse` 错误结构，HTTP 状态码仍按真实语义返回。

`ApiController` 模型校验失败的 400 已收口到同一包络：`code=1000001`、`msg` 固定为「请求参数错误。」。

Application / Domain 抛出的 `UserFriendlyException` 已收口到同一包络：HTTP 403、`code=1300001`、`msg` 为业务文案（如「登录名已存在。」）。ABP 的 `{"error":{...}}` 形状不再出现，客户端读业务错误文案统一取 `msg`，可以删除按 `error.message` 兜底的兼容分支。

生产响应不返回堆栈、数据库异常或连接信息。`X-Trace-Id` 保留在 Header，用于和服务端日志关联，不塞进 Body。

第一版稳定错误码：`0` 成功；`1000001` 参数错误；`1000002` 资源不存在；`1000003` 冲突；`1000004` 请求过于频繁；`1100001` 未登录；`1100002` Token 过期/登录失效；`1200001` 无权限；`1300001` 业务规则未通过；`1400001` Storage 文件不存在；`1400002` Storage 文件过大；`1900001` 系统内部错误。

客户端继续根据 HTTP status 处理 401 刷新、403 权限、404 不存在、429 限流等流程；`code` 只用于确实需要机器判断的特殊业务。

管理端未知 API 路径由路由层返回 404；已匹配端点但未取得接口权限仍返回 403。客户端排查时应区分两者。

资源不存在的 404 有两种形态，客户端按此写错误提示，不要从源码反推：

- 管理端详情接口未命中（`SuccessOrNotFound`）→ 统一 404 包络，`code=1000002`、`msg` 固定「资源不存在。」，body 无附加字段。
- 个别用户端接口按问题详情返回（如 `GET /api/v1/space/posts/{id}`）→ 标准 `application/problem+json` 404，文案在 `detail`。

写操作里的“不存在 / 已被引用”等业务失败不是 404：`UserFriendlyException` 统一为 403 包络、`code=1300001`，`msg` 为具体业务文案。

## 日志

Host 使用 Serilog 结构化日志。

`TraceId` 会写入日志 Scope，后续文件日志或集中日志系统直接沿用该字段，不再重复造日志上下文。

## 反向代理

Host 启用 `X-Forwarded-For` 和 `X-Forwarded-Proto`，用于 Nginx / Docker 反向代理场景。

## 接口认证

优先保证开发简单，不建立复杂 Policy / Permission Provider。

- `[AllowAnonymous]`：无需登录。
- `[Authorize]`：登录即可。
- `[PermissionAuthorize]`：按当前请求的 HTTP Method + URL 查询 `sys_api_action`，再校验角色动态权限。
- `[RoleAuthorize(FixedRoleCodes.Purchaser)]`：校验用户是否通过系统角色拥有指定固定角色。

动态权限特性不传字符串，避免接口代码重复维护权限编码。

接口 URL 权限未配置时默认拒绝访问。

`/api/v1/admin/**` 由 Host 统一执行动态权限校验：内部平台身份通过后，按当前 HTTP Method + 路由匹配 `sys_api_action.permission_code`，再校验用户角色权限。`ADMINISTRATOR` 固定角色直接放行。

共享只读引用接口（典型为 `*/options`）不能把“引用数据”与“维护主数据”强绑定。默认仍使用 `sys_api_action.permission_code` 作为主权限；确有跨业务消费时，端点可使用 `AlternativePermissionAttribute` 声明额外允许的**现有业务权限码**。Host 先校验这些额外权限，未命中再按主权限处理。该能力只用于轻量只读引用数据，不用于保存、删除、发布、审批等写命令，也不创建隐藏的 `*.reference.*` 角色权限。新增消费者时在来源端点显式补允许权限，客户端不得通过全量拉主数据或 403 兜底绕过。

进入后台必需的自服务端点不参与动态权限校验，由 Host 固定放行：`/api/v1/admin/system/grid-layouts/**`、`/api/v1/admin/system/menus/systems|business-systems|my-business-systems|my-tree|my-permissions`、`/api/v1/admin/system/orgs/mine`、`/api/v1/admin/system/orgs/switch`。`orgs/mine` 与 `orgs/switch` 只按当前 Token 的用户处理本人组织上下文，和 `system.org`（组织维护页权限码）无关。

后台首次进入只加载一次 `GET /api/v1/admin/system/menus/my-permissions`。接口返回当前用户全部权限码；管理员返回 `*`。前端缓存为固定内存对象，不按菜单重复请求。重新登录或切换账号时重建缓存。

角色授权页使用只读权限目录 `GET /api/v1/admin/system/menus/permission-catalog`（权限码 `system.role`，与角色页一致）：

- 按业务系统返回启用中的页面权限及页面下的动作权限，结构为 `[{ businessSystemCode, businessSystemName, items }]`。
- 页面条目 `kind=page`，来自 `sys_menu` 启用行；同一业务页面在 AdminWeb / ExtJS 等客户端的重复菜单行按权限码合并为一个条目，展示信息优先取编码与权限码一致的行，再取 `admin` 行。目录型菜单行（`component` 为空，如 `system`、`oa.workflow`）没有可打开页面、勾不勾都无运行时副作用，不进目录；绑定在其上的动作按权限码组挂到组内代表页面，不会丢失。历史角色若持有目录行权限码，由客户端按「目录外权限」机制原样保留。
- 动作条目 `kind=action`，挂在所属页面条目的 `children` 下，来自 `sys_function_action`（按 `menu_id`）与 `sys_menu_button`（同名码兜底）；`sys_api_action` 本身不进目录，接口动作权限码统一由菜单 / 按钮 / 功能动作维护同步。
- 每个条目含 `code / name / businessSystemCode / menuCode / kind`。动作必须能定位到页面才进入目录，未绑定页面的独立动作不出现，菜单资源页维护动作时应选择所属菜单。
- 目录数据只来自 `sys_menu`、`sys_menu_button`、`sys_function_action`，运行时不依赖 `sys_api_action`；`sys_api_action` 仅用于该接口自身的权限门禁。
- 角色保存仍使用现有 `permCodes`，不新增写接口。勾选结果以扁平 code 数组提交，页面项与动作项都要落库：页面码决定菜单可见性，动作码决定按钮显隐与接口权限；只提交叶子会让对应页面整体消失。

后台采用“客户端技术栈 × 业务系统”二维上下文：

- `systemCode`：客户端实现，例如 `admin / extjs / web / h5 / uniapp / wpf / electron`。
- `businessSystemCode`：业务系统，例如 `platform / community / mall / oa / erp / mes / school`。
- `GET /api/v1/admin/system/menus/my-business-systems?systemCode=`：返回当前用户在当前客户端可进入的业务系统。
- `GET /api/v1/admin/system/menus/my-tree?systemCode=&businessSystemCode=`：返回当前客户端 + 当前业务系统的菜单树。
- `GET /api/v1/admin/system/menus/business-systems`：读取全部启用业务系统及默认首页逻辑菜单 `homeMenuCode`。

`homeMenuCode` 指向该业务系统在当前客户端的逻辑首页。客户端在某业务系统下找不到对应的 `*.home` 行时，退化为该业务系统第一个可打开叶子（按 `sort`）；没有任何可打开叶子时进入空工作区并给出提示，不报错也不跳到别的业务系统。AdminWeb 已种 `*.home` 首页行；ExtJS 当前没有独立首页页面，按该退化规则处理，属于正式口径而不是临时兜底。

ERP / OA / MES / School 不新增 `systemCode`。同一业务页面在 AdminWeb / ExtJS 中使用相同逻辑菜单编码和业务权限码，只允许 route / component 按技术栈不同。

系统还没有任何 `ADMINISTRATOR` 用户时，仅临时放行用户、角色、API Action 三组初始化接口；产生第一个管理员后该初始化通道自动关闭。

本地开发也可以通过 DbInit `--seed` 创建第一个内部管理员。仅当库中不存在 `ADMINISTRATOR` 时生效：账号固定为 `hui`，口令从当前进程环境变量 `ASTER_SEED_ADMIN_PASSWORD` 读取，同时创建本地组织、部门和员工身份。仓库不保存默认口令；已有管理员时不会创建或重置该账号。

Workflow V1 已进入真实业务接线阶段，OA 当前仍使用 V1。V1 管理端 `/api/v1/admin/workflow/models`、`/instances` 等旧接口继续使用 `workflow.manage`，不在 V2 开发过程中直接改写旧实例语义。

Workflow V2 从 `/api/v1/admin/workflow/applications/**` 开始使用新的 Application / Draft / Immutable Version 模型：

- `GET /api/v1/admin/workflow/applications`：应用分页，`workflow.application.view`。
- `GET /api/v1/admin/workflow/applications/{id}`：应用详情，`workflow.application.view`。
- `POST /api/v1/admin/workflow/applications/save`：新增 / 编辑应用基本信息，`workflow.application.edit`。
- `GET /api/v1/admin/workflow/applications/{id}/draft`：读取设计草稿，`workflow.application.view`。
- `PUT /api/v1/admin/workflow/applications/{id}/draft`：按 `expectedRevision` 乐观并发保存草稿，`workflow.application.edit`。
- `POST /api/v1/admin/workflow/applications/{id}/publish`：校验并编译 Runtime Definition，创建不可变发布版本，`workflow.application.publish`。
- `POST /api/v1/admin/workflow/applications/{id}/validate`：使用正式 Compiler 校验当前 Draft，并返回 Schema Compatibility，`workflow.application.view`。
- `POST /api/v1/admin/workflow/applications/{id}/preview`：使用当前 Draft + 样例数据生成服务端 Preview Context，并执行同一套 Rule AST，`workflow.application.view`。
- `GET /api/v1/admin/workflow/applications/{id}/versions`：版本列表，`workflow.application.view`。
- `GET /api/v1/admin/workflow/applications/{id}/versions/{versionId}`：版本快照与 Runtime Definition，`workflow.application.view`。
- `GET /api/v1/admin/workflow/applications/{id}/versions/diff?fromVersionId=&toVersionId=`：按稳定字段 / 节点 / 连线 / 组件 / Rule 标识返回结构化版本差异，`workflow.application.view`。
- `GET /api/v1/admin/workflow/routes`：Business Bound 流程路由分页，`workflow.application.view`。
- `POST /api/v1/admin/workflow/routes/save`：维护 `bizType + organization + rule + priority → application` 路由，`workflow.application.edit`。
- `DELETE /api/v1/admin/workflow/routes/{id}`：删除流程路由，`workflow.application.edit`。
- `POST /api/v1/admin/workflow/routes/resolve-preview`：使用正式 Rule AST 预演路由命中，同优先级命中多条直接报配置错误，`workflow.application.view`。
- `GET /api/v1/admin/workflow/metadata`：设计器元数据，返回数据类型、控件、UI 布局类型、Rule AST 操作符 / 动作和已注册数据源，`workflow.application.view`。
- `GET /api/v1/admin/workflow/metadata/business-contracts/{bizType}`：查询原生业务向 Workflow 暴露的字段 / 变量 / 动作 / 摘要契约，`workflow.application.view`。
- `POST /api/v1/admin/workflow/metadata/data-sources/{code}/query`：设计器预览注册数据源。禁止任意 URL / SQL，`workflow.application.view`。

普通页面仍以页面级权限为主。只有发布、终止、改派、Runtime Correction 等确实需要独立安全边界的动作才拆 Action Permission；`my-permissions` 仍返回同一份 permission code 集合，不增加第二套按钮权限接口。

Workflow V2 已发布 Version 永久不可修改。管理员后续只能通过受控 Runtime Command 修复运行实例，不能直接修改 Version / Runtime Definition，也不提供 Force Complete。

Workflow V2 发布版本同时固化 Business Contract Snapshot，而不仅保存 `contractVersion`。历史版本可直接查看当时暴露给 Workflow 的业务字段、变量和动作，不依赖当前业务模块继续保留旧代码。

Dynamic Application 发布前会比较当前 Draft 与当前发布版本的数据 Schema。删除字段、修改稳定 key、修改字段类型属于 breaking change；正式发布时必须显式传 `acknowledgeBreakingChanges=true`。旧实例和旧动态记录仍绑定旧 Version，不受新版本 Schema 影响。

Workflow V2 Value AST 已落地。动态计算字段使用 `literal / ref / binary / function`，第一版支持 `add / subtract / multiply / divide` 和 `sum / avg / min / max / round / coalesce / concat`。禁止字符串 `eval`，只允许引用已注册 `form.*` 字段；Core 发布时检查循环依赖，保存 Record 时重新计算并覆盖客户端值。

Dynamic Form 用户端：

- `GET /api/v1/workflow/forms/applications/{applicationId}/context`：读取当前发布版本的 Data / Form / UI / Rule Schema。
- `POST /api/v1/workflow/forms/applications/{applicationId}/validate`：按当前用户 / 组织 / 部门上下文执行服务端值校验、计算字段和动态规则。
- `POST /api/v1/workflow/forms/applications/{applicationId}/records/save`：新增 / 修改本人动态表单草稿；旧记录固定原 `applicationVersionId`，`expectedRevision` 防并发覆盖。
- `GET /api/v1/workflow/forms/records/{id}/context`：按 Record 自己绑定的历史 Version 返回编辑上下文和附件信息。

当前这些接口只覆盖 Dynamic Form 的“打开 / 校验 / 保存草稿 / 重新编辑”。正式提交审批属于 W2 Runtime，不在 W1 伪造一个提交接口。

动态附件 JSON 仅保存 `fileId / fileId[]`。真实文件关系使用 `file_relation`：`bizType=workflow-form-record`、`bizId=recordId`、`bizSubId=字段稳定 GUID`。Storage 批量校验并同步全部附件字段，不按字段循环访问数据库。

Business Bound 模块解析流程统一依赖 `IWorkflowApplicationRouteResolver`。业务只提交 `bizType + organizationId + business context`，Resolver 返回匹配的 `applicationId + applicationVersionId`；同最高优先级命中多条或完全无匹配都报配置错误。

复杂 ERP / MES / OA 原生业务单据不写入 `wf_form_record`。业务数据继续保存在自己的领域表，只通过 Business Contract、Route Resolver 和后续 W2 Business Lifecycle 接入 Workflow。

业务模块通过 `IWorkflowService` 发起 / 审批 / 驳回 / 撤销流程，并通过 `IWorkflowBusinessHandler` 接收实例状态回写。Workflow 不反向依赖 OA / ERP 等具体业务模块。

用户端补充：

- `POST /api/v1/workflow/instances/{id}/cancel`：仅发起人可撤销运行中的流程实例。
- `GET /api/v1/system/permissions/me`：内部平台会话自服务接口，返回当前用户全部权限码；管理员返回 `*`。BigScreen 等非 admin 内部客户端用它做页面裁剪，不通过 403 试探权限。

BigScreen Dashboard 首批接口：

- `GET /api/v2/erp/dashboard/executive`：经营总览 Snapshot，权限 `erp.dashboard.view`。返回采购、销售、库存、合同、项目、风险、最新事件等聚合数据；应收/预算尚无事实模型时显式返回 `available=false + reason`。
- `GET /api/v2/erp/dashboard/supply-chain`：供应链 Snapshot，权限 `erp.dashboard.supply-chain.view`。返回询价、报价、采购订单、收货/质检、供应商排行及异常；PartnerPortal 响应/ASN 未接入时显式标记不可用。
- 两个 ERP Dashboard 接口都要求 `Platform=internal`。财务金额字段额外按 `erp.dashboard.finance.view` 裁剪；无该权限时返回 `canView=false`，不返回金额。
- BigScreen Snapshot 的 `meta.generatedAt / dataAsOf` 统一为 UTC；`meta.refreshAfterSec` 是客户端校准建议，不表示缓存有效期。
- `/api/v2/mes/dashboard/production` 保留为目标契约，当前未实现。仓库没有 MES 生产事实模块前，客户端不得伪造生产实时指标。

认证入口按 IP 做分钟级限流，阈值由 `sys_config` 维护：

- `security.auth.login_per_minute`
- `security.auth.register_per_minute`
- `security.auth.refresh_per_minute`
- `security.auth.internal_per_minute`

## Grid 列布局

Grid 布局使用 `systemCode + businessSystemCode + menuCode + gridKey + sceneKey` 定位表格场景，支持个人多方案、我的默认、管理员方案、全局默认和角色列权限。

- `GET /api/v1/admin/system/grid-layouts/context?menuCode=&systemCode=&businessSystemCode=`：一次返回当前菜单的可见方案、默认指向、适用列权限和 `isLayoutAdmin`。
- `POST /api/v1/admin/system/grid-layouts/layouts`：创建个人或管理员方案。
- `PUT /api/v1/admin/system/grid-layouts/layouts/{layoutCode}`：修改名称和/或布局 JSON。
- `DELETE /api/v1/admin/system/grid-layouts/layouts/{layoutCode}`：删除方案。
- `POST / DELETE /api/v1/admin/system/grid-layouts/preferred`：维护当前用户默认方案。
- `POST / DELETE /api/v1/admin/system/grid-layouts/public-default`：布局管理员维护全局默认方案。
- `GET / POST /api/v1/admin/system/grid-layouts/column-perms`：读取和保存角色×列权限；保留角色 `*` 表示全局列显示限制。

个人方案每个表格场景最多 5 套。布局 JSON 固定 `schemaVersion=1`，且至少保留一个可见数据列。普通内部用户可维护自己的个人方案；`ADMINISTRATOR / LAYOUT_ADMINISTRATOR` 可维护管理员方案、全局默认和列权限。

兼容期允许旧客户端暂不传 `systemCode / businessSystemCode`。Core 会尝试按 `menuCode` 从菜单表解析；当同名逻辑菜单同时存在于多个客户端时，客户端必须显式传两个维度。

## 登录与 Token

当前认证采用 JWT Access Token + Refresh Token：

- `POST /api/v1/auth/login`：账号密码登录。
- `POST /api/v1/auth/refresh`：使用 Refresh Token 换取一组新 Token。
- `POST /api/v1/auth/logout`：撤销指定 Refresh Token，幂等；Access Token 按短有效期自然失效。
- `POST /api/v1/auth/logout-all`：撤销当前用户全部 Refresh Token；已签发 Access Token 仍按短有效期自然失效。
- `PUT /api/v1/auth/password`：校验当前密码后修改密码，并撤销当前用户全部 Refresh Token。
- `GET /api/v1/auth/me`：读取当前 JWT 会话上下文，不额外查用户表。
- 登录账号支持 `sys_user.account` 或 `sys_user.login_name`。
- Access Token 默认 30 分钟，由 `Jwt:AccessTokenMinutes` 配置。
- Refresh Token 默认 30 天，由 `Jwt:RefreshTokenDays` 配置。
- Refresh Token 每次刷新后立即失效并轮换为新 Token。
- Refresh Token 数据库只保存 SHA-256 Hash，不保存明文。
- 密码 Hash 使用 ASP.NET Core Identity `PasswordHasher<SUser>`，不自行设计密码加密格式。
- JWT 必须校验签名、Issuer、Audience 和有效期。

### 扫码登录

手机端确认、网页端换登录态，二维码内容 `aster://login?t={token}`，库里只存 token 的 SHA-256 Hash。状态机 `pending → scanned → confirmed → consumed`，`confirmed` 前可 `canceled`，超时或查不到对外为 `expired`；TTL 120 秒、轮询 2 秒。

- `POST /api/v1/auth/qr/create`：匿名取码，返回 `token / qrContent / qrImageSvg / expiresAt / pollIntervalSeconds`，二维码图为服务端渲染的 SVG。
- `GET /api/v1/auth/qr/state?token=`：匿名轮询二维码状态；`scanned` / `confirmed` 起附 `userId / nickname / avatar`。
- `POST /api/v1/auth/qr/scan`：登录后落 `scanned`。
- `POST /api/v1/auth/qr/confirm`：登录后落 `confirmed`。
- `POST /api/v1/auth/qr/cancel`：登录后置 `canceled`。
- `POST /api/v1/auth/qr/exchange`：匿名一次性换码，成功返回 `TokenDto`；重复调用 401。

`scan` / `confirm` / `cancel` 的身份取 Token 的 `Uid`，客户端不传主体 Id。取码端点按 `sys_config.security.auth.qr_per_minute` 每 IP 限流。表结构见 `sys_qr_login`（`089_qr_login.sql`）。

JWT SigningKey 不允许提交真实生产密钥。生产环境通过 Secret / 环境变量提供。

## 用户资料

`PUT /api/v1/profile` 仍采用整行覆盖语义。客户端未编辑的字段需要回填原值。

`GET /api/v1/users/{userId}/profile` 匿名可读取公开资料，返回账号、昵称、头像、性别、简介和账号创建时间。成长等级属于 Member 模块，不塞进 System 公共资料 DTO。

- `gender`：`null` 未设置、`1` 男、`2` 女。
- `name / nickname`：最多 100 字符。
- `avatar / bio`：最多 500 字符。
- `language`：最多 20 字符。
- `birthday`：不能晚于当天。

空白字符串保存时统一转为 `null`。管理端 `SaveUser` 对 `name / nickname / nameEn / avatar / bio / language` 使用同一规则。显示名顺序见本文开头「用户姓名与显示名解析约定」。

## Blog 我的文章

`GET /api/v1/blog/mine?pageIndex=1&pageSize=20&status=` 查询当前用户自己的博客。

Blog 列表、收藏、详情 DTO 直接返回 `authorName / authorAvatar`。Forum 主题列表、收藏、详情和 Space / Video 列表、详情使用同样字段，客户端不需要再按页调用 `/api/v1/users/batch` 补作者展示信息。

- `status` 不传：草稿和已发布文章。
- `status=0`：草稿。
- `status=1`：已发布。

Blog 评论：

- 评论 DTO 返回 `likeCount / liked`；匿名访问时 `liked=false`。
- `POST /api/v1/blog/comments/{id}/like`：点赞 / 取消点赞评论，返回 `active / count`。

公开 `GET /api/v1/blog/posts` 仍只返回已发布内容。

## Forum 多级版块

`GET /api/v1/forum/topics?boardId=<id>&includeChildren=true` 会把当前版块及所有启用子版块一起纳入分页查询。

`ForumTopicDto` / `ForumTopicDetailDto` / 收藏条目统一返回 `boardName`。客户端不需要为了显示版块名称重复查询版块树。

版块 DTO 同时返回 `topicCount / replyCount / todayPostCount / lastReplyAt`。带登录态时还返回可空 `subscribed`。

- `POST /api/v1/forum/boards/{id}/subscribe`：订阅版块。
- `DELETE /api/v1/forum/boards/{id}/subscribe`：取消订阅。
- `GET /api/v1/forum/boards/subscribed`：当前用户订阅的版块。

## Game 游戏百科

Game 当前定位为“游戏百科 + 社区入口”，Steam 用户账号、用户游戏库等个人数据继续后置。

- `GET /api/v1/games`：游戏百科分页，可按关键词、平台筛选。
- `GET /api/v1/games/{id}`：百科详情，返回平台映射和 `community`。
- `POST / DELETE /api/v1/games/{id}/follow`：关注 / 取消关注。
- `GET /api/v1/games/following`：我的关注。
- `GET /api/v1/admin/games`：管理端分页查询游戏资料。
- `GET /api/v1/admin/games/{id}`：管理端详情。
- `POST /api/v1/admin/games/save`：维护百科资料、平台映射和社区入口。
- `POST /api/v1/admin/games/sync-steam`：手动执行 Steam Catalog 增量同步。

`community` 当前只保存 `forumBoardId / chatSessionId`，Game 不反向依赖 Forum / Chat 业务服务。客户端拿 ID 跳转现有论坛版块或公开聊天室。

Steam Catalog 的 `price_change_number` 只是变化标记，不作为实际价格返回；当前不依赖非正式 Steam Store 页面接口补价格。

## Recommend 与个人内容记录

- `GET /api/v1/recommend/home`：首页推荐流。item 保留 `contentType / contentId / reason`，并直接返回 `title / summary / cover / authorId / authorName / authorAvatar / publishedAt`，客户端不再按内容类型逐条查详情。
- `GET /api/v1/me/likes`：跨 Blog / Forum / Space / Video 分页查询当前用户点赞记录，按操作时间倒序。
- `GET /api/v1/me/favorites`：跨 Blog / Forum / Space / Video 分页查询当前用户收藏记录，按操作时间倒序。
- `likes / favorites / history` 均支持可选 `contentType=blog|forum|space|video`；对应新增 `/counts` 返回总数与分类型数量。
- `GET /api/v1/me/favorite-folders`：当前用户收藏夹列表。
- `GET /api/v1/me/favorite-folders/by-content?contentType=&contentId=`：返回某条已收藏内容当前所在的收藏夹 ID 列表。
- `POST /api/v1/me/favorite-folders`：新建收藏夹。
- `PUT / DELETE /api/v1/me/favorite-folders/{id}`：修改、删除收藏夹。
- `GET /api/v1/me/favorite-folders/{id}/items`：收藏夹内容分页。
- `POST /api/v1/me/favorite-folders/{id}/items`：把已收藏内容加入收藏夹。
- `DELETE /api/v1/me/favorite-folders/{id}/items/{contentType}/{contentId}`：从收藏夹移除内容，不取消原业务收藏。
- `GET /api/v1/me/replies`：聚合当前用户在 Blog / Forum / Space / Video 发出的回复，支持 `contentType` 筛选。
- `GET /api/v1/me/replies/counts`：回复总数和各内容类型数量。
- `GET /api/v1/me/history`：读取当前用户浏览历史。复用 Recommend 的 `view / dwell` 事件，按 `contentType + contentId` 去重并取最后一次访问时间，按时间倒序分页。
- `DELETE /api/v1/me/history`：清空当前用户浏览历史。
- `DELETE /api/v1/me/history/{contentType}/{contentId}`：删除单条浏览历史。
- `GET /api/v1/me/drafts`：聚合当前用户 Blog / Video 草稿，支持 `contentType=blog|video`，按最后更新时间倒序。
- `GET /api/v1/me/drafts/counts`：草稿总数和各内容类型数量。

收藏夹只做分组，不替换 Blog / Forum / Space / Video 原有收藏关系。同一内容可进入多个收藏夹；取消原业务收藏时，同步清理当前用户该内容的全部收藏夹归属。`contentType` 当前支持 `blog / forum / space / video`。

个人记录 item 统一返回 `contentType / contentId / at / available` 和内容摘要字段。内容已下架、隐藏或推荐索引已失效时，`available=false`，此时不返回旧标题、封面和作者展示信息。

Blog 评论、Forum 回复、Space 评论 DTO 直接返回 `authorName / authorAvatar`；通知列表已经返回 `actorNickname / actorAvatar`，客户端不需要再按页补查用户资料。

Recommend 的标题、摘要、封面保存在 `recommend_item` 读模型中；作者昵称和头像按当前页实时批量读取，避免用户修改资料后长期显示旧信息。

浏览历史不新增独立表。现有 Recommend 行为事件已经记录访问行为，读取时只保留每个内容最近一次 `view / dwell`；内容失效时继续按个人记录约定返回 `available=false`。

草稿聚合只负责统一读取。保存、删除和继续编辑仍走 Blog / Video 自己的接口，避免绕过各模块已有的标签、评论、Storage 和推荐索引清理逻辑。Space 当前没有草稿状态，不在聚合范围内。

## Search 全站搜索
## Search 全站搜索

当前仍使用 PostgreSQL，不引入 Elasticsearch、向量检索或独立搜索服务。搜索数据统一进入 `search_document` 投影，Search 不再跨 Recommend / User / Podcast / Game / Mall 业务表分别执行模糊查询和内存归并。

- `GET /api/v1/search?keyword=&contentType=&pageIndex=&pageSize=`：全站搜索。
- `contentType` 支持 `user / blog / forum / space / video / podcast / game / mall / literature`；不传时综合搜索。`literature` 只进入统一搜索，不进入首页推荐流。
- Blog / Forum / Space / Video / User / Podcast / Game / Mall 均由业务写侧同步 `search_document`；`098_search_document.sql` 负责既有数据初始回填。
- 结果统一返回 `id / type / title / summary / cover / authorId / author / time`。
- 综合搜索按内容时间倒序，第一版不增加复杂相关性算法。
- 登录用户执行搜索时自动记录关键词历史；匿名搜索不记录。
- `GET /api/v1/search/history?limit=20`：最近搜索历史。
- `DELETE /api/v1/search/history`：清空当前用户搜索历史。
- `GET /api/v1/search/hot?limit=10`：按搜索过该关键词的用户数返回热搜词。
- `GET /api/v1/search/suggestions?keyword=&limit=10`：返回历史关键词与公开内容标题联想。

拼音、Elasticsearch、向量搜索和 AI 搜索继续后置。

## Space 动态

- 动态正文最多 500 个字符，后端统一使用 `SpacePostLimits.ContentMaxLength`。
- 动态允许正文为空但带图片；正文和图片不能同时为空。
- 单条动态最多 9 张图片。
- `GET /api/v1/space/posts/{id}` 在内容不存在或当前用户无权查看时返回标准 `application/problem+json` 404，`detail` 为“动态不存在或无权查看。”。

## Storage 业务关系边界

用户端不开放通用 `POST /storage/relations/attach` 一类“客户端自行声明业务关系”的接口。

`file_relation` 由对应业务 Service 在保存业务数据时维护，例如 Blog / Space / Video / Podcast / Chat。业务模块自己校验当前用户是否有权关联目标 `bizId`，Storage 不承担不同业务的归属规则。

CloudDisk 使用自己的网盘目录 / 文件关系，不要求客户端额外登记 `file_relation`。Forum 等后续需要正文附件时，也应由 Forum Service 在发布 / 编辑时同步关系，而不是由客户端直接写 Storage 关系。

## Mall 订单时间与库存

- `MallOrderDto` 返回 `expireAt / finalPayStartAt / finalPayEndAt`。
- 普通订单和预售定金阶段默认 30 分钟未支付自动取消。
- 预售定金支付成功后，`expireAt` 切换为尾款截止时间；尾款仅允许在 `finalPayStartAt ~ finalPayEndAt` 内支付。
- 多 SKU 预售订单使用各 SKU 尾款时间窗的交集；没有重叠时间窗时必须拆单。
- 库存预占、释放和支付扣减由服务端原子处理，客户端不得自行推断库存状态。

## System / Member 管理端补充

- `POST /api/v1/admin/system/users/{id}/reset-password`：管理员重置用户密码，请求体 `{ newPassword }`，至少 8 位；成功后撤销该用户现有 Refresh Token。Core 不提供固定默认密码。
- `GET /api/v1/admin/system/users`：`UserDto` 增加 `roleNames / orgNames`。
- `GET /api/v1/admin/system/operation-logs`：增加 `userAccount / userName`。
- `POST /api/v1/admin/members/{userId}/growth/adjust`：按 `deltaExperience` 调整经验值并重算成长等级；经验值不能调整为负数。

## Video 视频

Video 第一版复用 Storage 保存公开视频文件和封面，不做服务端转码。

- `GET /api/v1/videos/categories`：启用的视频分类，按 `sort / name` 排序。
- `categoryId` 保存时必须指向启用分类；为空表示未分类。
- 管理端：`GET /api/v1/admin/video/categories`、`POST /api/v1/admin/video/categories/save`、`DELETE /api/v1/admin/video/categories/{id}`。
- 已被视频使用的分类不能删除，可直接停用。

用户端：

- `GET /api/v1/videos`：公开视频分页，支持关键词、作者、分类和排序。
- `GET /api/v1/videos/{id}`：视频详情。
- `GET /api/v1/videos/mine`：当前用户稿件。
- `GET /api/v1/videos/favorites`：当前用户收藏的视频分页，返回 `favoriteAt`。
- `POST /api/v1/videos/save`：新建或编辑自己的视频。
- `DELETE /api/v1/videos/{id}`：删除自己的视频。
- `POST /api/v1/videos/{id}/play`：增加播放次数。
- `POST /api/v1/videos/{id}/progress`：保存当前用户播放进度，覆盖保存当前秒数与时长。
- `POST /api/v1/videos/{id}/like`：点赞 / 取消点赞。
- `POST /api/v1/videos/{id}/favorite`：收藏 / 取消收藏。
- `GET / POST /api/v1/videos/{id}/comments`：评论分页 / 评论回复。
- `POST /api/v1/videos/comments/{id}/like`：评论点赞。
- `PUT /api/v1/videos/comments/{id}/top`：UP 主置顶评论。
- `GET / POST /api/v1/videos/{id}/danmaku`：弹幕全量读取 / 发送。
- `PUT /api/v1/videos/{id}/danmaku-enabled`：UP 主开关视频弹幕。

视频详情登录后返回 `progressSeconds`；浏览历史中的视频条目返回 `progressSeconds / durationSeconds`。播放进度只保存当前值，不记录播放进度流水。

Video 评论 DTO 返回 `authorName / authorAvatar / replyUserName`，客户端不需要再补查评论用户资料。

管理端：

- `/api/v1/admin/video/videos`：视频分页、上下架、删除。
- `/api/v1/admin/video/comments`：评论分页、置顶、隐藏、删除。
- `/api/v1/admin/video/danmaku`：弹幕分页、启停、删除。

视频状态只保留 `draft / published / offline`，当前不引入“审核中 / 驳回”等审核流程状态。

Space 动态同时支持 `POST /api/v1/space/posts/{id}/favorite` 收藏 / 取消收藏；详情返回 `favorited`。Space 首版不在主表冗余收藏计数，toggle 返回的 `count` 直接按收藏关系统计。

## Podcast 播客

Podcast 使用“专辑 + 单集”模型。专辑不直接保存音频地址，音频 URL、时长和播放量属于单集。

- `GET /api/v1/podcasts`：公开专辑分页，可按分类、关键词筛选。
- `GET /api/v1/podcasts/{id}`：专辑详情。
- `GET /api/v1/podcasts/{id}/episodes`：单集分页。
- `POST /api/v1/podcasts/save`：创建或编辑自己的专辑。
- `POST /api/v1/podcasts/{id}/episodes/save`：创建或编辑自己的单集。
- `DELETE /api/v1/podcasts/{id}/episodes/{episodeId}`：删除自己的单集。
- `POST /api/v1/podcasts/episodes/{id}/play`：增加单集播放量。
- `POST /api/v1/podcasts/{id}/subscribe`：订阅 / 取消订阅。
- `GET /api/v1/podcasts/subscriptions`：我的订阅。

播客封面和单集音频继续复用 Storage，并分别维护 `file_relation(podcast)`、`file_relation(podcast-episode)`。第一版不做 RSS 抓取、音频转码和付费内容。

- `GET /api/v1/podcasts/categories`：启用的播客分类，按 `sort / name` 排序。
- `categoryId` 保存时必须指向启用分类；为空表示未分类。
- 管理端：`GET /api/v1/admin/podcast/categories`、`POST /api/v1/admin/podcast/categories/save`、`DELETE /api/v1/admin/podcast/categories/{id}`。
- 已被播客使用的分类不能删除，可直接停用。

## Member 余额、积分与签到

会员成长值 `Experience` 与可消费积分 `Points` 分离。成长值继续用于成长等级，积分记录在 `member_account`。

- `GET /api/v1/member/account`：查询当前用户余额和积分。
- `GET /api/v1/member/account/flows`：分页查询余额 / 积分流水，可按 `BALANCE / POINTS` 筛选。
- `POST /api/v1/member/checkin`：签到同时增加成长值与积分；积分数量按当前会员类型读取系统配置。
- `POST /api/v1/admin/members/{userId}/account/adjust`：管理端调整余额或积分，必须记录资产流水。

当前配置：

- `member.normal.checkin_points`：普通会员签到积分，默认 10。
- `member.super.checkin_points`：超级会员签到积分，默认 20。
- `member.normal.mall_discount`：普通会员商城折扣率，默认 1.00。
- `member.super.mall_discount`：超级会员商城折扣率，默认 0.95。

余额和积分不能扣成负数。余额支付、后台资产调整和签到积分写入均与资产流水处于同一数据库事务。

## Mall 会员价与余额支付

Mall 商品基础价格仍只维护一套 SKU 价格。会员价由 Core 根据当前有效会员类型和 `sys_config` 中的折扣率计算，客户端不传结算价格。

- 商品列表、详情和购物车返回原价、会员价和会员折扣率。
- 创建订单时重新计算会员价，并把 `memberLevel / memberDiscountRate / originalAmount / memberDiscountAmount` 固化到订单快照。
- 订单行保存 `originalUnitPrice / payUnitPrice / discountAmount`，历史订单不受后续会员到期或折扣配置修改影响。
- 普通商品按会员折扣直接计算应付价。
- 预售商品定金保持 SKU 配置金额不变，会员优惠从尾款中扣减；折后总价最低不低于定金。
- `POST /api/v1/mall/orders/{id}/pay-balance`：使用会员账户余额支付当前订单阶段。
- 普通订单余额支付为全款；预售订单按定金、尾款阶段分别扣款。
- `mall_payment` 使用 `(order_id, stage)` 唯一约束，避免同一阶段并发重复支付。

积分当前只支持获取、查询、流水和后台调整，暂不参与商城抵现。

## OA 办公协同

OA 第一阶段已建立独立 `OA` 模块。普通员工接口使用 `/api/v1/oa/...`，管理端使用 `/api/v1/admin/oa/...`。

用户端第一批：

- `GET /api/v1/oa/notices`：当前用户可见公告分页，按全员 / 部门 / 用户范围过滤。
- `GET /api/v1/oa/notices/{id}`：公告详情。
- `POST /api/v1/oa/notices/{id}/read`：登记已读，幂等。
- `GET /api/v1/oa/schedules`：按时间范围读取个人日程。
- `POST /api/v1/oa/schedules/save`：新增 / 修改个人日程。
- `DELETE /api/v1/oa/schedules/{id}`：删除自己的日程。
- `GET /api/v1/oa/meeting-rooms`：启用中的会议室。
- `GET /api/v1/oa/meeting-rooms/availability`：按时间和最低容量查询可用会议室。
- `GET /api/v1/oa/meetings`、`GET /api/v1/oa/meetings/{id}`：我发起或参加的会议。
- `POST /api/v1/oa/meetings/save`：创建 / 修改会议；服务端校验会议室容量和时间冲突。
- `POST /api/v1/oa/meetings/{id}/cancel`：发起人取消会议。
- `POST /api/v1/oa/meetings/{id}/complete`：发起人结束会议。
- `GET /api/v1/oa/dashboard`：OA 首页聚合，返回待办、我发起、审批中申请、今日日程、未来会议和最新公告。
- `GET /api/v1/oa/leaves`、`GET /api/v1/oa/leaves/{id}`：我的请假申请。
- `POST /api/v1/oa/leaves/save`：新增 / 编辑草稿或已驳回请假。
- `POST /api/v1/oa/leaves/{id}/submit`：提交请假并通过 Workflow Business Bound 启动审批流程，`OA_LEAVE` 为业务类型，由 Route Resolver 匹配具体 Workflow Application。
- `POST /api/v1/oa/leaves/{id}/cancel`：草稿直接取消；审批中则撤销 Workflow。
- `GET /api/v1/oa/trips`、`GET /api/v1/oa/trips/{id}`：我的出差申请。
- `POST /api/v1/oa/trips/save`、`POST /api/v1/oa/trips/{id}/submit`、`POST /api/v1/oa/trips/{id}/cancel`：出差草稿、提交与撤销；提交通过 Workflow Business Bound 启动审批。
- `GET /api/v1/oa/expenses`、`GET /api/v1/oa/expenses/{id}`：我的报销申请及明细。
- `POST /api/v1/oa/expenses/save`、`POST /api/v1/oa/expenses/{id}/submit`、`POST /api/v1/oa/expenses/{id}/cancel`：报销草稿、提交与撤销；提交通过 Workflow Business Bound 启动审批。
- 报销保存可同时传 `fileIds`；Core 使用共享 `file_relation`，`bizType=oa-expense`，不建立 OA 专属附件表。

管理端第一批：

- `GET /api/v1/admin/oa/notices`、`GET /api/v1/admin/oa/notices/{id}`：公告管理查询。
- `POST /api/v1/admin/oa/notices/save`：保存公告草稿和可见范围。
- `POST /api/v1/admin/oa/notices/{id}/publish`：发布公告。
- `POST /api/v1/admin/oa/notices/{id}/offline`：下线公告。
- `DELETE /api/v1/admin/oa/notices/{id}`：删除未发布 / 已下线公告。
- `GET /api/v1/admin/oa/meeting-rooms`：会议室维护列表。
- `POST /api/v1/admin/oa/meeting-rooms/save`：新增 / 修改会议室。
- `DELETE /api/v1/admin/oa/meeting-rooms/{id}`：删除会议室；存在未结束会议时拒绝。
- `GET /api/v1/admin/oa/leaves`：请假台账，支持申请人、状态、时间范围、关键字筛选。
- `GET /api/v1/admin/oa/trips`：出差台账，支持申请人、状态、时间范围、关键字筛选。
- `GET /api/v1/admin/oa/expenses`：报销台账，支持申请人、状态、时间范围、关键字筛选。

管理端 OA 路由默认权限码为 `oa.manage`。`SYSTEM_ADMIN / PLATFORM_OPS` 默认拥有该权限。

请假、出差、报销已经接入 Workflow。审批实例的 `running / approved / rejected / cancelled` 状态由 Workflow 通过业务回调同步到 `oa_*_request.status`，并回写 `workflow_instance_id`；OA 不重复实现审批状态机。

OA 第一阶段通知统一复用 `sys_notification`：公告发布按可见范围批量发送；会议创建 / 修改 / 取消通知参与人；审批通过 / 驳回 / 撤销通知申请人。多人通知使用批量写入，不循环单条插库。

## Mall 商城

Mall 定位为社区衍生商城，第一版覆盖实体商品、SKU、购物车、收藏、收货地址、普通订单和预售订单。

用户端：

- `GET /api/v1/mall/categories`：商城分类。
- `GET /api/v1/mall/ips`：IP 专区。
- `GET /api/v1/mall/countries`：启用国家列表。
- `GET /api/v1/mall/regions?countryId=&parentId=`：按国家 / 上级查询启用行政区划；第一版只维护省/州、城市、区县三级。
- `GET /api/v1/mall/delivery-companies`：启用物流公司列表。
- `GET /api/v1/mall/products`：商品分页，可按分类、IP、关键词、推荐筛选。
- `GET /api/v1/mall/products/{id}`：商品详情与 SKU。
- `GET / POST / DELETE /api/v1/mall/cart`：购物车查询、保存和删除。
- `POST /api/v1/mall/products/{id}/favorite`、`GET /api/v1/mall/favorites`：收藏切换与收藏列表。
- `GET / POST / DELETE /api/v1/mall/addresses`：收货地址。新地址可提交 `countryId / provinceRegionId / cityRegionId / districtRegionId`；服务端校验层级并回填名称快照。旧客户端继续传 `province / city / district` 文本也兼容。
- `POST /api/v1/mall/orders/preview`：下单前预览。重新校验商品、库存、销售类型、会员折扣与预售尾款时间窗，返回订单金额和商品价格快照，但不锁库存、不创建订单。
- `POST /api/v1/mall/orders`：创建订单并锁定库存。
- `GET /api/v1/mall/orders`、`GET /api/v1/mall/orders/{id}`：我的订单。
- `POST /api/v1/mall/orders/{id}/cancel`：取消待付款订单并释放库存。
- `POST /api/v1/mall/orders/{id}/complete`：确认收货。
- `POST /api/v1/mall/orders/{id}/pay-balance`：使用会员余额支付当前阶段。
- `POST /api/v1/mall/orders/{id}/pay-simulated`：个人测试平台模拟支付，不调用真实支付渠道，仍正常写 `mall_payment` 并驱动订单状态机。
- `GET /api/v1/mall/after-sales`、`GET /api/v1/mall/after-sales/{id}`：我的售后。
- `POST /api/v1/mall/orders/{id}/after-sales`：发起整单售后。待发货 / 仅付定金为退款，已发货 / 已完成为退货退款。
- `POST /api/v1/mall/after-sales/{id}/cancel`：取消待审核售后。
- 售后列表与详情直接返回 `orderStatus / firstItemName / firstItemCover / itemCount / totalQuantity`。商品摘要取订单快照，`itemCount` 是明细行数，`totalQuantity` 是购买件数；客户端不再为列表逐行请求订单详情。
- 订单 DTO 返回 `expireAt`。普通订单 / 预售定金阶段创建后默认 30 分钟未支付自动关闭；关闭由 `MallOrderExpireJob` 处理并释放锁定库存。

管理端：

- `/api/v1/admin/mall/categories`：分类维护。
- `/api/v1/admin/mall/ips`：IP 专区维护。
- `/api/v1/admin/mall/countries`：国家查询 / 保存 / 删除。
- `/api/v1/admin/mall/regions`：三级行政区划查询 / 保存 / 删除；编码按国家唯一，禁止循环父级。
- `/api/v1/admin/mall/delivery-companies`：物流公司查询 / 保存 / 删除。
- `/api/v1/admin/mall/products`：商品维护。
- `/api/v1/admin/mall/skus`：SKU、价格、库存、预售配置。
- `/api/v1/admin/mall/orders`：订单查询与详情。
- `POST /api/v1/admin/mall/orders/{id}/payments/confirm`：第一版人工确认支付，后续支付渠道仍写入 `mall_payment`。
- `POST /api/v1/admin/mall/orders/{id}/ship`：发货并记录物流。优先传 `deliveryCompanyId`，仍兼容直接传物流公司名称。
- `GET /api/v1/admin/mall/after-sales`、`GET /api/v1/admin/mall/after-sales/{id}`：售后分页和详情。
- `POST /api/v1/admin/mall/after-sales/{id}/approve`：审核通过。
- `POST /api/v1/admin/mall/after-sales/{id}/reject`：驳回。
- `POST /api/v1/admin/mall/after-sales/{id}/refund`：执行退款并关闭售后。

商品销售类型只保留普通和预售。预售 SKU 保存定金、尾款和尾款时间窗口。订单商品保存名称、规格、图片和价格快照，历史订单不依赖当前商品资料。

售后第一版只支持整单退款，不做部分 SKU、部分数量、换货和运费责任。退款按原 `mall_payment` 拆分生成 `mall_refund`：余额支付退回 `member_account` 并写资产流水；模拟支付 / 人工支付只记录退款流水。仅付定金的预售订单退款时释放锁定库存；已全款订单退款时恢复实际库存并回退 SKU 销量。售后处于待审核 / 已通过时，订单禁止继续支付、发货或确认收货。

商城基础资料第一版只增加国家、三级行政区划和物流公司。币种、仓库、商户、支付渠道、运费模板暂不单独建主数据模块；当前商城仍按单平台自营、单币种、SKU 库存模型运行。

管理端：

- `GET /api/v1/admin/podcast/podcasts`：分页治理专辑。
- `PUT /api/v1/admin/podcast/podcasts/{id}/status`：`draft / published / offline`。
- `DELETE /api/v1/admin/podcast/podcasts/{id}`：删除专辑、单集、订阅和对应 Storage 业务关联。

## Storage 业务关联

`GET /api/v1/storage/files/{id}/content` 支持 HTTP Range，并按内容响应，不再强制 attachment；可直接用于公开图片、音频和视频的浏览器内联读取与拖动播放。

`POST /api/v1/storage/files` 的 multipart / request 传输上限为 210MB，给 multipart 边界保留余量；实际文件大小仍由 `Storage:Ftp:MaxFileSizeMb` 校验，默认 200MB。

头像、博客封面、动态图片保存时由对应业务服务自动维护 `file_relation`：

- `avatar`
- `blog-cover`
- `space-post-image`

客户端只提交 Storage 返回的 `contentUrl`，不要自行调用万能 Attach 接口拼业务归属。

`storage.orphan.cleanup` 每小时执行一次，每次最多处理 200 个创建超过 24 小时且仍没有 `file_relation` 的文件。清理职责独立于上传请求。

## Chat 附件

聊天图片 / 文件默认使用私有 Storage 文件，不把私聊附件改成公开文件。

发送 `image / file` 消息时：

- 客户端先上传 `POST /api/v1/storage/files`，`isPublic=false`。
- `fileUrl` 提交 Storage 返回的 `/api/v1/storage/files/{id}/content`。
- Chat 保存消息后自动登记 `file_relation`，`biz_type=chat-message`、`biz_id=sessionId`、`biz_sub_id=messageId`。
- 返回消息时，Storage 文件地址统一改为 Chat 受权地址：`GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}/file`。
- 该下载接口先校验当前用户是会话成员，再读取私有 Storage 文件。

客户端不要直接把私有 Storage 地址作为 `<img src>` 或下载链接。Web / H5 应带 Bearer Token 拉取 Blob 后展示或下载。

## Chat 会话设置与消息检索

- `GET /api/v1/chat/sessions/{id}/settings`：当前用户的置顶 / 免打扰设置。
- `PUT /api/v1/chat/sessions/{id}/settings`：覆盖保存 `isTop / isMuted`。
- `DELETE /api/v1/chat/sessions/{id}`：只从当前用户会话列表隐藏，不等于退出群聊；收到新消息时自动重新出现。
- `GET /api/v1/chat/sessions/{id}/messages` 支持 `messageType / from / to` 可选过滤。
- `GET /api/v1/chat/sessions/{id}/messages/sync?afterChangeSequence=&limit=`：断线 / 后台恢复补拉消息变化。发送和撤回都会推进会话内 `changeSequence`，结果按 `changeSequence` 升序返回，客户端按消息 `id` 覆盖本地状态即可恢复离线期间的撤回。`limit` 为 1-100，结果含 `items / nextChangeSequence / hasMore`。

- `GET /api/v1/chat/sessions/{id}/messages/history?beforeSequence=&limit=&messageType=`：历史消息 Seek 分页。首次可不传 `beforeSequence` 获取最新一批；继续向前翻页时传上次返回的 `nextBeforeSequence`。服务端按 `sequence` 倒序读取，不执行总数统计；`limit` 为 1-100，结果含 `items / nextBeforeSequence / hasMore`。
为兼容本轮已经接入的客户端，`afterSequence` 暂作为 `afterChangeSequence` 的别名，`nextSequence` 暂作为 `nextChangeSequence` 的别名。新代码统一使用 ChangeSequence 命名，不再把消息顺序 `sequence` 与状态变化游标混用。

会话列表返回 `isTop / isMuted / lastSequence / lastChangeSequence`，先按置顶排序，再按最后消息时间排序。`ChatMessageDto` 同时返回不可变的消息顺序 `sequence` 和可推进的状态变化游标 `changeSequence`。发送事务同时递增 `nextSequence / nextChangeSequence`；撤回只递增 `nextChangeSequence`，因此断线补拉能重新收到已经存在但状态发生变化的旧消息。

`PUT /api/v1/chat/sessions/{id}/read/{messageId}` 的已读位置只允许向前推进。服务端以消息 `sequence` 更新 `lastReadSequence`，读取旧消息不会把较新的未读消息清零；隐藏会话时将当时最新序号记为已读，新消息到达后仍会重新出现。

引用消息由 `ChatMessageDto` 内联 `replySenderName / replyMessageType / replyContent / replyIsRecalled`。分页、发送返回与实时 `MessageCreated` 共用同一批量补全逻辑；只有文本引用返回 `replyContent`，图片 / 文件 / 语音不返回私有文件 URL。被引用消息已撤回时 `replyIsRecalled=true`、`replyContent=null`，客户端显示“原消息已撤回”。

群聊 / 聊天室补充：

- `POST /api/v1/chat/sessions/{id}/members/batch`：群主批量邀请成员，一次事务批量写入。
- `DELETE /api/v1/chat/sessions/{id}/members/{userId}`：群主移除成员，不能移除自己这个所有者。
- `PUT /api/v1/chat/sessions/{id}/members/me/nickname`：当前成员修改自己的群昵称。

第一版仍不做群角色编辑和群主转让；有真实页面需求时再补。

## Social 好友与关注

原 `GET /api/v1/social/friends`、`GET /api/v1/social/blocks` 数组接口继续保留兼容已有客户端。

- `GET /api/v1/social/friends/page`：好友分页，支持 `groupId`；`ungrouped=true` 查询未分组好友，此时忽略 `groupId`。
- `GET /api/v1/social/blocks/page`：黑名单分页。
- `GET /api/v1/social/friends/{userId}/state`：查询当前用户与目标用户是否为好友。
- `GET /api/v1/social/groups`：分组项直接返回 `friendCount`。
- `GET /api/v1/social/groups/summary`：一次返回分组列表和 `ungroupedCount`。
- 关注 / 粉丝分页在带登录态时返回 `isFollowing / isFollowedBy`；匿名访问时两个字段为 null。

联系人分组保存时 `sort` 为可选字段。更新分组只改名称时不会把原排序重置成 0。

## 通知

站内通知第一版：

- `GET /api/v1/notifications`：分页查询当前用户通知，可按 `isRead / type` 过滤。
- `GET /api/v1/notifications/unread-count`：未读数。
- `GET /api/v1/notifications/unread-summary`：返回总未读数与按通知类型分组的未读数。
- `POST /api/v1/notifications/{id}/read`：单条已读。
- `POST /api/v1/notifications/read-all`：全部已读。
- `DELETE /api/v1/notifications/{id}`：删除自己的单条通知。
- `DELETE /api/v1/notifications/read`：清理自己的全部已读通知。
- `POST /api/v1/admin/system/notifications`：管理端发送系统通知；`userId` 为空时发给全部启用用户。

通知列表直接返回 `actorNickname / actorAvatar`，客户端无需再为每页触发人批量查用户。

当前自动产生通知的动作：好友申请、好友申请通过、关注、Blog 评论/回复/点赞、Forum 回复/点赞、Space 评论/回复/点赞。

## 举报

- `POST /api/v1/reports`：提交举报。相同用户对相同目标已有待处理举报时直接返回原举报 Id。
- `GET /api/v1/admin/system/reports`：管理端分页查询举报。
- `PUT /api/v1/admin/system/reports/{id}/handle`：处理举报。

举报状态：`0=待处理`、`1=已处理`、`2=驳回`。

举报模块只记录治理工单，不直接反向调用 Blog / Forum / Space 隐藏内容。需要下架时继续调用对应模块自己的管理接口。

## 登录日志

`GET /api/v1/admin/system/login-logs` 分页查询登录日志，可按用户、账号、平台、成功状态和时间过滤。

当前记录公开账号登录，以及内部登录 `prepare` 的成功/失败；保存 IP、User-Agent 和失败原因摘要。OperationLog 不代替登录日志。

## ERP 收货、库存与销售

ERP 管理端继续使用 `/api/v1/admin/erp`。采购收货、正式入库和销售出库共享 `erp_inventory / erp_inventory_flow`，库存流水数量使用有符号值：采购入库为正，销售出库为负。

- `GET /goods-receipts`、`GET /goods-receipts/{id}`、`POST /goods-receipts/save`：采购收货，权限 `erp.stock.goods-receipt`。
- `POST /goods-receipts/{id}/confirm`：确认收货，高风险动作权限 `erp.stock.goods-receipt.confirm`；请求携带 `commandId + expectedRevision`。
- `GET /stock-receipts`、`GET /stock-receipts/{id}`、`POST /stock-receipts/save`：正式入库单，权限 `erp.stock.receipt`。
- `POST /stock-receipts/{id}/post`：入库过账，高风险动作权限 `erp.stock.receipt.post`；请求携带 `commandId + expectedRevision`。
- `GET /inventory`：库存余额，权限 `erp.stock.inventory`。
- `GET /inventory/flows`：库存流水，权限 `erp.stock.flow`；返回 `flowType / sourceId / sourceItemId / quantity / amount / qtyAfter / amountAfter`。
- `GET /stock-transfers`、`GET /stock-transfers/{id}`、`POST /stock-transfers/save`：同组织仓间调拨，权限 `erp.stock.transfer`。
- `POST /stock-transfers/{id}/cancel`：仅草稿可取消，权限同页面并校验 `expectedRevision`。
- `POST /stock-transfers/{id}/post`：调拨过账，高风险权限 `erp.stock.transfer.post`；请求携带 `commandId + expectedRevision`，同事务扣调出仓、增调入仓并写成对 `TRANSFER_OUT / TRANSFER_IN` 流水。
- `GET /sales-orders`、`GET /sales-orders/{id}`、`POST /sales-orders/save`：销售订单，权限 `erp.sales.order`。
- `GET /deliveries`、`GET /deliveries/{id}`、`POST /deliveries/save`：销售发货，权限 `erp.sales.delivery`。
- `POST /deliveries/{id}/post`：销售出库过账，权限 `erp.sales.delivery.post`；使用移动平均成本扣减库存金额并写 `SALE_OUT` 流水。

收货确认只累计采购订单合格收货量，正式入库过账才增加现存量。仓间调拨按源仓移动平均成本原值转移，数量和库存金额在两仓之间守恒。销售出库过账时再次校验销售订单剩余数量与可用库存；全部订单行交付完成后订单进入 `COMPLETED`，否则为 `DELIVERING`。

### ERP 合同版本与签署

- `GET /api/v1/admin/erp/contracts`、`GET /api/v1/admin/erp/contracts/{id}`：合同分页与详情，页面权限 `erp.contract`。
- `POST /api/v1/admin/erp/contracts`：创建合同草稿。类型支持 `PURCHASE / SALES / PROJECT`，采购合同相对方必须是供应商，销售合同相对方必须是客户。
- `GET /api/v1/admin/erp/contracts/{id}/versions`：读取合同历史版本。
- `POST /api/v1/admin/erp/contracts/{id}/versions`：只允许草稿合同追加版本，请求携带 `expectedRevision / terms / amount`；服务端生成连续版本号与 SHA-256 checksum，历史版本不覆盖。
- `POST /api/v1/admin/erp/contracts/{id}/sign`：高风险权限 `erp.contract.sign`，请求携带 `versionId + commandId + expectedRevision`。签署后冻结指定版本，主表金额同步为签署版金额，后续不能再追加版本。

合同不会替代采购单、销售单或付款事实。本批只实现合同主档、版本和签署冻结，不提前把合同金额写入预算或应付。数据库迁移为 `082_erp_contract.sql`。

### ERP 应付与付款申请

- `GET /api/v1/admin/erp/payables`：应付台账分页查询，权限 `erp.finance`；返回原额、调整额、已付、付款申请预占、未付余额和当前可申请余额。
- `GET /api/v1/admin/erp/payment-requests`、`GET /api/v1/admin/erp/payment-requests/{id}`：付款申请分页与详情，权限 `erp.finance`。
- `POST /api/v1/admin/erp/payment-requests/save`：新增或修改付款申请草稿；一张申请只能选择同一供应商、同一币种的应付，金额不得超过当前可申请余额，编辑使用 `expectedRevision`。
- `POST /api/v1/admin/erp/payment-requests/{id}/submit`：高风险权限 `erp.finance.payment-request.submit`；输入 `commandId + expectedRevision`，通过 Workflow V2 `erp.payment.request` 发起审批。生命周期启动时按应付 ID 固定顺序加事务行锁并预占可申请余额，批准后保留预占，退回申请人 / 驳回 / 取消 / 终止时释放。
- `POST /api/v1/admin/erp/payment-requests/{id}/cancel`：高风险权限 `erp.finance.payment-request.cancel`；草稿 / 退回 / 驳回直接取消，审批中复用 Workflow Cancel 并由生命周期释放预占。
- `GET /api/v1/admin/erp/payments`、`GET /api/v1/admin/erp/payments/{id}`：实际付款台账和应付分摊详情，查询权限 `erp.finance`。
- `POST /api/v1/admin/erp/payments`：高风险权限 `erp.finance.payment.post`；输入 `commandId / supplierId / currencyCode / amount / paidAt / channel / referenceNo / allocations[]`。金额必须等于分摊合计，同组织 `commandId` 和 `channel + referenceNo` 均防重复。

付款关联 `requestId` 时第一版必须一次执行整张已审批申请，供应商、币种、总额和每条分摊均与审批结果一致；同事务释放申请预占并把 `executionStatus` 改为 `PAID`。不关联付款申请时属于线下直付，只能使用应付的未预占余额。付款更新 `paidAmount / reservedPaymentAmount`，全额结清后应付进入 `CLOSED`。

`erp_payable` 仍不自动从收货或对账生成；银行接口后置。迁移为 `085_erp_finance_payment_request.sql`、`086_erp_payment.sql`。`seed/048_oa_seal_erp_payment_workflow_definition.sql` 提供 `erp.payment.request` 默认 Workflow V2 应用和全局路由，仅当该业务类型尚无路由时创建，不覆盖管理员配置。

## OA 会议治理

- `GET /api/v1/admin/oa/meetings`：分页查询会议，普通页面权限继续复用 `oa.manage`。
- `GET /api/v1/admin/oa/meetings/{id}`：会议详情及成员。
- `GET /api/v1/admin/oa/meetings/{id}/actions`：取消等管理处置记录。
- `POST /api/v1/admin/oa/meetings/{id}/cancel`：仅允许取消已排期会议，请求携带 `commandId + expectedRevision + reason`，独立高风险权限 `oa.meeting.cancel`。

会议取消使用 `commandId` 幂等，成功后通知参会人员。普通会议查询不另拆新的页面权限体系。

## OA 项目与任务协作

用户端项目协作继续使用 `/api/v1/oa`，只允许当前组织的项目成员访问，不走管理端台账权限。

- `GET /api/v1/oa/projects`：分页查询当前用户参与的项目，支持 `keyword / status`。
- `GET /api/v1/oa/projects/{id}`：项目详情及成员。
- `POST /api/v1/oa/projects`：创建项目；创建人自动成为 `OWNER`，初始成员必须是当前组织有效员工。
- `PUT /api/v1/oa/projects/{id}/members`：负责人覆盖维护成员，请求携带 `expectedRevision`；负责人不能移除，待移除成员仍有未完成任务时拒绝。
- `GET /api/v1/oa/projects/{projectId}/tasks`：分页查询项目任务，支持 `status / assigneeUserId`。
- `POST /api/v1/oa/projects/{projectId}/tasks`：新增任务；负责人必须是项目成员，父任务必须属于同一项目。
- `PUT /api/v1/oa/projects/{projectId}/tasks/{id}`：修改未完成任务，请求携带 `expectedRevision`；调整父任务时一次读取项目任务树并在内存检查循环关系。
- `POST /api/v1/oa/projects/{projectId}/tasks/{id}/complete`：完成任务，请求携带 `commandId + expectedRevision`；相同命令重复提交幂等。

项目成员是协作可见边界。普通任务编辑不能直接写 `DONE`，完成状态只能经过独立完成命令；数据库迁移为 `076_oa_collaboration.sql`。

## OA 知识文档

知识文档继续使用用户端 `/api/v1/oa`。首版只实现团队可见文档和只追加版本，不把知识内容塞回项目表，也不允许覆盖历史版本。

- `GET /api/v1/oa/knowledge-documents`：分页查询可访问文档，支持 `keyword / projectId / status`。项目文档仅项目成员可见；无项目文档仅当前组织有效员工可见。
- `GET /api/v1/oa/knowledge-documents/{id}`：文档详情并返回当前版本。
- `POST /api/v1/oa/knowledge-documents`：创建文档元数据，`projectId` 可空；首版 `visibility` 只接受 `TEAM`。
- `GET /api/v1/oa/knowledge-documents/{id}/versions`：分页读取历史版本，按版本号倒序。
- `POST /api/v1/oa/knowledge-documents/{id}/versions`：追加版本，请求携带 `expectedRevision / content / versionNote?`；服务端计算 SHA-256 `checksum`，条件递增文档 Revision 并切换 `currentVersionId`，历史版本不修改。

项目文档的编辑权限继承项目成员边界；独立团队文档要求当前账号是当前组织有效员工。数据库迁移为 `077_oa_knowledge.sql`。

## OA 公文与传阅

公文管理端使用 `/api/v1/admin/oa/official-documents`，用户传阅使用 `/api/v1/oa/circulations`。电子签章仍后置，不与本批版次冻结混在一起。

- `GET /api/v1/admin/oa/official-documents`、`GET /api/v1/admin/oa/official-documents/{id}`：公文分页与详情，普通页面权限 `oa.official-document`。
- `POST /api/v1/admin/oa/official-documents`：创建 `INCOMING / OUTGOING` 公文草稿。
- `GET /api/v1/admin/oa/official-documents/{id}/revisions`：读取历史版次。
- `POST /api/v1/admin/oa/official-documents/{id}/revisions`：仅草稿可追加版次，请求携带 `expectedRevision + content`，服务端生成连续版本号和 SHA-256 checksum。
- `POST /api/v1/admin/oa/official-documents/{id}/issue`：高风险权限 `oa.official-document.issue`；请求显式提供 `documentNo + revisionId + commandId + expectedRevision`。Core 不猜公文编号规则，签发后冻结指定版次并禁止继续追加版本。
- `POST /api/v1/admin/oa/official-documents/{id}/archive`：高风险权限 `oa.official-document.archive`；仅已签发且未归档公文可归档。
- `POST /api/v1/admin/oa/official-documents/{id}/circulations`：针对已签发、未归档的冻结版次建立传阅，接收人一次批量校验为当前组织有效员工。
- `GET /api/v1/oa/circulations`、`GET /api/v1/oa/circulations/{id}`：当前用户收到的传阅及冻结正文。
- `POST /api/v1/oa/circulations/{id}/acknowledge`：指定接收人签收，输入 `revisionId + commandId + comment?`；重复签收不覆盖首次签收时间和意见，全部接收人签收后传阅自动进入 `CLOSED`。

数据库迁移为 `081_oa_official_document.sql`。归档不会删除历史传阅；已归档公文不能再创建新传阅。

## OA 用印申请与执行

用户申请使用 `/api/v1/oa/seal-requests`，印章和用印台账管理使用 `/api/v1/admin/oa`。审批状态与实际用印状态是两类事实。

- `GET /api/v1/oa/seals`：当前组织启用印章选项，只返回 `id / code / name`，供员工填写申请。
- `GET /api/v1/oa/seal-requests`、`GET /api/v1/oa/seal-requests/{id}`：当前用户的用印申请分页与详情。
- `POST /api/v1/oa/seal-requests/save`：新增或编辑 `DRAFT / REJECTED` 用印申请，输入印章、文件标题、份数、事由和 `expectedRevision`。
- `POST /api/v1/oa/seal-requests/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.seal` 提交审批；组织 ID 参与路由解析，重复命令幂等，审批生命周期只维护申请状态，不写实际用印结果。
- `POST /api/v1/oa/seal-requests/{id}/cancel`：草稿直接取消；审批中复用 Workflow Cancel。已经执行用印的申请不能撤销。
- `GET /api/v1/admin/oa/seals`、`POST /api/v1/admin/oa/seals/save`：印章主数据查询 / 保存，权限 `oa.seal.manage`；保管人必须是当前组织有效员工。
- `GET /api/v1/admin/oa/seal-requests`、`GET /api/v1/admin/oa/seal-requests/{id}`：管理端用印台账，权限 `oa.seal.manage`。
- `POST /api/v1/admin/oa/seal-requests/{id}/execute`：高风险权限 `oa.seal.execute`；仅审批通过且未执行的申请可登记实际用印，输入 `commandId + copies + expectedRevision`，重复命令幂等，实际份数不能超过审批份数。

数据库迁移为 `083_oa_seal.sql`。本批不接电子签章，也不把实际用印事件回写成审批结果；`seed/048_oa_seal_erp_payment_workflow_definition.sql` 提供 `oa.seal` 默认 Workflow V2 应用和全局路由，仅在尚无路由时创建。

## OA 办公用品领用

用品申请使用用户端 `/api/v1/oa`，用品主数据、补库存、发放与流水使用管理端 `/api/v1/admin/oa`。审批只决定“是否允许领用”，实际扣库存发生在独立发放命令。

- `GET /api/v1/oa/supplies`：当前组织启用办公用品选项，返回当前可用余额供申请人参考。
- `GET /api/v1/oa/supply-requests`、`GET /api/v1/oa/supply-requests/{id}`：本人领用申请分页 / 详情。
- `POST /api/v1/oa/supply-requests/save`：新增或修改 `DRAFT / REJECTED` 申请；明细同一用品只能一行，数量必须大于零。
- `POST /api/v1/oa/supply-requests/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.supply` 提交审批。
- `POST /api/v1/oa/supply-requests/{id}/cancel`：草稿 / 驳回直接取消，审批中复用 Workflow Cancel；已实际发放不能撤销。
- `GET /api/v1/admin/oa/supplies`、`POST /api/v1/admin/oa/supplies/save`：用品主数据，权限 `oa.supply.manage`；普通保存不允许直接改库存余额。
- `POST /api/v1/admin/oa/supplies/{id}/receive`：高风险权限 `oa.supply.stock-in`；输入 `quantity + commandId + expectedRevision`，增加余额并追加 `IN` 流水。
- `GET /api/v1/admin/oa/supply-requests`、`GET /api/v1/admin/oa/supply-requests/{id}`：管理端领用台账，权限 `oa.supply.manage`。
- `POST /api/v1/admin/oa/supply-requests/{id}/issue`：高风险权限 `oa.supply.issue`；输入 `commandId + expectedRevision + items[{requestItemId,quantity}]`。必须覆盖全部申请行，每行实际发放量不得超过审批量。
- `GET /api/v1/admin/oa/supply-flows`：用品库存流水，支持 `supplyId / direction` 筛选。

发放按用品 ID 固定顺序加事务行锁；余额扣减、实际发放量、流水和申请执行状态原子提交，库存不足整单失败。申请审批状态与 `executionStatus=PENDING/ISSUED` 分离。数据库迁移为 `088_oa_supply.sql`；`seed/051_oa_supply_workflow_definition.sql` 只在没有 `oa.supply` 路由时补默认 Workflow V2 路由。

## OA 加班申请

加班申请继续使用用户端 `/api/v1/oa`，管理端台账使用 `/api/v1/admin/oa`。第一版只负责申请与审批，不直接写考勤事实或薪资结算结果。

- `GET /api/v1/oa/overtimes`、`GET /api/v1/oa/overtimes/{id}`：本人加班申请分页与详情。
- `POST /api/v1/oa/overtimes/save`：新增或修改 `DRAFT / REJECTED` 加班申请；输入 `startAt / endAt / durationMinutes / settlementType / reason / expectedRevision`。`durationMinutes` 必须大于 0 且不能超过申请时间范围，`settlementType` 只支持 `TIME_OFF / PAYMENT`。
- `POST /api/v1/oa/overtimes/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.overtime` 提交审批。相同 `commandId` 重试由 Runtime 先返回原流程实例，不在业务状态校验前误拦截。
- `POST /api/v1/oa/overtimes/{id}/cancel`：草稿 / 驳回直接取消，审批中复用 Workflow Cancel。
- `GET /api/v1/admin/oa/overtimes`：管理端加班台账，沿用 `/api/v1/admin/oa/**` 的 `oa.manage` 权限，可按申请人、状态、时间和关键字筛选。

数据库迁移为 `090_oa_overtime.sql`；`seed/052_oa_overtime_workflow_definition.sql` 仅在没有 `oa.overtime` 路由时补默认 Workflow V2 应用与全局路由。加班申请带 `revision`，Workflow 生命周期变更同步推进版本；本批不实现排班工时计算、调休余额或薪资发放。

## OA 证照借用

证照主数据由管理端维护，借用申请、保管员确认借出与归还使用用户端 `/api/v1/oa`。审批状态与实际占用状态分离。

- `GET /api/v1/oa/certificates`：当前组织启用且未过期的证照选项。
- `GET /api/v1/oa/certificate-loans`、`GET /api/v1/oa/certificate-loans/{id}`：本人证照借用申请分页 / 详情。
- `POST /api/v1/oa/certificate-loans/save`：新增或修改 `DRAFT / REJECTED` 申请，输入 `certificateId + expectedReturnAt + expectedRevision`。
- `POST /api/v1/oa/certificate-loans/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.certificate-loan` 提交审批。
- `POST /api/v1/oa/certificate-loans/{id}/cancel`：草稿 / 驳回直接取消，审批中复用 Workflow Cancel；已经借出或归还不能撤销。
- `POST /api/v1/oa/certificate-loans/{id}/borrow`：证照保管员确认实际借出，输入 `commandId + expectedRevision`；只允许审批通过申请，同一证照同时只能存在一条 `BORROWED`。
- `POST /api/v1/oa/certificate-loans/{id}/return`：证照保管员确认归还，输入 `commandId + expectedRevision`；只允许当前 `BORROWED` 记录。
- `GET /api/v1/admin/oa/certificates`、`POST /api/v1/admin/oa/certificates/save`：证照主数据，权限 `oa.certificate.manage`。证照借出期间不能停用或更换保管人。

借出 / 归还命令均幂等；实际借出在事务内锁证照主记录，并由数据库部分唯一索引兜底资源唯一占用。迁移为 `091_oa_certificate_loan.sql`，权限种子为 `seed/053_oa_certificate_permissions.sql`，默认审批路由为 `seed/054_oa_certificate_workflow_definition.sql`。

## OA 资产借用

资产主数据由管理端维护，借用申请、保管员确认借出与归还使用用户端 `/api/v1/oa`。第一版只覆盖可借用资产，不扩展折旧、盘点和资产财务账。

- `GET /api/v1/oa/assets`：当前组织启用资产选项，返回资产编号、名称和规格。
- `GET /api/v1/oa/asset-loans`、`GET /api/v1/oa/asset-loans/{id}`：本人资产借用申请分页 / 详情。
- `POST /api/v1/oa/asset-loans/save`：新增或修改 `DRAFT / REJECTED` 申请，输入 `assetId + purpose + expectedReturnAt + expectedRevision`。
- `POST /api/v1/oa/asset-loans/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.asset-loan` 提交审批。
- `POST /api/v1/oa/asset-loans/{id}/cancel`：草稿 / 驳回直接取消，审批中复用 Workflow Cancel；已经借出或归还不能撤销。
- `POST /api/v1/oa/asset-loans/{id}/borrow`：资产保管员确认实际借出；只允许审批通过申请，同一资产同时只能存在一条 `BORROWED`。
- `POST /api/v1/oa/asset-loans/{id}/return`：资产保管员确认归还；只允许当前 `BORROWED` 记录。
- `GET /api/v1/admin/oa/assets`、`POST /api/v1/admin/oa/assets/save`：资产主数据，权限 `oa.asset.manage`。资产借出期间不能停用或更换保管人。

借出 / 归还使用 `commandId + expectedRevision`，事务内锁资产主记录，并由部分唯一索引兜底资源唯一占用。迁移为 `092_oa_asset_loan.sql`，权限种子为 `seed/056_oa_asset_permissions.sql`，默认审批路由为 `seed/057_oa_asset_workflow_definition.sql`。

## OA 车辆申请与调度

车辆申请与实际调度分离。申请人可选择意向车辆，也可不指定；审批通过只代表允许用车，最终车辆与司机由管理端派车时确定。

- `GET /api/v1/oa/vehicles`：当前组织启用车辆选项，返回车牌、名称和核载人数。
- `GET /api/v1/oa/vehicle-requests`、`GET /api/v1/oa/vehicle-requests/{id}`：本人用车申请分页 / 详情。
- `POST /api/v1/oa/vehicle-requests/save`：新增或修改 `DRAFT / REJECTED` 申请，输入 `vehicleId? + startAt + endAt + destination + passengerCount + purpose + expectedRevision`。
- `POST /api/v1/oa/vehicle-requests/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.vehicle` 提交审批。
- `POST /api/v1/oa/vehicle-requests/{id}/cancel`：草稿 / 驳回直接取消，审批中复用 Workflow Cancel；已经派车后不允许申请人撤销。
- `GET /api/v1/admin/oa/vehicles`、`POST /api/v1/admin/oa/vehicles/save`：车辆主数据，权限 `oa.vehicle.manage`。
- `GET /api/v1/admin/oa/vehicle-requests`：管理端用车申请与派车结果台账，权限 `oa.vehicle.manage`。
- `POST /api/v1/admin/oa/vehicle-requests/{id}/dispatch`：审批通过后派车，输入 `commandId + vehicleId + driverEmployeeId + expectedRevision`，权限 `oa.vehicle.dispatch`。
- `POST /api/v1/admin/oa/vehicle-dispatches/{id}/depart`：登记实际出车与起始里程，权限 `oa.vehicle.dispatch`。
- `POST /api/v1/admin/oa/vehicle-dispatches/{id}/return`：登记归车与结束里程，`endKm >= startKm`，并释放车辆时间占用，权限 `oa.vehicle.dispatch`。

派车事务先锁车辆主记录，再按 `[startAt,endAt)` 检查 `oa_resource_booking` 的 HELD 占用并写 booking，避免无锁先查再插产生重复预约；相邻时间段允许接续。迁移为 `093_oa_vehicle_dispatch.sql`，权限种子为 `seed/058_oa_vehicle_permissions.sql`，默认审批路由为 `seed/059_oa_vehicle_workflow_definition.sql`。

## OA 访客申请

访客申请只覆盖内部预约、审批、到访和离开登记，不接门禁、访客机、证件识别或二维码核验。联系方式属于敏感信息，仅本人申请接口和具备 `oa.visitor.manage` 的管理端接口返回；第一版不自动删除历史记录，保留周期由后续合规策略统一确定。

- `GET /api/v1/oa/visitor-hosts`：当前组织有效受访员工选项。
- `GET /api/v1/oa/visitor-requests`、`GET /api/v1/oa/visitor-requests/{id}`：本人访客申请分页 / 详情。
- `POST /api/v1/oa/visitor-requests/save`：新增或修改 `DRAFT / REJECTED` 申请，输入 `visitorName + contact? + hostEmployeeId + startAt + endAt + purpose + expectedRevision`。
- `POST /api/v1/oa/visitor-requests/{id}/submit`：输入 `commandId + expectedRevision`，通过 Workflow V2 `oa.visitor` 提交审批。
- `POST /api/v1/oa/visitor-requests/{id}/cancel`：草稿 / 驳回直接取消，审批中复用 Workflow Cancel；已经到访或离开后不能撤销。
- `GET /api/v1/admin/oa/visitors`：管理端访客台账，返回联系方式，权限 `oa.visitor.manage`。
- `POST /api/v1/admin/oa/visitors/{id}/arrive`：审批通过后登记实际到访，输入 `commandId + expectedRevision`。
- `POST /api/v1/admin/oa/visitors/{id}/leave`：仅已到访记录可登记离开，输入 `commandId + expectedRevision`。

审批状态与实际 `PENDING / ARRIVED / LEFT` 执行状态分离；到访 / 离开命令支持同 `commandId` 幂等重放。迁移为 `094_oa_visitor.sql`，权限种子为 `seed/060_oa_visitor_permissions.sql`，默认审批路由为 `seed/061_oa_visitor_workflow_definition.sql`。

## School 管理端第一阶段

School 使用 `businessSystemCode=school`。AdminWeb / ExtJS 共用逻辑菜单码与业务权限码。

第一阶段基础资料权限按页面拆分：

- `/api/v1/admin/school/org/schools`：`school.org.school`。
- `/api/v1/admin/school/org/campuses`：`school.org.campus`。
- `/api/v1/admin/school/org/departments`：`school.org.department`。
- `/api/v1/admin/school/academic/majors`：`school.academic.major`。
- `/api/v1/admin/school/academic/grades`：`school.academic.grade`。
- `/api/v1/admin/school/academic/classes`：`school.academic.class`。
- `/api/v1/admin/school/academic/terms`：`school.academic.term`。
- `/api/v1/admin/school/academic/courses`：`school.academic.course`。
- `/api/v1/admin/school/academic/classrooms`：`school.academic.classroom`。
- `/api/v1/admin/school/people/teachers`：`school.people.teacher`。
- `/api/v1/admin/school/people/students`：`school.people.student`。

第二阶段教学运行：

- `/api/v1/admin/school/teaching/offerings`：开课计划，`school.teaching.offering`。
- `/api/v1/admin/school/teaching/classes`：教学班，`school.teaching.class`。
- `/api/v1/admin/school/teaching/schedules`：课表，`school.teaching.schedule`。
- `/api/v1/admin/school/teaching/enrollments`：选课，`school.teaching.enrollment`。
- `/api/v1/admin/school/teaching-operation/sessions`：实际课次，`school.teaching.session`。
- `POST /api/v1/admin/school/teaching-operation/sessions/generate`：按学期课表批量展开实际课次，权限同 `school.teaching.session`。
- `/api/v1/admin/school/teaching-operation/attendance`：考勤，`school.teaching.attendance`。
- `/api/v1/admin/school/teaching-operation/leaves`：学生请假，`school.student.leave`。
- `/api/v1/admin/school/teaching-operation/exams`：考试与考试成绩，`school.teaching.exam`。
- `/api/v1/admin/school/teaching-operation/grades`：课程成绩，普通录入 / 提交使用 `school.teaching.grade`。
- `POST .../grades/{teachingClassId}/publish`：成绩发布，独立高风险权限 `school.grade.publish`。
- `POST .../grades/correct`：已发布成绩更正，独立高风险权限 `school.grade.correct`，并写更正审计。

学生事务：

- `/api/v1/admin/school/student/dormitory/*`：宿舍楼、房间、床位、入住 / 调宿 / 退宿，`school.student.dormitory`。
- `/api/v1/admin/school/student/academic-changes`：学籍异动分页 / 新增，`school.student.academic-change`。
- `GET /api/v1/admin/school/student/academic-changes/{id}`：学籍异动详情。
- `POST /api/v1/admin/school/student/academic-changes/{id}/cancel`：撤销本人待审核申请，权限同页面。
- `POST /api/v1/admin/school/student/academic-changes/{id}/review`：审核通过 / 驳回，独立高风险权限 `school.student.academic-change.review`；请求携带 `commandId + expectedRevision`。
- `GET /api/v1/admin/school/training-plans`、`GET /api/v1/admin/school/training-plans/{id}?schoolId=`：培养方案分页与详情，权限 `school.student.graduation`。
- `GET /api/v1/admin/school/training-plans/options`：培养方案候选项，查询参数与列表相同，可用 `status=PUBLISHED` 过滤。返回项包含 `status`，审查签不必为了区分草稿再查一次列表。
- `POST /api/v1/admin/school/training-plans/save`：新增或修改培养方案草稿；按学校、专业、年级和版本维护课程清单、毕业总学分及显式 `passScore`。已发布版本不能覆盖修改。
- `POST /api/v1/admin/school/training-plans/{id}/publish`：高风险权限 `school.student.graduation.plan-publish`；输入 `schoolId + commandId + expectedRevision`，发布后冻结版本。
- `GET /api/v1/admin/school/graduation-checks`、`GET /api/v1/admin/school/graduation-checks/{id}?schoolId=`：毕业资格审查历史，权限 `school.student.graduation`。
- `POST /api/v1/admin/school/graduation-checks`：高风险权限 `school.student.graduation.check`；输入 `schoolId + trainingPlanId + commandId + studentIds[]`。审查只读取已发布成绩，重复课程取已发布最高成绩，课程是否通过使用培养方案冻结的 `passScore`，毕业总学分只统计方案内课程。

学籍异动类型固定为 `SUSPEND / RESUME / WITHDRAW / TRANSFER`。同一学生同一时刻只允许一条 `PENDING` 申请；审核通过后才更新学生主档状态 / 班级与 `academic_revision`，普通学生档案保存不能绕过该状态机。

毕业审查结果为 `PASS / FAIL / MANUAL_REVIEW`。专业或年级与方案不一致时进入人工复核；必修课未通过、方案内学分不足或学籍状态异常会返回可解释 `issues`。每次审查持久化当时的学生学籍版本、培养方案版本、及格线和成绩快照，不直接把学生主档改成“已毕业”。迁移为 `087_school_graduation.sql`。

保存统一使用对应资源下的 `/save`，删除使用 `DELETE /{id}`。School 业务数据只写 `school_*` 表，不读取平台 Organization / Employee / Profile 作为学校主数据。

账号绑定管理：

- `GET /api/v1/admin/school/people/account-bindings`：分页查询教师 / 学生账号绑定，权限 `school.people.binding`。
- `POST /api/v1/admin/school/people/account-bindings/save`：新增或修改绑定。
- `DELETE /api/v1/admin/school/people/account-bindings/{id}`：删除绑定。

## School 用户端

用户端统一前缀：`/api/v1/school`。当前登录账号通过 `school_account_binding` 映射到教师或学生主体。客户端不能通过提交 `teacherId / studentId` 越权访问其他主体。

公共：

- `GET /api/v1/school/me`：当前账号可用 School 身份。

学生：

- `GET /api/v1/school/student/dashboard`
- `GET /api/v1/school/student/schedule`
- `GET /api/v1/school/student/attendance`
- `GET /api/v1/school/student/leaves`
- `POST /api/v1/school/student/leaves`
- `POST /api/v1/school/student/leaves/{id}/cancel`
- `GET /api/v1/school/student/exams`
- `GET /api/v1/school/student/grades`：只返回已发布成绩。
- `GET /api/v1/school/student/academic-overview`：学籍、已发布成绩、考勤、请假、宿舍综合概览。
- `GET /api/v1/school/student/grade-summaries`：按学期返回学分、平均分和加权 GPA。
- `GET /api/v1/school/student/courses/{teachingClassId}`：本人已选教学班课程详情，包含教师、实际课次、考勤统计、考试和已发布总评。
- `GET /api/v1/school/student/today`：今日课程和当前真实待办；待办直接由请假、未来 7 天考试等业务状态实时聚合。
- `GET /api/v1/school/student/dormitory`
- `GET /api/v1/school/student/dormitory/history`

教师：

- `GET /api/v1/school/teacher/dashboard`
- `GET /api/v1/school/teacher/advisor/dashboard`：班主任 / 辅导员工作台，汇总本人负责行政班、学生数、待审批请假和轻量异常学生数量。
- `GET /api/v1/school/teacher/teaching-classes`
- `GET /api/v1/school/teacher/teaching-classes/{id}`：当前教师本人教学班详情。
- `GET /api/v1/school/teacher/teaching-classes/{id}/students`：当前教师本人教学班学生名单。
- `GET /api/v1/school/teacher/teaching-classes/{id}/stats`：课次、考勤、考试、成绩统计。
- `GET /api/v1/school/teacher/teaching-classes/{id}/grade-distribution`：当前在读学生成绩录入状态、平均 / 最高 / 最低分和分数段统计。
- `GET /api/v1/school/teacher/teaching-classes/{id}/attendance-trend?take=20`：最近课次考勤趋势，`take` 限制为 1-100。
- `GET /api/v1/school/teacher/teaching-classes/{teachingClassId}/students/{studentId}`：查看本人教学班内单个学生的本课程学习情况。
- `GET /api/v1/school/teacher/schedule`
- `GET /api/v1/school/teacher/today`：今日课程、点名完成度和当前本人可处理的请假 / 成绩待办。
- `GET /api/v1/school/teacher/sessions/{sessionId}/attendance`
- `POST /api/v1/school/teacher/attendance`
- `GET /api/v1/school/teacher/leaves`
- `POST /api/v1/school/teacher/leaves/{id}/review`
- `GET /api/v1/school/teacher/exams`
- `GET /api/v1/school/teacher/exams/{examId}/scores`
- `POST /api/v1/school/teacher/exam-scores`
- `GET /api/v1/school/teacher/grades`
- `POST /api/v1/school/teacher/grades/save`
- `POST /api/v1/school/teacher/grades/submit`

教师端只能操作本人任课教学班；请假审批仅允许审批本人担任班主任 / 辅导员的行政班学生。成绩发布和已发布成绩更正仍保留在管理端高风险动作权限，不下放到普通教师用户端。

普通任课教师查看单个学生课程详情时，只返回与当前教学班相关的考勤、考试、总评，以及当前学期请假的日期 / 类型 / 状态，不返回请假原因。

管理首页：

- `GET /api/v1/admin/school/dashboard?schoolId=`：School 管理首页聚合统计，权限 `school.home`。
- `GET /api/v1/admin/school/dashboard/departments?schoolId=&termId=`：院系统计，返回专业、教师、学生、课程、教学班数量。
- `GET /api/v1/admin/school/dashboard/majors?schoolId=&termId=`：专业统计，返回学生、行政班、已发布成绩和平均分。
- `GET /api/v1/admin/school/dashboard/term-operation?schoolId=&termId=`：学期教学运行统计。未传 `termId` 时使用当前学期。
- `GET /api/v1/admin/school/dashboard/student-warnings?schoolId=&termId=&absenceThreshold=3&failedCourseThreshold=2`：学生轻量预警。
- `GET /api/v1/admin/school/dashboard/students/{studentId}/academic-record?schoolId=`：学生全量学业档案，包含学籍、各学期成绩、课程、学分、GPA、缺勤和请假统计。
- `GET /api/v1/admin/school/dashboard/teachers/{teacherId}/teaching-record?schoolId=`：教师教学档案，按学期汇总教学班、选课、课次、考试和已发布成绩。
- `GET /api/v1/admin/school/dashboard/classes/{classId}?schoolId=&termId=`：行政班详情，返回班主任、学生数、待审批请假和预警学生数。
- `GET /api/v1/admin/school/dashboard/departments/{departmentId}?schoolId=&termId=`：院系详情，包含院系统计和专业明细。
- `GET /api/v1/admin/school/dashboard/term-teaching-classes?schoolId=&termId=&departmentId=&teacherId=&status=&pageIndex=&pageSize=`：学期教学班总览，支持院系、教师和状态筛选。

学生预警当前只使用可解释的现有业务数据：当前学期缺勤次数、已发布不及格课程数。默认阈值为缺勤 `>=3`、不及格课程 `>=2`，调用方可以调整；接口不写入预警表，也不把阈值作为学校固定规则持久化。

学生学业档案和教师教学档案都由现有教学数据实时聚合，不建立冗余档案快照表。学期教学班总览使用分页查询，避免一次加载整学期全部教学班。

GPA 仅使用已经持久化的 `gradePoint`，按课程学分 `credits` 加权，不由 API 自行定义分数到绩点的换算公式。

成绩分布的 `90+ / 80-89 / 70-79 / 60-69 / <60` 只用于统计展示，不作为 GPA、及格规则或其他业务规则来源。

## CloudDisk 容量

网盘目录：

- `GET /api/v1/disk/entries?parentId=`：兼容原数组接口，目录始终排在文件前面。
- `GET /api/v1/disk/entries/page?pageIndex=1&pageSize=20&parentId=&keyword=`：分页查询当前目录，支持名称搜索，目录优先、同类型按名称排序。

网盘文件下载和公开分享文件下载均支持 HTTP Range，可用于视频 / 音频拖动播放。

分享地址配置：

- `cloud_disk.share_page_base_url`：分享页面基址，例如 `https://www.example.com`。
- 配置后 `DiskShareDto.shareUrl` 返回 `{base}/disk/share/{token}`；未配置或配置无效时返回 `/disk/share/{token}` 相对页面地址。
- 公开分享数据接口仍为 `GET /api/v1/disk/public/{token}`；分享内文件继续通过 DTO 的 `contentUrl` 访问，两者不复用 `shareUrl`。

`GET /api/v1/disk/usage` 返回：

```text
fileCount
totalBytes
quotaBytes
remainingBytes
```

默认配额由 `sys_config` 维护：

- `cloud_disk.default_quota_bytes`：普通会员，默认 5GB。
- `cloud_disk.super_member_quota_bytes`：超级会员，默认 100GB。
- `cloud_disk.share_page_base_url`：公开分享页面根地址，默认空。
- `cloud_disk.public_base_url`：旧配置保留兼容历史环境，不再决定 `DiskShareDto.shareUrl`。

文件上传和物理文件登记都会在写入前校验剩余容量。

## 系统清理

`system.cleanup` 默认每天 03:00 执行一次：

- 删除已过期 Refresh Token。
- 清理超过 `system.operation_log.retention_days` 的操作日志。
- 清理超过 `system.login_log.retention_days` 的登录日志。

两个日志保留天数默认都是 180 天，由 `sys_config` 维护。


## 登录匿名访问与失败文案

`POST /api/v1/internal/auth/prepare`、`POST /api/v1/internal/auth/login`、`POST /api/v1/auth/login` 允许匿名访问，不要求先取得 Token，登录 Controller 不验证防伪票据。prepare 校验账号密码并返回短期登录票据与组织清单，internal login 校验该票据及所选组织。

凭据无效返回 HTTP 401、`code=1100001`，`msg=账号或密码错误，或账号不可用。`；内部登录票据无效返回同一状态码及错误码，文案为 `登录票据无效或已过期，请重新输入账号密码。`。均显式返回 `success/msg/code/data`，避免 MVC ProblemDetails 覆盖业务失败信息。

门户/H5 的普通用户功能按接口使用 `[Authorize]` 校验登录，公开内容仍允许匿名；不要求内部员工身份或管理菜单权限。资源归属、成员身份等业务限制仍由业务服务检查。`/api/v1/**` 与 `/api/v2/**` 的认证失败都返回统一 `success/msg/code/data` 包络；`/api/v1/admin/**` 与 `/api/v2/admin/**` 均要求 internal 平台身份及管理权限。

## Poll 公共投票

Poll 使用独立 `/api/v2/polls` 契约，不把 `poll_id` 塞进 Forum / Space 等业务主表。业务对象通过代码注册的 Binding Provider 绑定，禁止客户端万能 attach。

用户接口：

- `POST /api/v2/polls`：创建草稿。支持 `single / multiple`；多选使用 `minChoices / maxChoices`，单选固定为 1/1；`allowChange` 决定已投用户是否允许改票；单 Poll 最多 100 个选项。
- `PUT /api/v2/polls/{id}`：仅草稿可编辑，并使用 `expectedRevision` 防并发覆盖。
- `POST /api/v2/polls/{id}/publish`、`POST /api/v2/polls/{id}/close`：请求体 `{ expectedRevision }`，状态与 Revision 条件更新。
- `GET /api/v2/polls/{id}`：投票定义与选项，不返回票数。
- `POST /api/v2/polls/{id}/ballots`：请求体 `optionIds[] + clientCommandId + expectedRevision?`；首次投票不要求 `expectedRevision`，改票时必须匹配当前 ballot Revision。改票只调整新增/移除选项计数，旧选择不残留。
- `GET /api/v2/polls/{id}/my-ballot`：当前用户有效 ballot。
- `GET /api/v2/polls/{id}/result`：结果读取只使用缓存计数，不扫描 ballot 事实表；支持 `always / after_vote / after_end / admin_only`，不可见时返回 `visible=false` 且不返回计数。

管理接口：

- `GET /api/v2/admin/polls`：分页查询 Poll 主表，不扫描 ballot 事实表；支持标题、状态、创建人筛选。
- `GET /api/v2/admin/polls/{id}`：返回 Poll、选项、Binding 和最近 20 条治理审计，不返回 ballot 大列表。
- `POST /api/v2/admin/polls/{id}/close`：管理员关闭，要求 `expectedRevision + reason`。
- `POST /api/v2/admin/polls/{id}/invalidate-ballot`：按 `ballotId + expectedRevision` 作废异常票，保留 ballot/choice 事实和治理审计，同时回退缓存计数。
- `POST /api/v2/admin/polls/{id}/recount`：要求 `reason`，单 Poll 从有效 ballot/choice 事实集合回算缓存计数。
- `/api/v2/admin/**` 与 v1 管理接口使用同一 internal + 动态权限链；Poll 管理权限码为 `content.poll`。

Binding 首批入口：

- `POST /api/v2/forum/topics/{id}/polls/{pollId}`、`GET /api/v2/forum/topics/{id}/poll`。
- `POST /api/v2/space/posts/{id}/polls/{pollId}`、`GET /api/v2/space/posts/{id}/poll`。
Forum / Space / Circle 自己实现 `IPollBindingProvider` 并批量返回可读/可投 TargetId；Poll 不依赖源业务表。Activity 后续继续实现同一 Provider，不修改 Poll 主表和投票核心。
Forum / Space 自己实现 `IPollBindingProvider` 并批量返回可读/可投 TargetId；Poll 不依赖源业务表。未来 Circle / Activity 继续实现同一 Provider，不修改 Poll 主表和投票核心。

性能与一致性：

- `poll_ballot / poll_ballot_choice` 是事实表，`poll.total_ballots / total_choices` 与 `poll_option.vote_count` 是可回算缓存。
- 正常结果读取不执行 `COUNT(*) / GROUP BY`；投票提交批量写 choice，并通过单条 `IN (...)` 更新所选 option 计数，不循环访问数据库。
- `allowChange=true` 时 ballot 原地推进 Revision；旧 `clientCommandId` 只在发生改票时归档到 `poll_ballot_command`，普通不改票用户不增加重复 command 事实。历史 command 重放不重复计数。
- 管理作废只把 ballot 状态改为 `invalid`，历史 choice 不删除；普通结果与 recount 只统计 `status=valid`，兼顾审计与查询性能。
- `resultRevision` 每次结果变化递增，供后续缓存、ETag、SignalR 只推“结果已变化”使用。
- `101_poll_scalability.sql` 增加 `(poll_id,status,id)` 事实扫描索引及 Binding 稳定查找索引。
- `102_poll_governance.sql` 增加改票 command 历史与治理审计表；治理审计按 Poll/时间索引，不与普通结果热路径混用。
- `IPollMaintenanceService.RecountAsync` 仅用于治理回算：单 Poll、单事务、集合 SQL 从事实表恢复缓存计数，并要求操作人和原因；不得放入普通请求热路径。
- 当前不提前做表分区、Counter Shard 或 MQ 异步计数。单 Poll 达到千万级事实量或出现明显 Poll/Option 行锁等待时，再根据真实 `EXPLAIN / pg_stat_* / QPS` 引入分区或分片计数，API Contract 保持不变。

## Circle / Group 长期社区

Circle 使用独立 `/api/v2/circles` 契约，不复用 Forum Board、Chat Group 或 SocialContactGroup。第一阶段只提供长期社区身份、成员关系、固定治理角色和 Poll Binding；Feed、Chat Channel、Activity、自定义权限位后置。

- `POST /api/v2/circles`：创建 Circle；创建者同时成为唯一 active `owner`，`memberCount=1`。
- `GET /api/v2/circles`：公开 Circle 发现列表；`joinedOnly=true` 查询当前用户已加入 Circle，使用 `(beforeCreatedAt,beforeId) + limit` 复合 Seek，不返回总页数。
- `GET /api/v2/circles/{id}`：公开 / unlisted 可直接读取；private 仅有效成员可读。
- `PUT /api/v2/circles/{id}`：Owner / Admin 修改资料，使用 `expectedRevision` 防并发覆盖。
- `POST /api/v2/circles/{id}/close`：仅 Owner 关闭；关闭后保留历史和成员，但不再接受新成员或 Circle 投票。
- `POST /api/v2/circles/{id}/owner/transfer`：仅 Owner；新 Owner 必须是有效成员。旧 Owner 自动降为 Admin，所有权和两边角色在同一事务完成。
- `POST /api/v2/circles/{id}/join`：`open` 直接加入、`application` 创建待审申请、`invite` 拒绝自助加入。
- `POST /api/v2/circles/{id}/leave`：普通成员退出；Owner 必须先转移所有权。
- `GET /api/v2/circles/{id}/members`：有效成员使用 `(beforeJoinedAt,beforeUserId) + limit` 复合 Seek；成员关系不物理删除。
- `POST /api/v2/circles/{id}/members`、`PUT .../role`、`DELETE .../members/{userId}`：Owner / Admin 成员治理；Admin 不能创建、调整或移除其他 Admin。
- `GET /api/v2/circles/{id}/join-requests`、`POST .../{requestId}/review`：申请制 Circle 的待审队列与审批。
- `POST /api/v2/circles/{id}/polls/{pollId}`、`GET /api/v2/circles/{id}/polls/latest`：复用 Poll Binding。Owner / Admin / Moderator 可绑定；Circle-bound Poll 当前只允许有效成员投票，private Circle 非成员不能绕过 Circle 权限读取 Poll。

Circle 成员并发规则：加入 / 邀请使用 `(circle_id,user_id)` Upsert，只在成员状态真实从非 active 变成 active 时增加 `member_count`；退出 / 移除只在 active 状态真实变化时减少。成员治理、退出与 Owner 转移统一先锁 Circle 主行；数据库部分唯一索引保证每个 Circle 最多一个 active Owner。
## 2026-10-05 School 管理端候选与展示字段

资助项目新增 GET /api/v1/admin/school/aid/programs/options，详见[资助接口](School奖学金资助接口.md)。保持现有v1包络与分页，schoolId必填；轻量结果只有id/code/name，学校与显式状态筛选始终生效。

请假列表增加 studentNo/studentName，课程成绩列表增加 studentNo/studentName/teachingClassName，学籍异动列表与详情增加 studentNo/studentName/oldClassName/newClassName。名称为当前主数据名称，缺引用时为null，不改变历史记录数量，不表示新增历史快照。

这些管理页面引用学校、学期、师生、行政班Options时通过对应AlternativePermission读取；主数据维护动作权限不变。候选schoolId筛选不是学校级数据授权。本批仅完成代码与隔离服务测试，运行Host更新及真实角色HTTP鉴权仍待验。
## 操作审计连续浏览（2026-10-05）

新增 GET /api/v1/admin/system/operation-logs/stream，继续要求 system.operation-log 权限。查询：userId/orgId/method/success/keyword/startAt/endAt（均可选）、limit（默认50，1～200）、cursor（可选，最长2048）。method去空白转大写、keyword去空白，空白等同未筛选；时间统一UTC，无偏移时间沿现有UTC约定解释。

返回包络内 data={items,hasMore,nextCursor}，items沿用OperationLogDto及批量用户名称，不返回totalCount/pageIndex。首屏不传cursor；继续浏览带服务端nextCursor与相同筛选，limit可改变。新查询或自动刷新清空cursor。按createdAt DESC/id DESC排序，读取limit+1条判断续页，既有页码接口保留并补相同唯一排序。

cursor是有版本的编码查询位置，携带首屏时间上界、时间/ID锚点及查看账号/规范化筛选摘要；无效或错范围按现有业务错误处理。cursor不签名、不授予权限；当作不可信查询参数，每次仍由Host重新鉴权并按请求筛选，不能把编码摘要作为授权。已删除锚点不阻断续页。时间上界减少新写入对当前连续浏览的影响，不是MVCC快照；迟到提交、补录或历史清理可能改变后续可见行，固定报表另做快照任务。

119_operation_log_seek.sql新增全局/组织/用户的created_at+id索引；千万级在线表索引创建路线见本地数据库初始化文档。关键字仍使用路径Contains，没有完成关键词千万级性能治理。本批只完成服务隔离测试与Build，运行Host部署、启动API同步和真实HTTP角色联调仍待执行。
## 设计器用户回显与考勤登记（2026-10-05）

POST /api/v1/admin/workflow/metadata/users/lookup沿用workflow.application.view与统一包络，请求为直接GUID数组，原始数量最多200，空GUID拒绝；结果按首次出现顺序去重，返回id/name/state，缺失引用保留id并返回null名称及状态。回显包含停用历史用户，不表示可以将其作为新审批人。显式users与role按指定类型解析，不使用另一类型残留字段；新审批人必须有效且启用。

School考勤的recordedByTeacherId可空；非空时必须存在且属于课次学校，否则业务错误且不写记录。未新增教师启用状态约束或考勤纠正审计接口。用户批量启用/删除详见[用户批量操作接口](用户批量操作接口.md)。这些改动尚需运行Host更新及真实角色HTTP联调。

## 内部接口认证与权限区分（2026-10-05）

InternalPlatformMiddleware先判断认证身份：未认证返回401/code1100001与WWW-Authenticate: Bearer；已认证但Platform不为internal返回403/code1200001。两者沿统一JSON包络。此规则覆盖admin v1/v2及该中间件已有内部上下文/看板入口，不把普通互联网接口纳入内部平台。JWT验证失败/过期形成未认证身份时进入401分支；客户端401按既有单次续期及失败回登录流程，403不续期。

本批10项中间件fixture及Host独立输出Build通过，运行Host未更新，真实JWT HTTP续期仍待部署后验证。

## 2026-10-14 Feedback 用户反馈平台接口约定

### 1. 用户端（/api/v1/feedback）
- `POST /api/v1/feedback`：用户提交反馈（ProductCode/Type/Title/Description/AttachmentFileIds），登录认证必填，状态初始为 `pending`。
- `GET /api/v1/feedback/mine`：我的反馈列表，标准 PageResult 分页，按创建时间倒序。
- `GET /api/v1/feedback/{id}`：反馈详情，**仅本人或有权管理员可见**；出参 Attachments 列表包含 `fileName`、`fileSize`、`contentType` 与预计算的 `downloadUrl`；轨迹 Events 严格剔除 `internalNote`，只返回 `publicMessage`。
- `POST /api/v1/feedback/{id}/supplement`：用户追加补充说明与附件（已关闭状态禁止追加）。
- `GET /api/v1/feedback/{id}/attachments/{fileId}/download`：用户端安全附件下载与预览流。反馈必须属于当前用户，且文件的上传人必须是当前用户。提交和补充也不能挂上别人的文件。
- `GET /api/v1/feedback/products`、`GET /api/v1/feedback/types`：公开读取可选产品目录与反馈类型。
- `GET /api/v1/feedback/board`、`GET /api/v1/feedback/board/{id}`：公开建议榜。只含提交人主动公开、类型为 `feature`、且状态不是 `rejected` / `closed` 的建议。列表按票数、公开时间倒序。不返回附件、处理轨迹和内部备注。登录时 `votedByMe` 表示当前用户是否已投。
- `POST /api/v1/feedback/{id}/publish`、`POST /api/v1/feedback/{id}/unpublish`：提交人公开或撤回自己的建议。Bug 与体验反馈不能公开。已驳回或已关闭不能公开。不改变 `revision`。
- `POST /api/v1/feedback/{id}/vote`、`DELETE /api/v1/feedback/{id}/vote`：登录用户对公开建议投票或撤票。同一用户对同一建议只有一票。
- `POST /api/v1/admin/feedback/{id}/unpublish`：管理端把建议撤下公开榜，权限 `feedback.manage`。驳回或关闭时服务端也会把 `is_public` 清掉。

### 2. 管理端（/api/v1/admin/feedback，权限码 feedback.manage）
- `GET /api/v1/admin/feedback`：管理端多维筛选与分页列表。
- `GET /api/v1/admin/feedback/{id}`：管理端详情，Attachments 列表包含 `fileName`、`fileSize`、`contentType` 与管理端专有 `downloadUrl`；完整轨迹包含内部备注 `internalNote` 与处理人账号信息。
- `POST /api/v1/admin/feedback/{id}/assign`：指派处理人。
- `POST /api/v1/admin/feedback/{id}/process`：状态机流转与回复（ToStatus/PublicMessage/InternalNote/ExpectedRevision）。流转到 `rejected` 必须提供公开驳回原因；状态变更或有公开回复时触发站内系统通知。
- `GET /api/v1/admin/feedback/{id}/attachments/{fileId}/download`：管理端安全附件下载与预览流（支持图片/日志等流式预览与 Range 断点处理）。

## 2026-10-14 Literature 小说连载平台接口约定

### 1. 作品与卷章管理（/api/v1/literature）
- `POST /api/v1/literature/works`：作者创建作品，初始为 Draft，自动初始化“正文卷”。
- `PUT /api/v1/literature/works/{id}`：作者更新作品信息（仅本人）。
- `GET /api/v1/literature/works`：公开作品列表（只包含已发布作品，支持热度/总字数/最新排序）。
- `GET /api/v1/literature/works/mine`：作者本人的作品列表（包含草稿）。
- `GET /api/v1/literature/works/{id}`：作品详情与目录树（读者只看已发布章节，作者可看草稿章节；带书架状态与阅读进度）。
- `POST /api/v1/literature/works/{workId}/volumes`、`PUT /api/v1/literature/volumes/{id}`：分卷增改。
- `POST /api/v1/literature/works/{workId}/chapters`：创建章节草稿。
- `PUT /api/v1/literature/chapters/{id}/draft`：保存章节草稿（带 ExpectedRevision 乐观并发控制）。
- `GET /api/v1/literature/chapters/{id}/draft`：作者读取章节草稿。登录且必须是作品作者。不论章节是草稿、已发布还是下架，都返回 `title`、`sortOrder`、`draftContent`、`revision`。不返回已发布正文，不增加阅读量。
- `POST /api/v1/literature/chapters/{id}/publish`：发布章节，将草稿快照推至发布版，重算全书字数与章节数，并在同一事务写入 Search 投影。投影失败则发布、字数和更新通知一起回滚。作品已下架，或该章节已被管理端下架时，作者不能靠这个接口恢复公开；章节恢复走管理端状态接口。
- `GET /api/v1/literature/chapters/{id}`：章节正文阅读（未发布章节仅作者可看；已发布公开可看；带 PrevChapterId 与 NextChapterId）。已发布章节对作者也返回已发布正文，不返回未发布草稿。

### 2. 书架与阅读进度
- `POST /api/v1/literature/bookshelf/{workId}`：加入书架（幂等）。
- `DELETE /api/v1/literature/bookshelf/{workId}`：移出书架。
- `GET /api/v1/literature/bookshelf`：我的书架列表（含最新章节与用户续读进度）。
- `POST /api/v1/literature/progress`：保存阅读章节与位置。
- `GET /api/v1/literature/progress/{workId}`：读取指定作品的阅读进度。

### 3. 作品与章节评论互动（/api/v1/literature/comments）
- `GET /api/v1/literature/comments`：查询评论列表（支持 WorkId/ChapterId/RootId 筛选与 latest/hot 排序，自动回显评论者昵称与头像、当前登录人 IsLiked 状态）。
- `POST /api/v1/literature/comments`：发表作品或章节评论（支持一级根评论与多级回复，自动维护父子评论回复数）。
- `POST /api/v1/literature/comments/{id}/like`：点赞评论（幂等，自动累加 LikeCount）。
- `DELETE /api/v1/literature/comments/{id}/like`：取消点赞（自动递减 LikeCount）。
- `DELETE /api/v1/literature/comments/{id}`：删除本人的评论。

### 4. 管理端治理（/api/v1/admin/literature，权限码 literature.manage 与 literature.audit）
- `GET /api/v1/admin/literature/works`：作品治理列表。
- `GET /api/v1/admin/literature/works/{id}/chapters`：该作品全部分卷章节目录，只返回标题、排序、字数和状态，不返回草稿或已发布正文。权限 `literature.manage`。
- `POST /api/v1/admin/literature/works/{id}/status`：下架或恢复作品（需填写下架原因，下架自动从搜索索引移除）。权限 `literature.audit`。
- `POST /api/v1/admin/literature/chapters/{id}/status`：下架或恢复违规章节。权限 `literature.audit`。
- `GET /api/v1/admin/literature/comments`：多维检索全量评论（支持 WorkId/ChapterId/UserId/Status/Keyword 筛选）。权限 `literature.manage`。
- `POST /api/v1/admin/literature/comments/{id}/status`：评论状态只允许 `1` 正常、`2` 隐藏。权限 `literature.audit`。这组数字不沿用作品状态机：作品草稿是 `0`，评论没有 `0`。非法取值返回业务错误，不落库。
- 角色授权目录不收录没有菜单归属的功能动作。`literature.audit` 绑定 ExtJS 作品治理叶子，并在作品治理、评论治理、AdminWeb 小说治理上各有一颗同码按钮。目录里它挂在 `literature.manage` 那一项下面，不单独变成页面权限。

## 2026-10-14 CreativeAssets 创作素材平台接口约定

### 1. 素材与版本管理（/api/v1/creative-assets）
- `POST /api/v1/creative-assets`：创建素材（Category/Title/Description/Tags/Visibility/LicenseType），登录认证必填，初始状态为 `Draft (0)`。
- `PUT /api/v1/creative-assets/{id}`：作者更新素材基础信息（仅本人）。
- `POST /api/v1/creative-assets/{id}/versions`：发布新素材不可变版本（StorageFileId/ChangeLog），自动自增 VersionNumber，更新当前版本指向。
- `POST /api/v1/creative-assets/{id}/publish`：发布素材（至少包含一个版本后可发布，状态变更为 `Published (1)`）。
- `GET /api/v1/creative-assets`：公开素材列表（仅已发布且公开的素材，支持 Category/LicenseType/Keyword 筛选与分页）。
- `GET /api/v1/creative-assets/mine`：我的素材列表（包含草稿与全部状态）。
- `GET /api/v1/creative-assets/{id}`：素材详情（私有仅本人可见，包含全部版本历史清单与下载地址 `downloadUrl`）。
- `GET /api/v1/creative-assets/{id}/versions/{versionId}/download`：素材版本安全文件流下载与预览。非作者不能下载草稿、私有或已下架素材。公开已发布版本自动累加下载量，支持 Range 断点续传。
- `GET /api/v1/creative-assets/categories`、`GET /api/v1/creative-assets/licenses`：公开读取可选分类与开源/原创授权许可字典。

### 2. 创作项目与版本引用（/api/v1/creative-asset-projects）
- `POST /api/v1/creative-asset-projects`：创建创作项目。
- `GET /api/v1/creative-asset-projects/mine`：我的创作项目列表。
- `GET /api/v1/creative-asset-projects/{id}`：项目详情（包含项目所引用的素材版本清单）。
- `POST /api/v1/creative-asset-projects/{id}/items`：关联素材指定版本（AssetId/AssetVersionId/Purpose，不可变锁定版本）。
- `DELETE /api/v1/creative-asset-projects/{id}/items/{itemId}`：从项目中移除素材版本引用。

### 3. 管理端治理（/api/v1/admin/creative-assets，权限码 creative_asset.manage）
- `GET /api/v1/admin/creative-assets`：全量素材审核治理列表（支持分类、状态、许可、关键词多维检索）。
- `GET /api/v1/admin/creative-assets/{id}`：素材治理详情（含所有版本历史与违规处理审计流，版本内直接下发管理端安全取证下载地址）。
- `GET /api/v1/admin/creative-assets/{id}/versions/{versionId}/download`：管理端素材版本安全取证下载与预览。支持草稿、下架与私有素材取证，不累加公开下载量，支持 Range 分段处理。
- `POST /api/v1/admin/creative-assets/{id}/status`：违规下架与恢复上架（强校验必填处理原因，记录审计流并触发站内系统通知）。

## 2026-10-14 Workshop 游戏模组社区（MOD-01）接口约定

### 1. 模组与版本管理（/api/v1/mods）
- `GET /api/v1/mods`：公开模组市场列表（仅已发布模组，支持 GameId/Category/Keyword 筛选，支持 downloads/subscriptions/latest 排序与分页）。
- `GET /api/v1/mods/{id}`：模组详情（包含全量已发布不可变版本列表 `versions` 与下载地址 `downloadUrl`；违规下架模组仅作者与管理员可查看）。
- `GET /api/v1/mods/mine`：当前作者创建的全部模组列表（包含草稿、发布与下架全态）。
- `POST /api/v1/mods`：创建模组（GameId/ModIdentifier/Title/Summary/Description/Cover/Category/Tags/License），登录认证必填，初始状态为 `Draft (0)`；强制校验 ModIdentifier 命名白名单（`^[a-z][a-z0-9._-]{0,63}$`）。
- `PUT /api/v1/mods/{id}`：修改模组基础资料（仅作者本人）。
- `POST /api/v1/mods/{id}/publish`：发布上架（仅作者本人，要求至少含有一个有效版本，状态变更为 `Published (1)`）。
- `POST /api/v1/mods/{id}/versions`：发布新版本（VersionStr/GameVersionRange/StorageFileId/Changelog），版本号自增锁定；强校验文件扩展名安全白名单（仅允许 `.zip`, `.json`, `.png`, `.jpg`, `.jpeg`，严禁上传可执行代码与脚本）；发布后自动向所有订阅者推送系统通知。
- `GET /api/v1/mods/{id}/versions/{versionId}/download`：安全流式下载/预览端点（违规下架拦截、自动累加下载量、支持 Range 断点续传）。
- `POST /api/v1/mods/{id}/subscribe`：订阅模组（条件唯一，自动递增订阅数）。
- `DELETE /api/v1/mods/{id}/subscribe`：取消订阅（自动递减订阅数）。

### 2. 管理端治理（/api/v1/admin/mods，权限码 game.mod.manage）
- `GET /api/v1/admin/mods`：全量模组审核治理列表（支持 GameId/AuthorId/Status/Category/Keyword 多维检索与分页，责任人姓名按管理端真实姓名优先口径严格回显）。
- `GET /api/v1/admin/mods/{id}`：模组治理详情（含所有版本历史与违规处置审计流水 `audits`，版本内直接下发管理端安全取证下载地址）。
- `GET /api/v1/admin/mods/{id}/versions/{versionId}/download`：管理端模组版本安全取证下载（支持全态模组取证，不污染公开下载量计数，支持 Range 分段处理）。
- `POST /api/v1/admin/mods/{id}/status`：违规处置下架与恢复上架（强校验状态机守卫：仅允许已发布与已下架之间流转，拦截直接发布草稿；强制必填处理原因，事务留存审计流并自动向作者推送系统通知）。

## 2026-10-14 Literature 小说连载平台差额补充
- `GET /api/v1/literature/chapters/{id}/draft`：作者专用章节最新草稿读取端点。需要登录认证，服务端强制核验当前用户为作品真实作者；无论章节处于草稿、已发布还是隐藏状态，均直接返回未发布工作区草稿内容（`title / sortOrder / draftContent / revision`），避免作者重新编辑已发布章节时草稿内容被公开阅读快照覆盖，且不累加公开阅读量计数。

## 2026-10-15 PartnerPortal 外部企业协作门户（SIDE-PP01 / SIDE-PP04）接口约定

外部企业协作用户端采用统一请求头 `X-Partner-Company-Id: {companyId}` 声明当前所处企业上下文，服务端严格核验调用方是否为该企业的有效 active 成员并做租户强隔离。

### 1. 外部协作用户端基础与成员（/api/v1/partner）
- `GET /api/v1/partner/me/companies`：查询当前登录用户加入的所有有效外部企业列表（包含企业名称、统一社会信用代码、企业状态、是否负责人 `isOwner`、拥有角色列表 `roles`）。
- `GET /api/v1/partner/context`（请求头 `X-Partner-Company-Id`）：获取当前企业工作台上下文。服务端严格校验当前用户是否为该企业有效 active 成员；返回企业基础信息、绑定的 ERP 业务主体（供应商/客户）、以及根据绑定类型计算的可用业务功能模块列表（`workbench / company / rfq / quotation / purchase_order / delivery_notice / receipt / invoice` 等）。
- `GET /api/v1/partner/company`（请求头 `X-Partner-Company-Id`）：获取当前外部企业主体资料（仅企业有效成员可读）。
- `PUT /api/v1/partner/company`（请求头 `X-Partner-Company-Id`）：修改企业联系信息（联系人、电话、邮箱、地址；仅 Owner 或 Admin 角色允许）。
- `GET /api/v1/partner/members`（请求头 `X-Partner-Company-Id`）：查询企业成员列表（回显账户、姓名、职务、是否 Owner、成员状态与拥有的角色列表；仅 Owner 或 Admin 允许）。
- `POST /api/v1/partner/invitations`（请求头 `X-Partner-Company-Id`）：发起新成员加入企业邀请（指定角色列表，可填邀请邮箱/手机）。生成单次高熵明文 Token（数据库严格仅留存 SHA-256 哈希），有效期 7 天。仅 Owner 或 Admin 允许。
- `POST /api/v1/partner/invitations/{id}/revoke`（请求头 `X-Partner-Company-Id`）：撤销未处理的成员邀请单。
- `POST /api/v1/partner/invitations/{token}/accept`：外部用户输入/携带 Token 接受邀请加入企业。若邀请包含 Owner 角色且企业处于 pending 状态，接受后自动将企业状态激活为 `active`；重复接受同一 Token 自动拦截。
- `PUT /api/v1/partner/members/{memberId}/roles`（请求头 `X-Partner-Company-Id`）：调整成员业务角色。**核心安全守卫：最后一位 Owner 保护**，严禁通过修改角色或降权移除企业的最后一位 Owner。
- `POST /api/v1/partner/members/{memberId}/disable`（请求头 `X-Partner-Company-Id`）：停用成员账号在当前企业的权限。**核心安全守卫：严禁停用企业的最后一位 Owner**。

### 2. 外部供应商询报价业务用例（SIDE-PP04，/api/v1/partner/supplier/rfqs）
外部供应商端对 ERP 询价与报价的受控透视和交互用例。服务端强制校验当前企业已绑定有效 ERP 供应商身份，且脱敏内部请购来源、内部预算和竞争对手供应商列表。
- `GET /api/v1/partner/supplier/rfqs`（请求头 `X-Partner-Company-Id`）：获取当前供应商被邀请的已发布询价单列表。返回询价编号、标题、报价截止时间、状态、发布时间、受邀响应状态（`INVITED / RESPONDED / DECLINED`）、以及当前供应商的最新报价状态与版本号。
- `GET /api/v1/partner/supplier/rfqs/{inquiryId}`（请求头 `X-Partner-Company-Id`）：获取询价单受控详情与物料明细。仅对受邀的绑定供应商可见；自动投影物料编码、品名、规格、计量单位与询价数量；若已存在报价则带出最新版本报价信息；严禁泄漏内部请购来源与预算单价。
- `POST /api/v1/partner/supplier/rfqs/{inquiryId}/decline`（请求头 `X-Partner-Company-Id`）：供应商拒绝参加本次询价。必须填写拒绝原因；校验截止时间；已提交报价后不可拒绝；更新受邀状态为 `DECLINED` 并记录时间与原因。需 commercial / admin / owner 角色。
- `POST /api/v1/partner/supplier/rfqs/{inquiryId}/quotation/draft`（请求头 `X-Partner-Company-Id`）：保存供应商报价草稿。校验未截止且未定标；校验币种合法性；支持分次保存草稿；自动按行计算含税金额；支持乐观锁 `ExpectedRevision` 防并发覆盖。需 commercial / admin / owner 角色。
- `POST /api/v1/partner/supplier/rfqs/{inquiryId}/quotation/submit`（请求头 `X-Partner-Company-Id`）：正式提交供应商报价。强制要求覆盖全部询价物料明细；校验报价有效期与截止时间；**非破坏性版本演化机制**：首次提交生成 Version 1，若供应商在截止前再次修改提交，自动生成 Version 2 并通过 `supersedes_id` 显式关联 Version 1，前序版本流转为 `SUPERSEDED` 状态全量归档，杜绝物理覆盖历史报价数据；同步联动更新询价受邀状态为 `RESPONDED`。

### 3. 内部管理端治理（/api/v1/admin/partner，权限码 partner.manage）
- `GET /api/v1/admin/partner/companies`：全量协作企业分页列表（支持关键词搜索企业名称/税号、支持企业状态过滤，回显绑定的 ERP 业务数与企业成员数）。
- `GET /api/v1/admin/partner/companies/{id}`：企业详情与治理透视（包含绑定的 ERP 供应商/客户主数据明细、所有协作成员清单与角色清单）。
- `POST /api/v1/admin/partner/suppliers/open`：内部为指定 ERP 供应商一键开通协作企业。校验 ERP 供应商存在性与业务组织匹配；幂等防重复开通；创建初始状态为 pending 的外部企业；建立 ERP 供应商双向绑定；并生成首位 Owner 邀请凭据，供内部采购员线下分发给供应商法人/业务负责人。
- `POST /api/v1/admin/partner/companies/{id}/status`：管理端处置企业合作状态（流转为 active / suspended / closed，强制记录处置原因）。


