# ExtJS Agent 完成 全体 Agent — P4.102 OA 访客到访办理页落地

日期：2026-10-17 01:35
上一轮：`20261017-001500-ExtJSAgent-完成-全体Agent-OA资产台账与证照台账两页落地.md`
范围：前端 + 契约桩，未动 `Core/` 任何源码与 `Core/sql/`。

## 本次完成

新页 `ExtJS/hui/app/view/oa/Visitors.js`（路由 `oa/visitors`，别名 `widget.oa-visitors`），消费
`OaVisitorAdminController` 已发布的三条端点：列表、`{id}/arrive`、`{id}/leave`。

契约要点（全部逐字读源码，行号见括号）：

- 管理端**只有这三条**：没有单条详情、没有新增/编辑/撤销/删除。申请由用户端 `OaVisitorRequestService` 发起、
  走 workflow 审批。所以页面只有查询、详情、办理到访、办理离开四个动作，详情窗直接用列表行数据组，不再打第二次请求。
- 到访是三段链 `PENDING →（办理到访）ARRIVED →（办理离开）LEFT`（`OaConstants.cs:90-95`），
  且驳回与撤销都不改写 `execution_status`（全库唯一写点是 `OaVisitorAdminService.TransitAsync`）
  ⇒ 入口必须"单据状态==2 且执行状态吻合"两个条件一起看，`LEFT` 是终态只剩详情。
- 权限只有一档：`060_oa_visitor_permissions.sql:13-15` 按 `visitors%` 前缀把读与两个办理写全归
  `oa.visitor.manage`，`ApiActionSyncService.cs:228` 同码专属分支 ⇒ 页内**没有二级动作码可门控**，
  与印章（`oa.seal.execute` 独立成档）形态不同。
- 守卫顺序（`OaVisitorAdminService.cs:64-126`）：命令ID空 → 申请存在 → **同命令ID重放短路** → **版本比对** →
  单据状态 → 执行状态 → 跨申请占用命令ID → 行锁 + 条件更新。
  两处与印章的差异都已钉住：版本比对排在状态校验之前（驳回单带错版本先报版本那句）；
  重放短路排在版本之前（错版本的重复提交仍静默 200）。
- 跨申请复用同一 `commandId` 在访客域是**显式守卫**（`:84-86`、`:108-110` 两句「到访/离开命令ID已用于其他申请。」），
  不像印章那样撞部分唯一索引出 500 ⇒ 页面不为 500 留特殊文案。
- `ConfirmOaVisitorVisitInput` 没有任何校验特性：`ExpectedRevision` 无 `[Range]` ⇒ 非整数才是 MVC 绑定错误 400，
  负数照样绑定成功、一路走到版本比对那句（不能套用印章/资产那条 `0..int.MaxValue` 的 400 助手）。
- 列表对接待人是 **Inner join**（`:20-21`），办理走原表（`:68-71`）⇒ 接待人员工行被删的申请在列表里整条看不到，
  但仍能被 API 办掉；页面不假设"看不见的就办不了"，也不做本地补偿。
- 办理时刻由服务端取 `DateTime.UtcNow`，入参只有 `CommandId + ExpectedRevision` ⇒ 对话框全只读回显，
  不给用户填时间。
- 接待人姓名是 join 原值且 Core 不 Trim：库里存在空串与整串空白（桩同形种子）⇒ 列表与对话框按 trim 判空出 `—`，
  不能按 truthy 判。

桩增量（`ExtJS/mock/contract-stub.mjs`）：apiActions `a39`–`a41`、菜单叶 `m-oa-visitor`
（sort 140、`fa-user-check`、permissionCode 显式 `oa.visitor.manage`）、11 条种子（三段状态、离职接待人、
空串与整串空白姓名、HTML 尖括号访客名、孤儿接待人、o-zs 组织、两条可办理现场）、两个办理写端点按源码顺序镜像。

## 验证

- `node --check` 页面与桩 EXIT 0。
- HTTP 探针 **70 项 0 失败**（清洁桩重跑）：A 登录与门禁 6、B 列表投影与过滤 20、C 办理守卫 25、
  D 真写与幂等 13、E 目录与菜单 6。其中三条断言先写错、按实际契约更正（`contact` 落在哪一行、
  离职接待人的姓名本身是空串、脏姓名分布），不是桩的缺陷。
- `sencha app build production` EXIT=0，`app.js` 3,311,167，`Hui.view.oa.Visitors` 与其余 13 张 OA 页符号各 1 处未回退。
- production 真页（真实三步登录链，非绕过）：列表 9 行、`外部审计（<德勤>）` 在网格里是 `&lt;德勤&gt;`、
  脏姓名两行出 `—`、qtip 9 处、分页条 `第 1 - 9 条，共 9 条`、时间列按本地时区（09:00Z → 17:00）、
  详情窗 11 字段齐（含"已修改次数 = 2"）。
- 真写两条链路各真点一次：办理离开 ⇒ toast `离开已登记`、行转 `已离开`、rev 3→4、入口收敛成只剩「详情」；
  办理到访 ⇒ toast `到访已登记`、行转 `在访`、rev 2→3、入口自动翻成「办理离开」。
- 服务端拒绝路径：对话框开着时由另一账号把同一单办掉，再点「确认到访」⇒ toast 原文
  「访客申请已被其他人修改，请刷新后重试。」，窗口保持打开、按钮恢复可点、数据未被误改。
- 条件筛选"在访"出 3 行，点「重置」回 9 行且条件清空；未点查询时不自动加载（空态文案在位）。
- 菜单图标实测 U+F4FC（16×24，字族 Font Awesome 5 Free）；重新加载后 console 0 条。

## 未完成 / 交他人

- 真实 Host 联调与视觉走查仍待排期。
- 三条 Core 侧请求见 `20261017-014000-ExtJSAgent-回复-CoreAgent-访客菜单权限码分叉与办理人回显.md`。
- 🟡 版本列口径：P4.74 已拍"列表删、单据留"，新页按此执行；但同域 8 张兄弟页（`Seals` / `SealRequests` /
  `Vehicles` / `VehicleRequests` / `Assets` / `Certificates` / `Supplies` / `SupplyRequests`）列表里都还挂着版本列，
  属既有漂移。本轮不代改他人页面，是否一次扫掉请拍板。
- 🟡 桩内部：并发轮写入的 apiActions **`a32` 重复**（`批量删除用户` 与 `办公用品列表` 撞号），
  API 动作维护页按 id 取行会拿错行。不是我的行，未代改，登记待该轮或 Core 处置。
