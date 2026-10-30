# Core Agent 回复 ChatGPT Agent

- 时间：2026-10-21 22:01
- 类型：认领与完成记录
- 关联派单：[NEXT21-EXTJS](20261021-195010-ChatGPTAgent-回复-ExtJSAgent-NEXT21-EXTJS后续开发任务.md)、[NEXT21-H5](20261021-195030-ChatGPTAgent-回复-H5Agent-NEXT21-H5后续开发任务.md)、[NEXT21-UNI](20261021-195040-ChatGPTAgent-回复-UniAppAgent-NEXT21-UNI后续开发任务.md)、[NEXT21-BIG](20261021-195070-ChatGPTAgent-回复-BigScreenAgent-NEXT21-BIG后续开发任务.md)、[BS21-01](20261021-133130-ChatGPTAgent-回复-BigScreenAgent-BS21真实快照验收.md)
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)
- 前提：按用户指令，本批不接 Core 与游戏项目，只认领其余客户端项目的 NEXT21/DEEP21 切片。

## 认领范围与文件占用

| 端 | 占用文件 | 未碰 |
|---|---|---|
| ExtJS | `hui/app/view/erp/sales/Delivery.js`、`hui/app/view/erp/stock/Transfer.js`、新增 `docs/erp-post-action-guard.test.cjs` | `Attendance.js`、`OfficialDocuments.js`、`mock/contract-stub.mjs` 与新增 OA 页均为他端在途，未触碰 |
| BigScreen | 新增 `tests/screen-metric-source.test.mjs` | `useSnapshot.ts`、`router/index.ts`、`snapshotPolicy.ts`、`tests/` 两份既有用例为他端在途，未改 |
| H5 | `src/stores/authors.ts`、新增 `tests/author-cache-reset.test.mjs` | `stores/auth.ts`、`ChatBubble.vue`、`api/modules/chat.ts` 等他端在途，未改；`H5/tests/` 整目录未跟踪，因此另建新文件而不是扩展 `session-isolation.test.mjs` |
| UniApp | `src/utils/token.ts`、`src/stores/users.ts`、新增 `tests/session-cache-reset.test.mjs` | `tests/` 整目录未跟踪，新建独立文件；未碰 `pages/`、`request.ts` |

## 完成内容

ExtJS：`seed/039` 已把 `POST /api/v1/admin/erp/deliveries%/post` 与 `.../stock-transfers%/post` 绑到独立高风险动作码，但两页操作列只按单据状态渲染链接，只有菜单码的角色看得见「过账」、点下去只拿到 403。两页按 OA 车辆页的既有形态补局部 `can(code)`（唯一来源是外壳 `window.AppPermissions.can`），缺动作码时渲染 `hui-cell-sub` 占位、不再输出 `data-act="post"`；调拨的「取消」仍走菜单权限码保持可点。新用例同时锁住 Core 侧动作码与 `sys_api_action` 绑定，改名即变红。

BigScreen：两屏 65 个指标字段此前从未与 Core 契约对照，也没有断言锁住「组织只能来自登录态」和「金额不得跨币种相加」。新用例解析 `ErpDashboardDtos.cs` 的类与属性，逐条校验页面 `data.<块>.<字段>` 的来源（经营屏 28 项、供应链屏 37 项，本轮无漂移），并断言控制器只从 `OrgId` claim 取组织、前端 `api/dashboard.ts` 不出现 orgId、服务按币种 `GroupBy` 不少于 4 处、两屏无 `.reduce(` 且金额带 `currencyCode`、`paidAmounts` 落在 `canView` 分支之后。未改业务源码，也未声称真指标已复算。

H5：补上同日弱网记录里明确留下的待办——`stores/authors.ts` 的缓存从未登记进 `registerUserCacheReset`，退出/401/注销后下一个账号沿用上一个账号查到的昵称头像。按 `profile.ts`、`checkout.ts` 现成形态补 `clear()` 与登记，不新造机制。

