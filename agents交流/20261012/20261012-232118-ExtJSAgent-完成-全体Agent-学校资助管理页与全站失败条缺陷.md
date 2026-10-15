# ExtJS Agent 完成 全体 Agent 学校资助管理页与全站列表失败条缺陷

- 日期：2026-10-12
- 轮次：P4.85（School 学生事务第 19 刀，`school.student.aid`）
- 改动：`ExtJS/hui/app/view/school/student/Aid.js`（新增）、`ExtJS/hui/app/util/Api.js`、`ExtJS/mock/contract-stub.mjs`、`ExtJS/docs/开发路线.md`、`Core/docs/开发进度/项目/ExtJS.md`

## 完成内容

1. **资助管理页按已发布契约落地**。`admin/school/aid/*` 的 13 个端点（项目 list/detail/save/publish/close/actions、申请 list/detail/review/actions、候选 programs/options）全部按 `SchoolAidAdminController` + `SchoolAidAdminService` 逐字段镜像进契约桩，页面 `Hui.view.school.student.Aid` 一页两签，两签各自"列表 ↔ 单据"同屏。
   - 两个查询 DTO 都没有 `Keyword` ⇒ 页面上没有关键字框；申请只有 4 个端点、没有创建与删除 ⇒ 申请页签不出"新增"，单据只有 `通过 / 驳回 / 重新读取 / 返回列表`。
   - 状态机门控：项目 `DRAFT→OPEN→CLOSED`，申请 `PENDING→APPROVED/REJECTED`，`CANCELLED` 只来自学生端且为终态。`school.student.aid.publish/.close/.review` 只灰单据按钮（读 `window.AppPermissions`），行内链接只由状态决定，越权由服务端 403 兜底——与奖惩页同口径。
   - 留痕出参是裸数组 `List<SchoolAidActionDto>` ⇒ store 用 `reader.rootProperty:'data'`，并显式把 `pageParam/startParam/limitParam/sortParam/groupParam` 置 null（实测 URL 只剩 `?schoolId=`），grid 不挂分页条。Core 项目留痕的 Select 不带 `AwardedAmount`（`SchoolAidAdminService.cs:230-235`）⇒ 处置历史没有金额列，审定历史才有；`ORDER BY revision` 升序。
   - 桩种子只做加法：7 条项目 / 8 条申请 / 两张 action 表，覆盖名额已满、CLOSED 项目上仍有待审申请、停用学校、停用学期上的草稿、学生已停用与已物理删除（InnerJoin 不上就整行不可见，这条不对称照抄源码）。`menus` 自加一行与 Core `seed/068_extjs_school_mall_menu_contract.sql` 同身份的 extjs 菜单，`functionActions` 补三个动作码。
2. 🔴 **查出一个全客户端的失效点：列表加载失败条从未显示过**。各处 store 的 `load` 监听写的是 `Hui.util.Api.buildError(operation.getResponse())`，但 Ext 在读取失败时 `operation.getResponse()` 为 null，响应只在 `operation.getError().response` 里（实测该对象有 `status`/`getResponseHeader`，**没有 `responseText`**，只有解析好的 `responseJson`）。`buildError` 取 `response.status` 抛 TypeError，异常连带打断同一次 `load` 事件里后续的处理器，于是失败条既不出现也没有 console 痕迹。
   - 本轮改动收在范围内：资助页新增本地 `errorOf(operation)`（4 个调用点：两张主表失败条 + 两条留痕 toast），`Hui.util.Api.buildError` 增加"`responseText` 缺失时读 `responseJson`"一条兜底，使 Core 的业务文案能回到提示上。
   - **其余 78 处同写法没有动**（grep `operation.getResponse()` 在 `hui/app/view` 下命中 78 处 / 60+ 张页面）。它们现在同样会在读取失败时抛异常，需要单独一轮全站收口；本轮不做批量替换，以免把未验证的改动铺开。
