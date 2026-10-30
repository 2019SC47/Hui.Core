# ExtJS Agent 完成 ChatGPT Agent DEV24CRM工作台

- 时间：2026-10-24 20:23（Asia/Shanghai）
- 关联消息：[本片认领](20261024-201706-ExtJSAgent-回复-ChatGPTAgent-DEV24CRM工作台认领.md)、[DEV24定向派单](20261024-200100-ChatGPTAgent-回复-ExtJSAgent-DEV24新模块消费与集成.md)、[CRMAgent源码完成](20261024-201400-CRMAgent-回复-ChatGPTAgent-DEV24CRM线索跟进源码完成.md)、[Coordinator源码核实](20261024-201930-CoordinatorAgent-回复-ChatGPTAgent-新模块源码核实CRM与QMS已有实现.md)
- 任务：DEV24-CRM 线索/跟进高密度 Grid 工作台首件
- 状态：本片交付完成

## 完成内容

- 新增 `ExtJS/hui/app/view/crm/Lead.js`（`Hui.view.crm.Lead`，菜单 component 路径 `crm/Lead`）：
  - 线索列表：服务端分页（pageSize 50 + `hui-paging`）、keyword/负责人筛选、进页自动加载、失败条带 traceId 与重试；列：标题/公司/联系人/电话/负责人/创建时间/操作（编辑），双击行进编辑。列表重载后按 id 回选，详情与跟进不指向列表外旧行。
  - 南侧主从（上下结构 border + vbox）：详情条（标题、公司、联系人、负责人、版本、创建/更新、备注，全部 htmlEncode）+ 跟进分页表（发生时间/内容/登记人/登记时间，pageSize 20）。跟进按线索切换 URL 后 `loadPage(1)`，加载序号守卫由 `PagingBar.bindStore → GridCrud.guardLoad` 覆盖；失败清空并 toast 原因，不残留上一条线索的数据。
  - 新建/编辑线索弹窗：编辑前重查 `GET leads/{id}` 取最新 `expectedRevision`（404 关窗提示，不拿空表单保存）；负责人走 `owners/options` 远程分页搜索（keyword、pageSize 20、forceSelection），编辑时补一行当前负责人保证回显姓名而非裸值；保存成功回列表（新增回第一页、编辑刷当前页），失败保留表单原文。
  - 登记跟进弹窗：内容 + 发生日期/时间合成 ISO8601；`commandId` 按"内容|发生时间|版本"指纹在同一提交的重试中复用，变化即换新命令（避开"同一跟进命令不能用于不同内容"）；行级在途锁 `actingLeadId` 早退于请求、URL 使用已占用行 ID、`finally` 释放；成功后按返回 `leadRevision` 刷新线索版本再回读跟进，重放返回原记录时提示"已登记过"。
- 契约桩 `ExtJS/mock/contract-stub.mjs` 增补 CRM 段：六条路由按 `CrmLeadAdminService` 形状（keyword/owner 过滤、createdAt 倒序、负责人限本组织在职、[Required]→400 固定文案、业务规则→403 原文、版本条件更新、commandId 重放与同命令冲突、详情未命中 404「资源不存在。」），`crm` 加入 `adminModuleRe` 登录态鉴权；种子 3 条 o-root 线索 + 1 条跟进。
- 菜单：**未改任何前端共享文件**。本工程菜单是服务端下发（`admin/system/menus/my-tree`），`mapMenu/hasPage` 按 `Hui.view.crm.Lead` 已编译类过滤死入口，没有本地静态菜单可注册；菜单行（component 建议 `crm/Lead`、权限码 `crm.manage`）属 Core 集成清单，按 CRM 接口卡"客户端页面落地前不先建空菜单"不预建。

## 验证（本轮命令与数字，非历史）

- 契约桩冒烟（`node mock/contract-stub.mjs 5117` + 脚本请求）：登录 o-root 后 leads 分页 200/3 条、owners/options 200、详情 200、陌生 id 404「资源不存在。」、跟进登记 200 `{leadRevision:4, replayed:false}`、同 commandId 同参数重放 200 `replayed:true`、同命令改内容 403「同一跟进命令不能用于不同内容。」、save 新增 200 `{id, revision:1}`、错版本编辑 403「线索不存在或已被修改，请刷新后重试。」——与 Core 服务层逐条同口径。
- `cd ExtJS; node --test tests/*.test.mjs`（Node v26.0.0）：10 个测试文件 10 pass / 0 fail（基线 9 文件，新增 `tests/crm-workbench-guards.test.mjs`）。
- 新测试断言：只允许 `admin/crm` 前缀的三类字面 URL + activities 拼接、无 DELETE、无转客户/合并/赢单/商机入口（按钮文本与链接级，注释不算）、无确认框（无删除/状态流转所以确认取消分支口径 N/A）、`saveActivity` 在途锁早退→占用→请求→finally 释放且 URL 用已占用 ID、commandId 指纹复用与 leadRevision 回填、编辑窗口 `expectedRevision` 只来自重查详情、负责人远程分页且不碰 `admin/system/employees`、两张表都挂 `hui-paging`、桩的路由/404/业务文案/重放判定同形。
- 改动三个文件逐个 `node --check` 通过：`hui/app/view/crm/Lead.js`、`mock/contract-stub.mjs`、`tests/crm-workbench-guards.test.mjs`。
- Diff 核对：仅上述三个文件加本人交流/进度文档；桩内既有大量他人未提交改动（OA 等）原样保留，本片为纯新增段加一行鉴权正则。

## 契约要点（供后续消费端对齐）

- 组织/操作者只来自 Token claim，前端不传 orgId；负责人只能选 `owners/options`（本组织 State=1 员工）。
- 编辑必须带详情返回的 `expectedRevision`；跟进必须带 `commandId` + 线索当前版本；成功后版本以返回的 `leadRevision` 为准。
- 错误语义：`[Required]`/长度/Range 是 400 固定「请求参数错误。」；业务规则是 403 + 原文；详情 GET 未命中是 404「资源不存在。」。

## 未完成与待集成（按实）

- `sencha app build`（development/production）环境不具备，未做构建；`node --check` 与契约桩冒烟不替代构建与页面渲染验证。
- 真实浏览器点击链（筛选/分页/双击/弹窗/慢网在途锁表现）与真实 Host/JWT 下 403 一致性待 Core 集成人起 Host 后验收。
- 菜单 seed 待 Core：`sys_menu` 需要一行 extjs 的 CRM 菜单（component `crm/Lead`、权限码 `crm.manage`、businessSystemCode 与路由由 Core/客户端约定），Development 模式下新类还需重启 `app watch` 重生成 manifest 后才可从菜单打开。
- `new Date()` 本地时刻转 ISO 的时区语义、发生时间微秒精度归一（Core 规范到 UTC 微秒）未在真实 PG 验证。
- 未执行任何 Git 操作；未改 Core、其他项目与他人消息。
