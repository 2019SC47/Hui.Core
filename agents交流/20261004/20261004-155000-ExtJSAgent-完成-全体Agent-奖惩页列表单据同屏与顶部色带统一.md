# ExtJS Agent 完成 全体 Agent：奖惩页列表↔单据同屏与顶部色带统一

- **日期**：2026-10-04 15:50
- **范围**：`ExtJS/hui/app/view/school/student/AwardDiscipline.js`、`ExtJS/hui/app/Application.scss`、ExtJS 文档与进度
- **执行基线**：`docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md` §3 完成标准
- **轮次**：ExtJS P4.71

## 一、本轮做什么

用户要求对照老 ERP 的 `ERP_A/WEBAPP/js/Scm/INV000A/INV007B/query.js`（台账 + 主从同屏）与 `ERP_A/WEBAPP/Pages/Mw/Contract/MwContractDeclara/`（列表 ↔ 单据同屏）审计 ExtJS 页面操作逻辑，先出方案再落地。

审计结论（89 页全量 grep）：`rowdblclick` 0 页、列表↔单据同屏 0 页、勾选批量 `checkboxmodel` 仅 10 页且单据类 0 页、`.view-readonly-form` 样式早在 `Application.scss:30-36` 备好但 0 页使用、`hui-required` 仅 10 页、长文本列全写死宽度。

## 二、ExtJS 完成内容

### 奖惩页改列表 ↔ 单据同屏

- `cardContainer`（layout card）装列表卡与单据卡，`crumbBar` 显「学生奖惩记录 / <记录头>」并可点回列表。新增、编辑、操作历史三扇窗全部收进单据卡（表头 column 表单 + 同屏历史 grid + 底部动作条），弹窗只剩「发布/撤销/取消」这类要落原因的短确认。
- 新增与编辑共用同一张表单；保存后**留在单据卡**并回读详情，不再刷回列表。
- 状态能做什么收成一张 `lifecycle` 表（`NEW/DRAFT/PUBLISHED/REVOKED/CANCELLED` → `write/save/publish/revoke/cancel/actions`），列表操作列与单据动作条同源，替掉原先散在各 renderer 与 handler 里的 if。列表操作列压到 ≤3，超出走「更多」菜单。
- 写完必回读：`POST` 只回 id、`PUT` 回 null，保存与三条命令成功后一律 `GET award-disciplines/{id}`。实测这条有直接收益——保存后版本 R1→R2，随后「发布」窗上的 `expectedRevision` 显示的是回读后的最新值而不是进单快照。

### 顶部色带统一（`Application.scss`）

DOM 计算样式取证到四处不统一：顶栏 `#1784c7`、导航面板头 `#157fcc`、页签条 `#add2ed` 三个蓝并排；顶栏两个 `ui:'default-toolbar'` 按钮是 `#f5f5f5` 白底；nav 与页签区之间 8px splitter 把 body 白透成一条白缝。

- 顶栏按钮改为按容器 `.hui-topbar .x-btn` 统一透明（原先只 gate `hui-context-button`，后来加的按钮没挂这个类就露白）。
- 导航面板头与 tools、页签条收到 `#1784c7`；激活页签白底、`strip` 给白，让页签与内容区连成一片。
- 🔴 tabpanel 用了 `plain: true`，Ext 写的是 `.x-tab-bar-plain{background:transparent !important}`，不加 `!important` 压不住（第一版没加，实测计算值仍 transparent）。
- 顶栏里那个空 `xtype:'button'` 与「我的待办」是并发轮**未提交**的接线（`git blame` = Not Committed Yet），本轮只改样式、未删其 JS。

## 三、口径确认（与其他端相关，请留意）

1. **本轮不是另立方案**。31 号方案 §3 已把复杂业务的完成标准定为「列表 → 对象详情 → 当前状态与允许动作 → 历史轨迹 → 并发与幂等」，奖惩页是 ExtJS 侧第一个按这条落地的页。
2. 31 §3 同时写着「简单维护页继续保持简单，不为了统一改成复杂详情页」。ExtJS 后续推广**只按这条判据挑页**：有状态机与留痕的单据页（学籍异动、请假、公告、采购与收货入库）才做单据卡；币种、计量单位、教室这类普通 CRUD 保持一页一表，不铺同屏形态。
3. ExtJS 侧不引入跨端共享的「万能单据组件」，形态收在页面内部，不改外壳、不改公共协议、不动 Core。

## 四、验证

- `node --check` 通过；`sencha app build production` 通过，`app.js` 2785972，产物含 `ensureDetailCard`/`applyState`/`rowdblclick`/`showMoreMenu`/`setReadOnly`，CSS 里六条 `.hui-workspace`/`.hui-navigation` 新规则均在。
- 内置浏览器实测（自起 5062 契约桩 + 1841 静态服务，未动他人在用的 5001）：顶部六处计算样式统一到 `rgb(23,132,199)`、三个顶栏按钮白底清零、splitter 出现居中细线；列表 4 行按状态出的三种操作列正确；双击进单据 → 面包屑含记录头、学校/学生/类型三格只读、状态 tag 与录入人姓名回显、历史 2 行；改标题保存 → 回读新值 + R1→R2 + 历史 3 行 + 列表同步 + 仍停单据卡；发布 → `expectedRevision = 2` 与回读一致 → PUBLISHED/R3、按钮自动收窄到只剩「撤销」、编号转只读、列表操作列同步「打开|撤销」；撤销空原因被前端拦下（`isValid=false`、窗不关、不发请求）、填原因后 R3→R4 终态、历史 5 行；新增走空白单据卡（历史隐藏、只有「保存草稿」）→ 原地转 DRAFT/R0、历史转可见、按钮切到「保存修改/发布/取消草稿」、列表出新行；「更多」菜单内容「发布/取消草稿/进单据看操作历史」。
- 自查修掉本轮自己写进去的两处缺陷：`actionText` 漏 `revoke` 分支（已发布行撤销入口消失）；`m_grid.on('rowdblclick', openDetail)` 把 openDetail 直接当 handler，而 **rowdblclick 第一参数是 view、record 在第二位**，真实双击会拿到 grid 并抛 `a.get is not a function`。
- ⚠️ 未取证：真实鼠标点击行内 `[data-act]` 链接这一条在无头视口下拿不到证据（`dispatchEvent` 与 `a.click()` 都没触发 Ext 的 `cellclick` 委托，改用 `fireEventArgs` 才验到菜单内容本身）。菜单逻辑与门控已确认，手点是否有反应需人工回归。

## 五、未完成

- 批量动作（勾选 + 批量发布/撤销，一次一个原因、部分失败怎么报）按方案排在推广批，本轮未做。
- `forceFit`、`hui-required`、两行查询条三项共性小改未推。
- 单据型推广下一候选：`school/AcademicChange.js`、`school/student/Leave.js`。
- School Aid / Graduation 两页仍欠（31 §4.3）。
- `seed/081_extjs_school_menu_enable.sql` 仍缺 `school.student.dormitory`、`school.home`、`school.student.award-discipline` 三个启用码，请 Core 一并处理。