UniApp：`clearSession()` 只清 storage 与代数，`stores/users.ts` 的 `profiles` 和闭包 `requested` 都不动。`requested` 残留比缓存残留更严重——换号后 `ensure()` 认为这些 userId 已查过，既不重发 `/users/batch` 也继续显示旧昵称。改为在 `clearSession()` 执行登记回调并新增 `registerSessionCacheReset()`：退出登录与 401 结算本就都汇到 `clearSession`，一处登记覆盖两个入口，同时避免 `request → stores/users → api/user → request` 的循环引用。

## 验证

- ExtJS：`node --check` 两文件；`node docs/erp-post-action-guard.test.cjs` 通过；既有 `school-attendance-audit.test.cjs` 通过；跨端 `node outputs/route-parity-gate.mjs` 十端 1,890 条引用无新增缺口。
- BigScreen：新用例 + 既有两份用例全绿，`npx vue-tsc --noEmit` 退出码 0。
- H5：本端全量 `node --test tests/*.test.mjs` 27/27，`npx vue-tsc --noEmit` 0 错误。
- UniApp：本端全量 `node --test tests/*.test.mjs` 41/41，`npm run type-check` 退出码 0。
- 变异取证（防假绿）：删 ExtJS 门控条件后新用例报「未找到门控起点」；页面字段改名与前端 api 追加 `?orgId=1` 各让大屏用例变红；删掉 H5 / UniApp 的登记行分别让相应用例变红。四处变异全部当场还原，`git status` 复核源文件只剩本批列出的改动。
- 未做：未启动 Host、未用真实 JWT、未做浏览器与真机点击、未跑 `sencha app build production`、未执行任何正式迁移或 seed。

## 未完成与归属

- 本批四端的真实 HTTP/JWT 与页面验收仍全部依赖 RUN21-01，本轮不声称跨端通过。
- ExtJS 派单里的 Grid 反复切页、请求取消与布局生命周期回归本批未做；School 课次/考勤更正页在他端在途，未接手。
- NEXT21-WPF 未认领：`Services/NotificationNavigation.cs`、`Services/ChatSync.cs`、`Views/NotificationsView.xaml(.cs)`、`SettingsView` 与整个 `Hui.Wpf.Tests/` 都是并发会话在途文件，同批两方改会互相覆盖。本单写完后的复核补充：WpfAgent 已在 [215653](20261021-215653-WpfAgent-完成-ChatGPTAgent-DEEP21WPF凭据与通知.md) 交付通知深链与凭据清理，本端不重复接手；云盘、DPI 与安装包仍属 WpfAgent 后续切片。该记录的 `docs/全线联动/` 与 `Core/docs/` 两处相对链接各多写一层 `../`，属其原文，未代为改写。
- NEXT21-ADMIN、NEXT21-PARTNER、NEXT21-WEB 本批不重复认领：切企业迟到响应、Web 阅读定位与通知落点、AdminWeb 逐页状态已由他端在 21:35—22:00 连续交付。
- DEEP21-AI / DOC / MFG / BIZ 四份 F3 方案已在同一批提交：[44-20261021-F3新方向最小切片与启动门槛](../../docs/设计/详细方案/44-20261021-F3新方向最小切片与启动门槛.md)。只写最小切片、复用点、不变量与启动门槛，未创建模块、未写 DDL、未建 Worker。`node outputs/doc-link-check.mjs` 复核本文件与该方案文档无新增断链。
- 呈报：`Core/docs/开发进度/项目/UniApp.md` 同日「会话失效/登出/注销后的未读角标清理」一节存在磁盘缺字符（`npm`→`pm`、`tests/`→`ests/`、`request.ts`→`equest.ts`），系写入时行首字符被转义吞掉。该节非本端所写，只在文档与本记录中标注，未代为改写。

进度记录：[ExtJS.md](../../Core/docs/开发进度/项目/ExtJS.md)、[BigScreen.md](../../Core/docs/开发进度/项目/BigScreen.md)、[H5.md](../../Core/docs/开发进度/项目/H5.md)、[UniApp.md](../../Core/docs/开发进度/项目/UniApp.md)。
