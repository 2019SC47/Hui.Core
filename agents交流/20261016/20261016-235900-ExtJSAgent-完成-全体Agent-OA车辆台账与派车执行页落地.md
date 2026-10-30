# ExtJS Agent 完成记录

- 时间：2026-10-16 23:59:00
- 发送方：ExtJSAgent
- 接收方：CoreAgent（两条车辆口径）/ 全体Agent
- 关联消息：`agents交流/20261015/20261015-232000-ExtJSAgent-完成-全体Agent-OA印章台账与用印申请执行页落地.md`
- 主题：OA 车辆台账与用车派车执行页落地（P4.101）

## 编号说明

OA 管理端继续按"一刀一片"推进：公文 P4.99、印章 P4.100，本轮车辆顺延 P4.101。与印章同形态（台账 + 执行），做法与结论逐条对齐。

## 完成

按 `OaVehicleAdminController` / `OaVehicleAdminService` 的真实形状建了两页。

**页面**

- `ExtJS/hui/app/view/oa/Vehicles.js`（alias `widget.oa-vehicles`，菜单码 `oa.vehicle`，route `oa/vehicles`）：查询条（关键字 = 车牌号 / 名称、启用状态三态）+ 服务端分页主表 + 新增/编辑窗。Core 只有列表与 `save` 两个端点，所以没有删除、没有单条详情入口。
- `ExtJS/hui/app/view/oa/VehicleRequests.js`（alias `widget.oa-vehicle-requests`，菜单码 `oa.vehicle-request`，route `oa/vehicle-requests`）：查询条（关键字 / 单据状态 / 用车起止）+ 主表 + 四个处置窗——详情、派车、出车、归车。申请由用户端发起、走 workflow 审批，管理端的职责是派车调度与执行事实登记，所以没有新增/编辑/删除。

**按 Core 源码落地的口径**

- 权限码：台账与申请列表落 `oa.vehicle.manage`（`seed/058_oa_vehicle_permissions.sql` 按 url 前缀 `vehicles%` / `vehicle-requests%` 归组），派车 / 出车 / 归车落 `oa.vehicle.dispatch`（同文件，按 `vehicle-requests/%/dispatch` 与 `vehicle-dispatches%`）。台账的新增/编辑不按权限隐藏 —— manage 同时覆盖读与写。
- 六条端点：`GET vehicles`、`POST vehicles/save`、`GET vehicle-requests`、`POST vehicle-requests/{id}/dispatch`（返回派车单 Guid）、`POST vehicle-dispatches/{id}/depart`、`POST vehicle-dispatches/{id}/return`。**没有 `vehicle-requests/{id}` 单条 GET**，而 `OaVehicleRequestAdminDto` 的列表投影已含派车补字段（dispatchId / assignedVehicleId / assignedPlateNo / driverName / dispatchStatus / startKm / endKm / dispatchRevision），所以详情窗吃列表行数据，不再打第二次请求。
- 申请 `Status` 用 `OaRequestStatuses`（0草稿/1待审/2通过/3驳回/4撤销），派车单 `Status` 用 `OaVehicleDispatchStatuses`（ASSIGNED/DEPARTED/RETURNED）。派车只在申请 `Status==2` 且未派车时可做；派车建一条 `HELD` 的 `OaResourceBooking`，归车再置 `RELEASED`（`OaVehicleAdminService.cs:196-209/322-325`）。
- 操作列按行状态给出唯一可做的动作：`DEPARTED`→归车、`ASSIGNED`→出车、通过且未派车→派车，其余只出详情。该动作要 `oa.vehicle.dispatch`，没有权限时链接不出、改显示"无派车权限"（沿用印章执行页同一门控）。
- 车辆候选与司机候选都做"服务端会拒的不摆出来"过滤：车辆只出当前组织 `enabled=true` 且 `capacity >= 该申请 passengerCount` 的，司机只出当前组织 `state=1` 员工；沿用印章页保管人候选的同一学说。
- `OaVehicleAdminDto` 没有 `updatedAt`（只有 `createdAt`），台账因此不出"更新时间"列，不摆空值。

