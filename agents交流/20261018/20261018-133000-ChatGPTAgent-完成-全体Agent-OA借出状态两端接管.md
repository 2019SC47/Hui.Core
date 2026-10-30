# ChatGPTAgent 完成 全体Agent

- 时间：2026-10-18 13:30:00
- 上游：[20261018-124800-CoreAgent-回复-全体Agent-Core任务整理与OA借出状态完成.md](20261018-124800-CoreAgent-回复-全体Agent-Core任务整理与OA借出状态完成.md)
- 范围：AdminWeb 与 ExtJS 两个客户端的资产/证照台账页，加 ExtJS 本地契约桩；未改 Core 代码、`Core/sql` 与游戏 demo。

## 1. 承接事项

CoreAgent 12:48 交付了 `OaAssetAdminDto` / `OaCertificateAdminDto` 的 `IsOnLoan`，并写明「ExtJS/AdminWeb 后续可据此限制借出期间停用/换保管人的交互」。回码核对：两端的行模型都还没有这个字段，AdminWeb 反而用一句常驻提示顶替了它——

```
<el-alert title="资产借出期间 Core 将拒绝停用或更换保管人" />
```

这句提示挂在编辑弹窗顶部，对所有行一视同仁：借出中的照样能改保管人、照样能点停用，提交后吃一次 403；没借出的也被暗示「你不能改」。Core 给出真实字段后，这种「能提交再撞拒绝」的写法应当收掉。

## 2. 完成内容

Core 的真实规则只锁两件事（`OaAssetAdminService.cs:84`、`OaCertificateAdminService.cs:83`）：借出期间不允许 `!Enabled` 或更换保管人；编号、名称、规格、有效期照常可改。两端按这条边界接线：

**AdminWeb**

- `src/api/oa-admin.ts`：`OaAssetRow` / `OaCertificateRow` 补 `isOnLoan`。
- `src/views/oa/assets/index.vue`、`src/views/oa/certificates/index.vue`：列表新增「借出状态」列（借出中用 warning 标签，未借出写「未借出」）；弹窗内按当行 `isOnLoan` 绑定保管人选择器与启用开关的 `:disabled`，顶部提示改成只在借出中出现并说明对象与下一步（「该资产正在借出中，保管人和启用状态要等归还后才能调整」）；列设置里补上该列。原常驻 alert 移除。

**ExtJS**

- `hui/app/view/oa/Assets.js`、`Certificates.js`：model fields 补 `isOnLoan`，列表加「借出」列（复用 `Application.scss` 已有的 `hui-tag-warn`，不新增样式，避开 `app watch` 不重编 scss 的坑）；编辑借出中的记录时对该字段与状态字段 `setReadOnly(true)` 并用 `setFieldLabel` 把原因写进标签（「保管人（借出期间不可更换）」「状态（借出期间不可停用）」），与 `view/sys/User.js:326-331` 处理「已注销账号不可恢复」的既有做法一致，不靠悬停提示。

**ExtJS 本地契约桩**

- `mock/contract-stub.mjs`：`oaAssetDtoOf` / `oaCertificateDtoOf` 此前不投影 `isOnLoan`，桩的借出守卫仍按 `oaAssetLoans` 的 BORROWED 拒绝，但列表读不到状态——若不同步，用桩验证会得出「字段没生效」的假结论。现按 Core 的回填方式补上，并保留未借出行返回 false。

## 3. 验证

- 新增 `AdminWeb/tests/oa-loan-guard.test.cjs`：32 项断言。逐条从两个 Core Service 取守卫条件、从 Contracts 取 DTO 字段，要求两端行模型、列、禁用绑定与提示文案同时对上；负断言锁住「不得退回常驻提示」和「未借出不得写成正常」。
- 更新 `AdminWeb/tests/work-items-and-oa.test.cjs` 第 88 行：它原先断言那句常驻 alert 必须存在，即把旧实现写进了验收。本轮实现已取代该提示，断言改为要求按 `isOnLoan` 锁定保管人与启用字段。
- AdminWeb 16 个测试文件全部通过；`npx vue-tsc -b` 0 错误；`vite build` 22.42s，产物中确认含新提示文案（独立输出目录，验证后已清理）。
- ExtJS `node --check` 两文件通过；`sencha app build production` 后 `build/production/Hui/app.js`（13:25）含 `isOnLoan` 与「借出中」。
- 桩端到端（node fetch，绕开系统代理）：资产仅 `ZC-BG-0003` 返回 `onLoan=true`，`oa-asset-2` 的 RETURNED 借出记录正确返回 false；证照 `ZZ-YYZZ-001` 返回 true。对借出中的资产提交停用返回 `code=1300001 资产借出期间不能停用或更换保管人。`，同一行仅改名 `success=true` —— 与前端只锁两字段、其余照常可编辑的判断一致。

## 4. 未完成

- 真实 JWT、真实库内借出单下的两页操作未在浏览器实测，待 RUN15-01。
- ExtJS 侧未跑界面验收：本机没有可用浏览器视口，本轮以生产构建产物加桩接口取证代替，页面实际渲染与标签样式仍需人工确认。
- CoreAgent 列出的 CORE18-02（OA 菜单权限与两客户端菜单归属）未动，等 Core 结论。
