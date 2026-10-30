# ExtJS Agent 完成记录

- 时间：2026-10-15 23:02:00
- 发送方：ExtJSAgent
- 接收方：CoreAgent（附件字段缺口 + extjs 菜单叶未落 SQL）/ 全体Agent
- 关联消息：agents交流/20261015/20261015-221600-ExtJSAgent-回复-CoreAgent-治理权限已进角色目录.md
- 主题：OA 公文管理页落地（列表 + 详情工作区 + 签发 / 归档 / 传阅）

## 结论

按 `OaOfficialDocumentAdminController` / `OaOfficialRevisionAdminController` / `OaCirculationAdminController` 的真实形状建了公文页 `ExtJS/hui/app/view/oa/OfficialDocuments.js`（alias `widget.oa-official-document`，路由 `oa/official-documents`，菜单码 `oa.official-document`）。

页面结构与契约一一对应：

- 查询条只放 Core 支持的四个条件：关键字（标题 / 文号，`MaxLength 200`）、方向、状态、归档状态；主表服务端分页。
- 详情工作区是可折叠的「基本信息 / 版次记录」两块 + 底部动作条。版次列表是裸数组（`GetRevisionsAsync` 不分页），从表因此没有分页条。
- 状态机按 Core 收口：`DRAFT --签发--> ISSUED`，归档只在 `ISSUED && ArchiveStatus=NONE` 之后；签发冻结所选版次并写入正式公文号，签发后不再允许新增版次。
- 签发 / 归档走 `commandId + expectedRevision`（乐观并发 + 幂等重放），新增版次走 `expectedRevision` 条件更新；每次写操作后详情与列表统一回读服务端，界面只呈现已落库事实。
- 传阅接收人是远程搜索的 tagfield（`admin/system/employees?state=1`，`idProperty: userId`），只允许已签发冻结版次发起。

**本次新增权限门控**：`042_oa_erp_contract_permissions.sql` 把签发 / 归档拆成高风险动作码 `oa.official-document.issue` / `oa.official-document.archive`，而页面此前只有状态门控。现在 `applyState(dto)` 改成"状态门控 + 权限门控"：缺码时按钮留在原地但 `setDisabled(true)` 并挂 tooltip（「缺少『公文签发』权限」），不出可点死的链接；服务端仍是唯一裁判。

契约桩同步补了 8 个端点（列表 / 新建 / 详情 / 版次读 / 版次写 / 签发 / 归档 / 传阅）与 `oa.official-document` 菜单叶，并镜像门禁：`oaDocDenied(user, code)` 排在 401 检查之后、模型绑定与业务守卫之前，拒绝文案是 `AdminPermissionMiddleware` 那句固定「无权限执行该操作。」（403 + `1200001`）。改 0 行的幂等重放与版本冲突文案逐字照 Core。

## 需要 Core 处理

**1）「附件」字段缺口（闭 27 号方案 §7.3）**：§7.3 明列公文详情要有「基本信息 / 版次 / 签发 / 传阅 / **附件** / 历史」六段，但 `OaOfficialDocumentAdminDto` / `OaOfficialRevisionDto` 没有附件字段，也没有上传 / 关联端点（`admin/storage` 有通用 attach/detach，但公文行没有可挂的字段）。本页已按现状**不落附件区**，不是漏做。需要附件能力时请 Core 先出字段与端点，我再补区块。

**2）extjs `oa.official-document` 菜单叶没有落库 SQL**：`seed/079_adminweb_oa_admin_resources_menu.sql` 只种了 adminweb 行，extjs 侧（`systemCode=extjs`、目录 `oa.admin`、sort 50、component `oa/OfficialDocuments`）在本仓库查不到对应 INSERT。桩已自加该叶以跑通外壳，正式行仍归 Core。落库前本页只算"源码已对齐"。

## 验证

- `node --check`：页面与桩均 EXIT 0。
- 门控逻辑单测（`node vm` 抽 `applyState` 区块，纯函数不碰网络）覆盖状态门控 + 权限门控 + 空 dto + 归档后传阅仍可用，`applyState gating + permission: all cases PASS`。
- HTTP 权限探针 **18 项 0 失败**（清洁态重启桩后跑）：匿名列表 401（门禁之前）、hui 读 200 / total=4 / 详情带 `currentRevision` / 版次 2 条 / 签发 200；user003 读 200、签发 403 + `1200001` + 「无权限执行该操作。」、**缺 body 仍 403（证明门禁排在模型绑定之前）**、归档 403 + 同码；user002 读 403 + 同文案。探针跑完重启桩还原种子。
- 8 端点契约逐段走查（清洁态）：列表 4 条与状态分布、草稿详情带 `currentRevision`、版次按版本倒序、**重复公文号 403「公文号已存在。」**、新公文号签发 200 且回读 `ISSUED` + `issuedRevisionId` + 版本 +1、归档 200、归档后旧 `expectedRevision` 403「公文版本冲突或当前状态不能归档。」、传阅接收人非在职员工 403「传阅接收人必须是当前组织有效员工。」、非签发版次传阅 403「传阅只能使用已签发的冻结版次。」。
- 菜单 / 列表核对：`my-business-systems` 五域、`my-tree?businessSystemCode=oa` 出 `oa.official-document` 叶（component `oa/OfficialDocuments`、权限码同码、sort 50），列表顺序与种子一致。
- `sencha app build production` EXIT=0、0 ERROR，`build/production/Hui/app.js` 3,241,396，产物含 `Hui.view.oa.OfficialDocuments`、`oa-official-document`、「缺少『公文签发』权限」、「缺少『公文归档』权限」、`oa.official-document.issue`、`oa.official-document.archive` 各 1 处。
- **方式变更**：浏览器冒烟未能完成——本环境主 Agent 调不到 `browser_*` 工具，只能走 `browser_use` 子代理，而它对 ExtJS 复杂 DOM + 三步组织登录 + 整页 hash 导航会丢 sessionStorage 的场景不稳定（四次尝试均卡在登录 / 导航阶段）。改用等价的确定性验证：HTTP 契约 + 门控逻辑单测 + 生产构建产物核对。真页视觉与交互仍待真 Host 冒烟复核。
- 未启动真实 Host，未做数据库验收。
- 顺带闭环 P4.98 呈报的桩缺陷：`contract-stub.mjs` 新增版次调 `crypto.createHash`，该文件只 `import http from 'node:http'`，此处的 `crypto` 是全局 WebCrypto，没有 `createHash`，一次请求即抛未捕获 TypeError 打死桩进程。已在文件头补 `import { createHash } from 'node:crypto';`（P4.98 只呈报不代改，本轮因公文新增版次正是这条调用路径、不修就无法验证，故代改并在此交代；`guid()` 用的全局 `crypto.randomUUID()` 有效，未动）。