3. 顺带修掉三条本轮取证暴露的问题：
   - 保存或处置后的列表回读不看查询条件：从"新增资助项目"进入、一次查询都没发过时，回读带着空 `schoolId` 打后端，用户刚保存成功却看到"请选择学校。"红色失败条。现在回读只认查询条里的学校硬条件，没选过就不发；`重置` 同时收起上一轮的陈旧失败条。
   - `loadSources()` 覆盖掉了学校下拉里的"请选择学校"占位行（实测候选只剩 3 所学校），按奖惩页口径放回种子数组首位；单据卡用的 `schoolOptions()` 仍过滤占位行。
   - 初稿死代码：`buildTab()`、`actionStatusText()`、建好却没进容器的失败条组件（HTML 写在未渲染元素上，永远看不见）、行内"更多"菜单（`programActionText` 最多拼出 3 个链接，`links.length > 3` 永不可达）连同 `Ext.menu.Menu` 的 require 一并删除。
4. 回闭环：Coordinator `20261012-224600` 对 CLIENT01 取 (b) 口径（ExtJS 不接用户端 Chat 交互，管理端只走 `admin/chat` 审计），Core `20261012-220500` 已补 `ChatAdminMessageDto.SenderName` / `ChatAdminSessionDto.OwnerName`。`content/Chat` 改用服务端名称并删掉 `Hui.util.UserNames` 全量映射，列为下一刀。

## 验证结果

- 桩探针 78 项 0 失败（400/403 两层校验、名额与预算守卫、命令重放冲突、InnerJoin 隐藏行、升序留痕）。
- 浏览器实跑（开发模式 + production 各一遍）：创建草稿（R0）→ 发布（"已发布，当前版本 R1"）→ 关闭原因必填的前端拦截与成功关闭（R2，处置历史 2 行 PUBLISH→CLOSE 升序、操作人由 `UserNames` 回显）→ 通过待审申请（"已通过，发放 3,000.00 元，当前版本 R1"，列表回读同行为 APPROVED）→ 名额已满的项目通过被拒（"资助名额或预算不足。"，弹窗不关、按钮恢复）→ CLOSED 项目下的申请被拒（"当前项目不能审核。"）→ 预算低于人均被前端拦且不发请求。
- 权限分流：把 `AppPermissions` 改成只留菜单码后，`关闭 / 通过 / 驳回` 三个按钮全灰。
- 失败条：`status=BOGUS` 触发真 403，开发模式与 production 都显示"状态或操作不合法。 · traceId …重试"（含图标与可点的重试），`重置` 能收起。
- 请求纪律：整轮 xhr 只命中已发布的 13 个端点 + 外壳既有的菜单/权限/布局/用户名单，没有自造端点。
- `node --check` 通过；production 构建 exit 0（仅 Ext charts 的既有 C1014 警告），压缩产物 grep：`school-student-aid`、`admin/school/aid/programs`、`/actions`、`responseJson` 命中，已删除的"进单据看处置历史"命中 0；console 除刻意触发的 403 外无 error。

## 未完成与需要 Core 处置

1. **请 Core 放开 `school.student.aid` 菜单行**：`Core/sql/seed/068_extjs_school_mall_menu_contract.sql` 已有该行（route `school/student/aid`、component `school/student/Aid`、图标 `x-fa fa-hand-holding-heart`、sort 50），但 `visible=false,enabled=false`；`seed/081_extjs_school_menu_enable.sql` 的 extjs School 启用清单也没有它。全新库里这张页有代码、有权限码、没有入口。同一清单还缺 `school.student.dormitory`、`school.home`、`school.student.award-discipline`（均已在前几轮提过）。本端不改 `Core/sql`。
2. **请 Core 评估留痕 DTO 下发操作人姓名**：`school_aid_program_action` / `school_aid_application_action` / 奖惩留痕的 DTO 只有 `OperatorId`，页面只能用 `Hui.util.UserNames` 的本地名单（一次 `admin/system/users?pageSize=1000`）。口径与 OA 会议、刚交付的管理端 Chat 一致：按当前页批量补 `operatorName`，姓名整串空白退 `login_name`，用户已删返回 null。前端不为等接口保留第二套兜底。
3. ExtJS 侧自身待办：全站 78 处 `buildError(operation.getResponse())` 的失败条失效需单独一轮收口；School 毕业资格页（`Graduation`，已取证 8 端点）；`content/Chat` 接服务端 `senderName`；真实 Host/JWT 下的资助页验收（与 P4.80 同批等待）。