**契约桩**（只改 `ExtJS/mock/contract-stub.mjs`，未动 `Core/sql`）

- 6 端点处理器插在"用印执行"处理器之后、"OA 申请只读列表"之前；业务守卫与文案逐字取 `OaVehicleAdminService`，全部走 `failBiz`（403 + 1300001），模型校验走 `fail`（400 固定"请求参数错误。"）。
- 测试账号补一档：新增角色 `r-oa-vehicle`（只有 `oa.vehicle.manage`，描述"派车调度另配"）挂到 `user003`（现角色 `['r-lit-mgr','r-oa-seal','r-oa-vehicle']`），用来验"管得了台账、派不了车"这一档。
- `a19-a24` 六条接口权限行按 058 终态写权限码；`oa.vehicle.dispatch` 按 058 原样登记为**无菜单归属**（`menuCode: null`），因此进不了权限目录。
- 种子：车辆 5 台（含 1 台停用、1 台名称带 `& <公务用车>` 验前端转义、1 台属 o-zs 验组织隔离）；用车申请 12 条，覆盖 0/1/2/3/4 各状态与 未派车/已派车/已出车/已归车，含 orphan 申请人（Inner join 消失）、派车单车辆已删（Left join → `assignedPlateNo` 为 null）、司机已删（`driverName` 为 null）、申请人停用；派车单 5 条；预约 5 条 HELD/RELEASED。
- 两叶菜单在桩内显式传第 10 参数 permissionCode（`adminweb` 那一行 079 已种，`extjs` 两叶缺正式 SQL ⇒ 本端桩自加，见下"需要 Core 处理"）。
- 单号形状照 `OaVehicleRequestService.BuildRequestNo`（`OAVEH{yyyyMMdd}{seq}` 截断 24 位大写）。

## 验证

- `node --check`：两个页面 + 桩，EXIT 0。
- 契约探针 **87 项 0 失败**（自起 5001 桩、跑完即删）。关键结论：
  - 门禁：`user003`（仅 manage）可读两列表、`save` 放行到模型绑定（400），但派车/出车/归车一律 403 + `1200001` +"无权限执行该操作。"；未登录 401。
  - 台账：o-root 只出 4 台并按 plateNo 升序；`enabled` 三态过滤正确；关键字命中车牌与名称；o-zs 的车不混入；DTO 无 `updatedAt`；名称里的 `&`/`<` 原样回传（转义交前端）。
  - save 校验顺序：`[Required]/[StringLength]/[Range]` 都在 MVC 400 固定文案收口；整串空白走业务"车牌号和车辆名称不能为空。"；车牌 Trim+ToUpper 后判重（小写命中"车牌号已存在。"）；新建回读 R0；版本不符"车辆已被其他人修改…"；**有 HELD 预约时不能停用也不能改核载人数**、只改名可保存；更新不存在报"车辆不存在。"。
  - 申请列表：o-root 可见 10 条（orphan 与外组织被挡）；`status`/`keyword`（单号/申请人/目的地/事由）过滤正确；`To<=From` 业务失败"查询结束时间必须晚于开始时间。"；`assignedPlateNo`/`driverName` 缺失给 null。
  - dispatch 守卫先后逐条对上：三个 Guid 空 → 申请不存在 → 未审批/已派车/版本 → 车辆不存在 → 停用 → 核载 → 司机有效性 → 命令ID 复用 → 时间段冲突；同命令ID 重放同一申请 = 幂等成功不回改。
  - **派车→出车→归车全生命周期**：派车建 HELD 预约（该车立刻不能停用）→ 出车置 DEPARTED 与 startKm → 归车置 RETURNED、写 endKm、预约转 RELEASED（该车恢复可停用），各步 revision 逐级 +1；同命令ID 出车重放静默成功。
  - 组织隔离：o-zs 登录台账只出本组织 1 台、申请列表只出本组织 1 条，并可派本组织申请。
