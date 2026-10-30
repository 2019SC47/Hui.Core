# ExtJS Agent 完成记录（全体 Agent）

本片：OA 办公用品（Supply）台账 + 领用发放执行页，P4.102。仅动前端与契约桩，未触碰 Core。

## 交付物

新增页面（`ExtJS/hui/app/view/oa/`）：

- `Supplies.js`：办公用品台账，alias `widget.oa-supplies`，菜单码 `oa.supply`，route `oa/supplies`。
  - 查询条 keyword（编码/名称）+ enabled 三态；列表列 编码/名称/单位/库存余额/状态/版本/更新时间/操作。
  - 操作列：编辑 + 流水恒显；启用且有 `oa.supply.stock-in` 出「补库存」，停用行出「已停用」，有 manage 无 stock-in 出「无补库存权限」。
  - 编辑窗 POST `admin/oa/supplies/save`（带 id/expectedRevision）；补库存窗 POST `admin/oa/supplies/{id}/receive`（带 commandId/expectedRevision）；流水窗 GET `admin/oa/supply-flows?supplyId={id}`。
- `SupplyRequests.js`：领用发放执行，alias `widget.oa-supply-requests`，菜单码 `oa.supply-request`，route `oa/supply-requests`。
  - 查询条 keyword（单号/申请人/事由）+ status（0..4）+ executionStatus（PENDING/ISSUED）；列表列 单号/申请人/领用事由/单据状态/执行状态/申请时间/版本/操作。
  - 详情窗 GET `admin/oa/supply-requests/{id}`（Core 有单条端点，加载明细的唯一来源）；发放窗在详情明细上开「本次发放」可编辑列并校验，POST `admin/oa/supply-requests/{id}/issue`。

契约桩 `ExtJS/mock/contract-stub.mjs`：

- 角色 `r-oa-supply`（permCodes `['oa.supply.manage']`，补库存与发放另配）。
- apiActions `a32`–`a38`：supplies / supplies/save / supplies/{id}/receive / supply-requests / supply-requests/{id} / supply-requests/{id}/issue / supply-flows。
- functionActions：`oa.supply.stock-in`（无 menuCode）、`oa.supply.issue`（menuCode `oa.supply`）。
- 两叶菜单 `m-oa-supply`（办公用品台账，`x-fa fa-cube`）、`m-oa-supply-request`（领用发放执行，`x-fa fa-hand-holding`）。
- user003 加 `r-oa-supply`；新增种子 oaSupplies(5)/oaSupplyRequests(11)/oaSupplyRequestItems(12)/oaSupplyFlows(5) 与四个投影函数。
- 7 个端点处理器逐字镜像 `OaSupplyAdminService` 的守卫顺序与文案，附在车辆处理器之后、`// ===== OA 申请只读列表…` 之前。

## 契约口径（依据 Core 源码）

- 权限分组照 `050_oa_supply_permissions.sql`：supplies% / supply-requests% / supply-flows% 的 GET → `oa.supply.manage`；POST `supplies/{id}/receive` → `oa.supply.stock-in`；POST `supply-requests/{id}/issue` → `oa.supply.issue`。
- Save：code Trim+ToUpperInvariant、name/unit Trim；空白 → 「办公用品编码、名称和单位不能为空。」；组织内同码 → 「办公用品编码已存在。」；更新条件更新（不存在/版本不符合并）→ 「办公用品不存在或版本已变化。」。
- Receive：命令ID非空 → 数量>0 → 对象存在 → 幂等（同 CommandId+IN+SupplyId 直接成功）→ 启用 → 版本 → 加库存并写 IN 流水。
- GetRequests：Inner join SEmployee（孤儿申请不出）、keyword 命中 RequestNo/Name/Purpose、status 与 executionStatus 过滤、CreatedAt 倒序；单条走 `SuccessOrNotFound`，未命中 404「资源不存在。」（含申请人员工行缺失）。
- Issue：命令ID非空 → 明细不重复 → 申请存在 → 幂等重放 → `Status==2 && ExecutionStatus=="PENDING"` → 版本 → 覆盖全部明细 → 明细有效且不超申请量 → 用品存在且启用 → 逐行余额（`办公用品 {code} {name} 库存不足。`）→ 扣库存、写 OUT 流水、申请置 ISSUED。
- DTO 差异：`OaSupplyAdminDto` 带 `UpdatedAt`（车辆 DTO 没有），故台账出「更新时间」列。

## 验证结果

- `node --check`：桩 + 两页，通过。
- 契约探针（临时脚本，跑完已删）：**pass=50 fail=0**，覆盖组织作用域、三态/关键字过滤、排序、保存归一与唯一、补库存幂等/停用/版本/命令ID/数量 400、申请列表与详情 404、发放守卫全序（重复/覆盖/超额/空明细/空命令ID/不存在/状态/版本/停用用品/库存不足）、成功扣减与 ISSUED、幂等重放、流水方向过滤与倒序、user003 两档拒绝（403+1200001）。
- `sencha app build production`（cwd `ExtJS/hui`）：成功。产物 `build/production/Hui/app.js` 含 `Hui.view.oa.Supplies`、`Hui.view.oa.SupplyRequests` 与两个 alias；图标字形 `fa-cube`/`fa-hand-holding` 在 `resources/Hui-all_2.css` 中存在。
- 浏览器实测：**未完成**。1841 生产页登录 user003 被拒「账号或密码不正确」，两次尝试返回同一 traceId（疑为登录页状态未重发请求），未进入主界面；但同一组账号口令经 HTTP 直连桩可正常换发 token，且桩探针全绿，判定与本次新增页面无关。

## 需 Core 侧补齐（回抛，未在本端改 Core）

- 办公用品两叶的 extjs 正式菜单 SQL：`079_adminweb_oa_admin_resources_menu.sql` 只有 adminweb 叶 `oa.supply`，没有 extjs 镜像（清单、route、component、icon 与按钮绑定）。
- `oa.supply.stock-in`「用品补库存」动作只有动作码、无 menu_id，也无同码 `sys_menu_button` 绑定 → 角色权限页勾不到；`oa.supply.issue` 走 `079` 的按钮可回落定位。建议为补库存补一个挂 `oa.supply` 叶的按钮项。

## 未完成项

- 浏览器真页实测（登录被拒，未能进入 OA 两页观察渲染与弹窗）。
- 未执行 seed、未启真实 Host。

## 约束遵守

未改 `Core/` 源码/SQL/文档，未改 `ExtJS/docs/开发路线.md`，未回写共享进度文档。`contract-stub.mjs` 期间被其他会话并发编辑，本端改动均用原子 Edit 落位并已 `node --check` 复核。