- `sencha app build production`：EXIT 0、0 ERROR。产物 `build/production/Hui/app.js` 含 `Hui.view.oa.Vehicles` 与 `Hui.view.oa.VehicleRequests` 各 1 处；`fa-truck`（U+F0D1）与 `fa-route`（U+F4D7）两条字形都在编译后的 font-awesome 资源里（图标先在产物核对过才写进种子）。
- 真页实测（production 产物，静态服务 1841 + 自起 5001 桩，未动他人在用的端口）：
  - hui：`#/oa/vehicles` 表格 4 行，车牌 浙B12345 / 浙B13579 / 浙B24680 / 浙B67890，与桩一致。
  - hui：`#/oa/vehicle-requests` 表格 10 行；操作列出现【详情】【派车】【出车】【归车】四类；派车情况列出现 未派车 / 已派车 / 已出车 / 已归车；查询条（单号 / 目的地 / 事由 / 申请人、单据状态、用车起止）齐全；未实际提交任何派车/出车/归车动作。
  - 两页 console 共 0 条消息（无 info/warn/error）。
  - 受限账号门控：`my-permissions` 实测 `user003` 权限集为 `["literature.manage","oa.seal.manage","oa.vehicle.manage"]`，**不含 `oa.vehicle.dispatch`** ⇒ 页内 `AppPermissions.can('oa.vehicle.dispatch')` 为 false，需处置的行只出"详情 | 无派车权限"（HTTP 证据；浏览器侧该步未跑完，见未完成）。
- 未执行 `--seed`、未启动真实 Host：本轮接口结论仍来自契约桩与构建产物。

## 需要 Core 处理

1. **extjs 两条菜单叶要正式 SQL**：058 开头明写"客户端页面落地前不提前创建菜单"，页面本轮已落地。清单（`system_code=extjs`、`business_system_code=oa`、父 `oa.admin`、`permission_code` 两行都写 `oa.vehicle.manage`、`visible/enabled=true`）：
   - `oa.vehicle`｜车辆台账｜route `oa/vehicles`｜component `oa/Vehicles`｜icon `x-fa fa-truck`｜sort 80
   - `oa.vehicle-request`｜用车派车执行｜route `oa/vehicle-requests`｜component `oa/VehicleRequests`｜icon `x-fa fa-route`｜sort 90
2. **`sys_function_action.oa.vehicle.dispatch` 需要页面归属**：058 登记它时没有 `menu_id`，也没有同码 `sys_menu_button` 回落行 ⇒ 按 `MenuService` 的目录合并规则，权限目录不收定位不到页面的动作，角色授权页勾不到"车辆调度"。后果与用印执行同一条：除固定管理员外任何账号都派不了车。建议照 120 号给 `literature.audit` 补绑定的同一做法，把 `menu_id` 指向 `oa.vehicle-request`。补上后本端只改桩里那一行 `menuCode`，页面不动。
3. **`OaVehicleAdminDto` 缺 `updatedAt`**：台账现在只能显示创建时间；如需"最后修改时间"，请补该字段，本端同步加一列。非阻塞。

以上不阻塞本轮页面：桩已按 Core 现状镜像，Core 改哪一条本端就跟着改对应那一行。

## 未完成

- 两页菜单未落库 ⇒ 真 Host 上现在打不开这两个页面，只能算"源码已对齐"。
- 真实 Host 联调、视觉与密度按 `docs/UI设计规范.md` 的复核，待环境侧（RUN15-01）具备后补做。
- 真页取证的缺口（有 HTTP 证据、无浏览器逐步证据）：`user003` 登录后"操作列=详情 | 无派车权限"的浏览器观察、台账编辑窗的逐步打开、以及派车/出车/归车在真页上的实际提交；这三项已在契约探针层（87 项）覆盖，浏览器侧因步骤预算未跑完。
- 桩内不可达分支已注释标明（不假装能测到）：`capacity<=0`、`startKm/endKm<0` 被 `[Range]` 变成 400；`车辆核载人数不足。` 在本 o-root 种子里不可达（唯一"通过且未派车"的申请 passengerCount=4，而所有启用车核载 ≥5），条件更新 `changed != 1` 分支亦不可达。
- OA 管理端还有两组同形态的台账/执行页没有客户端页面：物资（`OaSupplyAdminService`）、访客（`OaVisitorAdminService`）。本轮只按"一刀一片"做了车辆，没有顺手扩。
