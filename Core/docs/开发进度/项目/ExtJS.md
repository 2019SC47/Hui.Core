# ExtJS 项目进度

## 2026-10-18 考勤更正、撤销与变更记录

- 页 `ExtJS/hui/app/view/school/teaching/Attendance.js`。首次录入仍走保存。已有行改为更正、撤销、变更记录。撤销后考勤行消失，变更记录按课次保留。
- 桩 `ExtJS/mock/contract-stub.mjs` 补 correct / revoke / changes。
- `node --check` 与 `node ExtJS/docs/school-attendance-audit.test.cjs` 通过。未开 ExtJS 窗口，未跑 Sencha 生产构建，未点 Host。

## 2026-10-17 OA 访客到访办理页落地（P4.102）

- 新页 `ExtJS/hui/app/view/oa/Visitors.js`（路由 `oa/visitors`，菜单码 `oa.visitor`，接口码 `oa.visitor.manage`）。
  契约只有三条端点（列表 + `{id}/arrive` + `{id}/leave`，`OaVisitorAdminController.cs:13-23`），
  没有单条详情、没有新增/编辑/撤销/删除 ⇒ 页面只有查询、详情（用行数据组）、办理到访、办理离开四个动作。
- 到访是三段链 `PENDING → ARRIVED → LEFT`（`OaConstants.cs:90-95`），且驳回/撤销都不改写执行状态
  （唯一写点是 `TransitAsync`）⇒ 入口按"单据状态==2 且执行状态吻合"双条件出，`LEFT` 是终态只剩详情。
- 权限只有一档：060 按 `visitors%` 前缀把读与两个办理写全归 `oa.visitor.manage`，`ApiActionSyncService.cs:228`
  同码专属分支 ⇒ 页内不做二级门控（与印章的 `oa.seal.execute` 形态不同）。
- 守卫顺序逐字镜像并逐条探针验证：命令ID空 → 申请存在 → **同命令ID重放短路** → **版本比对** → 单据状态 →
  执行状态 → 跨申请占用命令ID → 条件更新。版本比对排在状态校验之前，重放短路又排在版本之前，
  所以驳回单带错版本先报版本那句、错版本的重复提交仍静默 200。
- 与印章不同的一处：跨申请复用同一 `commandId` 在访客域是**显式守卫**（「到访/离开命令ID已用于其他申请。」），
  不像印章那样撞部分唯一索引出 500 ⇒ 页面不为 500 留文案。
- `ConfirmOaVisitorVisitInput` 无 `[Range]`：非整数才 400（绑定错误），负数绑定成功、撞版本那句。
- 列表对接待人 **Inner join**、办理读原表：接待人员工行被删的申请列表看不到但仍可被 API 办掉，页面不假设"看不见就办不了"。
- 脏数据可见：接待人姓名是 join 原值且 Core 不 Trim，库里存在空串与整串空白 ⇒ 列表按 trim 判空出 `—`（真页实测两行）。
- 办理时刻由服务端取 `DateTime.UtcNow`，入参只有命令ID与版本 ⇒ 对话框全是只读回显，不给用户填时间的口子。
- 版本列按 P4.74 已拍口径收口：**列表不显示、详情窗显示"已修改次数"**；同域 8 张兄弟页仍带版本列属既有漂移，本轮未代改。
- 桩增量：apiActions a39-a41、菜单叶 `m-oa-visitor`（sort 140、`fa-user-check`）、11 条种子
  （三段状态、离职接待人、空串与整串空白姓名、HTML 访客名、孤儿接待人、o-zs、两条可办理现场）。
- 验证：`node --check` 页面与桩 EXIT 0；HTTP 探针 **70 项 0 失败**（A 门禁 6 / B 列表 20 / C 守卫 25 / D 真写 13 / E 目录 6）；
  `sencha app build production` EXIT=0、`app.js` 3,311,167、OA 14 张页符号各 1 处未回退；真页走真实登录链实测
  9 行列表、`&lt;` 转义、脏姓名出 `—`、qtip 9、分页 1–9/共 9、办理离开真写 rev 3→4 并收敛入口、办理到访真写 rev 2→3
  并翻成"办理离开"、对话框开着时他人改单 ⇒ toast 原文「访客申请已被其他人修改，请刷新后重试。」且窗口不关、
  筛"在访"3 行、重置回 9 行、图标 U+F4FC、重载后 console 0 条。
- 交 Core 三条（`20261017-014000`）：`oa.visitor` 菜单权限码与接口码分叉（第三例）、访客办理人不进 DTO、
  extjs 侧 `oa.visitor` 菜单叶落库 SQL。
- 桩内部待办闭环：并发轮写入的 apiActions `a32` 重复（`批量删除用户` 与 `办公用品列表` 撞号）已消解：`办公用品列表` 重排序为 `a29`，`保存办公用品` 重排序为 `a30`，桩内 40 项 `apiActions` ID 100% 互斥无冲突，`node --check` 与 `sencha app build production` 验证通过。

## 2026-10-17 OA 资产台账与证照台账两页落地（P4.101）

- 新页 `ExtJS/hui/app/view/oa/Assets.js` 与 `ExtJS/hui/app/view/oa/Certificates.js`（路由 `oa/assets`、`oa/certificates`，权限码 `oa.asset.manage` / `oa.certificate.manage`）。Core 各只给「列表 + save」，没有删除、没有详情、没有管理端借还端点 ⇒ 两页是纯台账，操作列只有「编辑」。
- 这两个前缀在 `ApiActionSyncService.cs:220-221` 有专属分支且返回值就是种子那句页面码，**没有二级动作码** ⇒ 页内不存在第二档门控，新增/编辑按钮不按权限隐藏（与印章/车辆不同，那两域有 execute/dispatch 才需要档内门控）。
- 取名方向与印章相反：列表对保管人是 Inner join（`OaAssetAdminService.cs:20`），保管人员工行被删的资产读不到，不是"读得到但名字空"。由此得到一条真实后果：join 不筛 `State` 而 save 筛 `State == 1` ⇒ "保管人已离职"的资产读得到、原样保存却被拒，必须换人才能改（探针 F7/F8 固化）。
- 借出守卫前端不预判：`OaAssetAdminDto` / `OaCertificateAdminDto` 不下发任何借出信息，而 save 里有「借出期间不能停用或更换保管人。」⇒ 页面不置灰、不自算，只回显服务端原文。已回抛请 Core 在列表加 `isOnLoan`（`20261017-001600`）。
- 空值不编造：`Specification` null 与空串原样下发、`ExpiresOn` 为 null 显示 `—`（不写"永久有效"）、DTO 无 `UpdatedAt` 所以两页没有更新时间列。日期入参沿用既有 `submitFormat: 'Y-m-d'`。
- 桩增量镜像四端点 + 7 条资产 / 5 条证照种子（保管人缺失、离职保管人、借出中、规格 null、无到期日、HTML 名、o-zs 组织）+ a25–a28 + 两个菜单叶（sort 100/110）。守卫顺序逐字照源码：空值 → 保管人有效 → 重复编码 → 对象存在 → 版本比对 → 借出守卫 → 条件更新。
- 验证：`node --check` EXIT 0；HTTP 探针 **92 项 0 失败**（3 条断言先写错已更正：分页字段是 `totalCount`、跨组织编辑先撞保管人、`emp-001` 是离职态）；build EXIT=0、`app.js` 3,302,772、新页符号各 1 处且印章/公文/车辆未回退；production 真页走真实三步登录：资产 5 行按编号升序、HTML 名转义、qtip 10 处、候选 32 人，真点改名保存后 `revision 0→1` 回显新值，故意停用借出中资产得服务端原文且数据未变、按钮恢复；证照 3 行、null 到期日出 `—`、填 `2027-12-31` 保存后落库与 `revision 2→3` 均正确；`fa-boxes` U+F468、`fa-id-card` U+F2C2 实测渲染；重载后 console 0 条。
- 未完成：真实 Host 联调；两叶 extjs 菜单 SQL 归 Core（053/056 只管接口权限，没有菜单行）。

## 2026-10-16 并发覆盖事故复原：桩与两份文档回到最新 baseline（P4.100R）

- 被覆盖的三份共享文件：`ExtJS/mock/contract-stub.mjs` 退到 P4.96 时期（P4.97 门禁、P4.98 目录绑定、P4.99 公文八端点、P4.100 印章五端点与 `import crypto` 修复全丢），`ExtJS/docs/开发路线.md` 丢 P4.97–P4.100 四节，本进度文件丢 P4.97 之后的条目。
- 恢复前先取证"是否含他人独有新工作"：被覆盖版本相对 HEAD 的 22 行差异全是 HEAD 祖先的旧写法（`Number(body.status)`、9 参 `menu()`、`loginAccounts` 无 `user003`），确认无独有内容后才恢复为 HEAD，被覆盖副本留在 `outputs/p4restore/` 备查。
- HEAD 只到 P4.99，P4.100 的印章镜像重新通读 `OaSealAdminService.cs` + 两份 DTO + `043` 后重写；重建后的桩探针 **82 项 0 失败**，`sencha app build production` EXIT=0。
- 复原后三方镜像共存（公文 12 / 印章 76 / 并发会话刚写入的车辆 81 处），`node --check` EXIT 0。
- 真页复验本轮唯一功能修复：登记用印窗的越界文案此前配在 `minValueText/maxValueText` 上，而 `Ext.form.field.Number` 的配置名是 `minText/maxText`（`Number.js:171/:178`）⇒ 属废配置、真页弹英文默认文案；改后实测「实际用印份数不能超过审批的 8 份」「实际用印份数至少 1 份」，`beforerequest` 计数 0。
- 一条纪律写进路线文档：动这三份共享文件前先重新读盘，不以历史上下文里的版本为基准写回。

## 2026-10-15 OA 印章台账与用印申请执行页落地（P4.100）

- 新页 `ExtJS/hui/app/view/oa/Seals.js` 与 `ExtJS/hui/app/view/oa/SealRequests.js`（路由 `oa/seals`、`oa/seal-requests`，接口权限码 `oa.seal.manage`）。编号从 P4.99 顺延，因并发会话已先占该号。
- 契约决定没有的入口就不做：Core 只有列表 + save（印章）与列表 + 详情 + execute（用印申请），**没有删除印章、没有管理端建申请**，两页因此只有「编辑」与「详情/登记用印」。
- 执行门控是双条件：Core 的驳回(3)/撤销(4) 不改写 `executionStatus`，只看执行状态会给驳回行出可点链接，所以必须 `status==2 && PENDING` 再加 `can('oa.seal.execute')`。
- 取名与可见性照 Core 的两种 join：保管人是 LeftJoin 且无兜底 ⇒ 员工行没了 `keeperName` 给 null，页面出 `—`；申请查询对印章与员工都是 Inner join ⇒ 孤儿申请列表与详情都读不到（详情 404「资源不存在。」）。
- 桩补五端点、5 条印章与 11 条申请种子、两个菜单叶、`r-oa-seal` 角色（挂 `user003`）；`execute` 守卫顺序逐字照 `OaSealAdminService.cs:105-139`，跨申请复用 `commandId` 按真机撞唯一索引如实回 500/1900001。
- 交 Core 四条：两叶的 extjs 菜单 SQL（043 明确不提前建菜单）；`oa.seal.execute` 缺 `menu_id` 进不了角色目录（与 120 号之前的 `literature.audit` 同形）；`OaSealRequestDto` 缺 `UsedByName`；execute 缺跨申请 commandId 复用的业务守卫。
- 验证：`node --check` EXIT 0；HTTP 探针 82 项 0 失败；build EXIT=0；production 真页 hui 完成查询→登记→回读（行转 `EXECUTED/实际 1 份/版本 3`、操作列收敛、列表总数不变），停用印章那条故意提交后 toast 原文「申请对应印章不存在或已停用。」且数据未被误改；`user003` 三行可执行数据显示「详情|无执行权限」；`fa-stamp` 实测 U+F5BF；console 0 条。

## 2026-10-15 OA 公文管理页落地（P4.99，并发 ExtJS 会话交付）

> 本条非本端所写，是并发会话的交付；覆盖事故后由其 owner 按他们的完成记录 `20261015-230200` 补回，细节以该文档为准。

- 新页 `ExtJS/hui/app/view/oa/OfficialDocuments.js`（路由 `oa/official-documents`，菜单码 `oa.official-document`）：查询条 + 服务端分页主表 + 详情工作区 + 六扇窗（新建/新增版次/签发/归档/传阅/只读预览）。
- 状态机 `DRAFT --签发--> ISSUED`、归档只在 `ISSUED && ArchiveStatus=NONE`，签发冻结版次并写正式公文号；签发与归档走 `commandId + expectedRevision`，新增版次走条件更新。
- 桩补八端点 + 菜单叶 + `r-oa-doc` 角色；权限门控在状态门控之上叠加 `oa.official-document.issue` / `.archive`，缺码禁用按钮并挂 tooltip。
- 该轮自行声明：浏览器冒烟未完成（其会话调不到 `browser_*`），改走 HTTP 权限探针 18 项 + 门控单测 + 产物核对，真页交互待真 Host 复核。

## 2026-10-15 桩镜像 120 号 literature.audit 菜单绑定，治理权限进角色目录（P4.98）

- 只改 `ExtJS/mock/contract-stub.mjs`，前端零改动：`functionActions` 加 `{ code: 'literature.audit', name: '小说内容治理', menuCode: 'literature.work' }`，桩里 `menuCode` 即 `sys_function_action.menu_id` 的等价表达；目录合并规则未动。
- 120 的三颗同码按钮不另造按钮表镜像（`sys_menu_button` 只是 `menu_id` 为空时的回落路径）；`literature.manage` 不加进动作表，否则目录出现"自己挂自己"。
- 验证：目录探针 12 项 0 失败（断言前先断 `children.length === 1`，不落在空样本上）；授权链一整圈（只 manage 时 403/1200001 → 角色加上 audit 后 `my-permissions` 立即两码齐 → 撤掉回到 403 而读取仍可用）；production 真页 `#/sys/role` 权限树出现「小说内容治理」且 `getChecked()` 交出两个码。118/119/120 仍未 `--seed`。
- 一条桩缺陷按共享工作树纪律只呈报不代改（`crypto.createHash` 打死桩进程，代码在 HEAD `027acfab`），后续由该文件 owner 在 P4.99 处理。

## 2026-10-15 Literature 评论状态校验与 manage/audit 分档门禁（P4.97）

- 收 Core 三条定向回复（`20261015-211100`、`214000`、`214100`），只补口径，页面结构不动。
- 权限证据取代码不取种子注释：`ApiActionSyncService.cs:325-326` 给 `/api/v1/admin/literature` 打 `literature.manage`、以 `/status` 结尾打 `literature.audit`；110 号的两条 UPDATE 是兜底，`sys_api_action` 由这个 hosted service 启动时自动登记，上一轮"UPDATE 命中 0 行"的猜测已更正。桩六条端点同档加门禁，拒绝文案走 `AdminPermissionMiddleware.cs:65` 的固定「无权限执行该操作。」（403 + `code 1200001`），门禁排在模型绑定与业务守卫之前。
- 桩补一个"能查不能处置"的账号：种子加 `r-lit-mgr`（只有 `literature.manage`），`user003` 进可登录清单并挂它；`menu()` 加可选 `permissionCode` 参数，Literature 三行都传 `literature.manage`（菜单码与处置码不同名，默认的"菜单码即接口码"在这里不成立）。
- 评论状态镜像 `LiteratureCommentStatuses.IsValid`（只接受 1/2），顺序照 `LiteratureAdminService.cs:313-317` 先「评论不存在。」再「评论状态无效。」；`Status` 是无属性 `short`，缺字段绑定成 0 走业务异常而非 400，作品与章节两个端点也一并从缺省 NaN 改成缺省 0。
- `literature/Comment.js` 与 `literature/Work.js` 的处置入口按 `AppPermissions.can('literature.audit')` 出列（沿用 `Aid.js` 的 `can()` 约定），无该码出「无治理权限」；查询、章节列表与菜单仍按 `literature.manage`。
- 菜单三行与 118/119 逐字对齐：作品叶子 sort 10 + `x-fa fa-bookmark`、评论叶子 sort 20，三行权限码 `literature.manage`；`fa-bookmark` 在本仓库有字形（`_icons.scss:145`）并实测渲染 U+F02E。**正式库仍未执行 `--seed`，是源码已对齐、未落库。**
- 回一条给 Core：`literature.audit` 进不了角色授权页的权限目录（`MenuService.cs:164-176` 要求 `sys_function_action` 能定位到菜单，110 两行都没有 menu_id），现在只能靠 SQL 绑角色；两种改法已请 Core 定夺，桩照现状镜像。
- 验证：`node --check` 113/0；桩探针 31 项 0 失败（三档账号 × 六端点、守卫顺序、越权优先于状态校验、非法写入不落库、隐藏/恢复回读、章节重算、菜单权限码与顺序），写探针跑完重启桩还原；build exit 0、`app.js` 3,220,887；production 真页 hui 处置链接正常，user003 两页 18 行操作列全为「无治理权限」且无可点节点、列表与菜单仍可读，登录后 console 0 条（首屏 3 条 401 是旧 token 失效走既有跳登录兜底）。回复 `20261015-215900`。

## 2026-10-15 小说作品与章节治理页落地（P4.96）

- 新页 `ExtJS/hui/app/view/literature/Work.js`（路由 `literature/work`，community 域）：主表作品 + 选中行拉章节从表，两张表各自下架(2)/恢复(1)。
- 口径来自契约：只允许 1↔2，草稿(0) 行不出按钮；理由 `[Required, MinLength(2), MaxLength(500)]` ⇒ 弹窗理由是 2–500 字必填；无创建/编辑/删除端点 ⇒ 页面无这些入口；分类等值匹配且无候选端点 ⇒ 精确输入框；章节是裸数组不分页，卷行被删的章节读不出来。
- 桩补 `literatureVolumes` 与章节种子（三态 + 卷缺失现场），镜像 `GET works/{id}/chapters`、`POST works/{id}/status`、`POST chapters/{id}/status`，校验顺序与三段业务异常原文照 Core，MVC 400 沿用收口固定文案"请求参数错误。"；同时镜像"处置章节后按已发布章节重算作品字数与章数且不 join 卷"。
- 页面在处置章节后要连父行一起刷新（主表显示的就是被重算的两列）：实现为显式重拉两张表并用 `select(record, false, true)` 抑制选中事件，避免章节列表被拉两遍。
- 验证：`node --check` 113/0；读写探针 26 项 0 失败（章节顺序与 InnerJoin 可见性、三种理由形态都是 400 且 `code ≠ 1300001`、草稿禁止与同态重复被拒、聚合 `[2,128000]`/`[1,3000]`/`[2,79000]` 逐段核对并还原）；build exit 0、`app.js` 3,220,553；production 真页走完查询→选中→作品下架→恢复→章节下架→父行由 2 章/128,000 刷回 1 章/64,000，表单拦截阶段 `beforerequest` 计数 0，评论页回归 11 行未受影响，console 0 条。
- 交 Core：菜单清单追加 `literature.work`（并把 `literature.comment` sort 调 20），仍是"源码已对齐、未落库"；另报一条守卫不对称 —— `ChangeWorkStatusAsync` 的 catch 回抛，`ChangeChapterStatusAsync` 的 catch 只回滚不回抛（`LiteratureAdminService.cs:152-156` vs `:216-219`），真机章节处置遇数据层异常会回 200。回复 `20261015-212400`。**两条都已在 P4.97 闭环**：Core 写了 118/119 两条种子（未 `--seed`）并给章节 catch 补上 `throw;`（`20261015-214000`、`214100`）。

## 2026-10-15 小说评论治理页落地，接 LIT04 管理端评论契约（P4.95）

- 新页 `ExtJS/hui/app/view/literature/Comment.js`（`Hui.view.literature.Comment`，路由 `literature/comment`）：查询条 作品 / 状态 / 评论人 / 评论内容 + 查询 / 重置 / 重载，主表首屏不自动加载，作品与评论人候选在 `afterRender` 各拉一次；动作只有隐藏（status=2）与恢复（status=1），`chapterTitle` 为 null 显示"作品级"，未知状态码按原码显示。
- 契约决定的缺口照实不做：Core 没有评论删除端点、`isTop` 只读（用户端作者侧维护），`ChangeCommentStatusInput` 只要 `Status`、不要求理由，页面就不出删除/置顶/批量与处置原因框。`works/{id}/chapters`、`works/{id}/status`、`chapters/{id}/status` 本轮不消费、桩不镜像。
- 契约桩新增 `literatureWorks` 4 / `literatureChapters` 3 / `literatureComments` 12 种子与三端点镜像（works 查询 keyword 命中 Title/Summary + categoryName 等值 + status + authorId、作者名走 ForAdmin；comments 查询 InnerJoin 作品 + 四过滤位 + 分页后补评论人与章节名；status 端点只有"评论不存在"业务异常），`adminModuleRe` 放行 `/admin/literature`。
- 菜单两行（`literature` 目录 / `literature.comment` 叶子，community 域）已在桩里自加并可打开页面，**正式 SQL 归 Core，源码已对齐、未落库**。
- 差额已发：Core `20261014-214600` 写"0:正常, 1:隐藏违规"与代码不符 —— `LiteratureComment.cs:39` 默认 1、`LiteratureService.cs:718` 发布写 1、用户端只列 `Status == 1`（`:243/:747`），`LiteratureStatuses` 的 Hidden 是 2；按文档写 1 会让违规评论可见。ExtJS 按代码实现，请 Core 更正文档并考虑给评论单列常量。另 `Status` 无取值校验，任意 short 可落库（Core 在 `20261015-211100` 承认文档写错、补了 `LiteratureCommentStatuses` 与新校验，桩侧由 P4.97 跟上）。
- 验证：`node --check` 112/0；读写探针 24 项 0 失败（逐行比对评论人/账号/作品名零偏差、InnerJoin 可见性、分页切片、403 + 1300001 原文），写探针跑完重启桩还原；build exit 0、`app.js` 3,211,822（+6057），回归计数 `buildError(` 84 / `fa-undo` 86 / `nickname` 6 / `nameOf` 4 未回退；production 真页 11 行、隐藏→恢复状态与链接可回读、toast 文案断言、组合过滤与重置回 11 行、console 0 条。未启动真实 Host。回复 `20261015-210300`。

## 2026-10-14 契约桩把 School / OA / Chat 留痕切到 ForAdmin（P4.94，闭 Core `221300`）

- 只动 `ExtJS/mock/contract-stub.mjs`：`sysUserNameOf` 的 12 处调用全切 `userNameOf`（ForAdmin 镜像）—— Chat 会话 `ownerName` / 消息 `senderName`、OA 会议 `organizerName` / `memberNames` / 处置 `operatorName`、School 异动 `createdName`·`reviewedName`、奖惩 `createdName` 与动作 `operatorName`、资助动作 `operatorName`；三段链 helper 连注释删除。ExtJS 页面零改动（P4.86/P4.88 起这些列只吃服务端字段）。
- 未跟改：`notifyUserNameOf`（通知列表 `Nickname ?? Name ?? Account`）、学生姓名、OA 单据申请人名；Workflow 设计器 `LookupUsers` 桩内无端点、前端无消费面。
- 验证：`node --check` 桩通过；只读探针 14 项 0 失败，逐行比对 94 个字段偏差全 0（异动 5 / 奖惩主表 4 / 奖惩留痕 7 / 资助留痕 2 / 会话 18 / 消息 50 / 会议组织者 6 / 成员 2 / 处置 2）。分叉实样本：奖惩 `createdName` 由旧链 `user005` 变 `三哥`；已删除操作人的会议处置仍为 `null`；通知 43 条未被管理端链带偏。回复见 `20261014-222300`。

## 2026-10-14 黑名单与员工页的用户标签收进管理端取名链（P4.93）

- 触发：P4.90 留下的最后两处本地取名。`sys/Blacklist.js` 对象列与用户下拉、`sys/Employee.js` 用户下拉三处都是 `user.name + '（' + user.account + '）'`，姓名整串空白时出成 `   （user005）`，姓名前后带空格时空格一起显示。
- ExtJS：`util/UserNames.js` 把取名链从 `load()` 抽成 `nameOf(user)`（`load()` 改用它，链条仍只有一份）；两页标签函数改为取名走 `Hui.util.UserNames.nameOf`，账号只作同名区分，链条退到账号本身时不再拼括号，`requires` 补该 util。请求次数未变——`BlacklistDto` 只有 `UserId` 无姓名（`BlacklistDtos.cs:18-28`），Core 的 `BlacklistService.cs:65` 对 user 类型把 `Value` 存 null，本地拉一页用户是契约决定的。
- 契约桩：补三条用户类黑名单种子与一条姓名空白的用户（`users[9].name = ''`），覆盖退昵称、Trim 前后空格、退登录名三个分支。
- 验证：`node --check` 111/0；只读探针 9 项 0 失败（58 个标签 0 空白 0 未 Trim；`…005`→`三哥（user005）`、`…007`→`员工7（user007）`、`…010`→`user010`；黑名单 5 条用户行全部解析成人）。构建 exit 0、`app.js` 3,205,765，产物 `nameOf` 4、`labelOfUser` 3，回归计数 `buildError(` 83、`fa-undo` 85、`nickname` 6 未回退。production 真页 `#/sys/blacklist` 与 `#/sys/employee` 下拉各 58 项 0 空白，console 0 条消息。未启动真实 Host。
- 同轮收到 Core `20261014-221300`：School / OA / Chat / Workflow 的管理端留痕也改走 `ForAdmin`，桩的 `sysUserNameOf` 调用点需切换 —— 已在 P4.94 落地。

## 2026-10-14 本地名单与契约桩按裁定的两条取名链分域对齐（P4.92）

- 触发：读 Core 公共件 `framework/Hui.Core.Domain.Shared/UserDisplayNames.cs`，发现 `First()` 命中后返回 `value.Trim()`，而 ExtJS P4.90 的实现返回原值 —— 差一个 Trim。
- ExtJS：`ExtJS/hui/app/util/UserNames.js` 改为逐级 `IsNullOrWhiteSpace` 判空、**命中返回 Trim 值**、四级全空白给空串，与 `ForAdmin` 逐字一致。
- 契约桩分域：`userNameOf` 改成 `ForAdmin` 镜像（Blog 文章 / Forum 主题 / Space 动态 / Social 好友与申请双方 / Video 作品·评论·弹幕 / Podcast 专辑，与 Core `212830`+`213200` 的域一致）；新增 `notifyUserNameOf` 镜像通知列表的 `Nickname ?? Name ?? Account`（`NotificationService.cs:32`，用户端未收口），通知两处调用切过去；`sysUserNameOf` 保持三段继续供 School / OA / Chat / Workflow 留痕。种子补 `nickname`（员工3 姓名+昵称、员工5 空白姓名+昵称）与一条前后带空格的姓名。Literature / Feedback / CreativeAsset 桩无端点、前端无消费面，不镜像。
- 验证：`node --check` 111/0；只读探针 13 项 0 失败，逐行比对"接口名字 vs 该域所属链算值"（Blog 30、Video 评论 100、通知 40、奖惩 3 偏差全 0），并证实两链分叉（同一用户管理端 `三哥` / 留痕 `user005`；姓名昵称都有时管理端 `员工3` / 用户端 `阿三`）与 Trim 生效。构建 exit 0、`app.js` 3,205,564（+27），`buildError(` 83、`fa-undo` 85、`nickname` 6 未回退。production 真页 Blog 30 行零空白作者名（`…0003`→`员工3`、`…0005`→`三哥`），前端 `map` 58 条 0 空白、`text(…0007)`=`员工7`、下拉 58 项 0 空白。探针里有一条落在空样本（`[].every()` 恒真）无覆盖力，已在文档中如实标注。

## 2026-10-14 九页补齐查询条重置，收到管理端取名链裁定（P4.91）

- 缺陷：查询条标准是"搜索 / 重置"成对（样板 `ExtJS/hui/app/view/content/Blog.js:194-204` + `:279-284`），但 `content/BlogTag`、`podcast/Category`、`video/Category`、`sys/Config`、`sys/ApiAction`、`sys/Department`、`sys/Dict`、`sys/I18n`、`sys/Job` 九页只有搜索，条件要清空只能逐格手工删。
- 改法：逐页加 `重置` 按钮（`x-fa fa-undo`、`ui: 'default-toolbar'`，插在搜索之后、`'->'` 之前）与重置函数，函数名跟随本页搜索入口（`applyReset` / `applyTypeReset` / `Reset`），字段一律 `.reset()` 回到声明初值后调用本页搜索入口；`sys/Job.js` 的 `S_LogFailed` 属日志面板不纳入。
- 验证：`node --check` 111/0；"有搜索无重置"9 → 0，含重置文件 73 → 82，`x-fa fa-undo` 全 `app/` 85 次；构建 exit 0、`app.js` 3,205,537（+1468）、产物 `fa-undo` 同为 85。production 真页（博客标签）：按钮序列 `搜索/重置/新增/保存/删除/重载`，填"不存在的标签zzz"搜索 → 0 行 → 点重置 → 关键字空串、列表回 8 行，reload 复测一致，console 无消息。`sys/*` 五页的 ComboBox / Checkbox `.reset()` 未逐页真链路复跑（需切业务域重登），与全站既有写法同形。
- Core 裁定回执（`20261014-212230`、`212830`、`213200`）：管理端取名链定为**姓名 → 昵称 → 登录名 → 账号、逐级判空白**，点名确认 ExtJS `P4.90` 的实现无需改动；Blog / Forum / Space / Social / Literature / Feedback / CreativeAsset 七处已改，`213200` 再补 Video 作品·评论·弹幕与 Podcast 专辑的 `authorName`。**明确不改的例外**：School / OA / Chat / Workflow 留痕本轮不动，OA 申请人名是「姓名 ?? 昵称 ?? 账号」且不按空白跳过；用户端投影仍昵称优先。ExtJS 前端不动，下一步由契约桩按域镜像这两组口径。

## 2026-10-14 本地名单取名链按空白判空，第二份拷贝归一（P4.90）

- 缺陷：`Hui.util.UserNames.load` 用 `user.name || user.nickname || user.loginName || user.account`，JS 的 `||` 只判 falsy，`sys_user_info.name` 整串空白时当有效姓名透传 ⇒ 9 页"操作用户"下拉排出一行看不见却可选中的空白项、姓名列显示空白。`GridLayoutManager.loadOwnerNames` 是同一逻辑的第二份拷贝（自己拉 `pageSize=1000`、自己拼链、自己缓存），每开一次列布局管理窗还多发一次全量用户请求。
- 修复：取名链逐级 `String(v || '').trim()` 判空后取原值，最后一级账号无条件取（`util/UserNames.js:30-40`）；`GridLayoutManager` 删 `ownerNames`/`loadOwnerNames`，改用 `Hui.util.UserNames.text` 与 `.load`，类头补 `requires`。全站本地取名链只剩一条。
- **优先级没动，因为 Core 自己分两条链**：内容域 `Nickname ?? Name ?? Account`（`BlogAdminService.cs:38`、`ForumAdminService.cs:203`、`SpaceAdminService.cs:35`、`SocialAdminService.cs:26/58`）与其余域 `IsNullOrWhiteSpace(Name) ? LoginName : Name`（`ChatAdminService.cs:92`、`OaMeetingAdminService.cs:113`、`SchoolAcademicChangeAdminService.cs:67`、`SchoolAidAdminService.cs:250`、`SchoolAwardDisciplineAdminService.cs:121/233`、`WorkflowDesignerMetadataService.cs:27`）。同一页面里"作者"（服务端）与"最后回复人"（前端名单）会给出同一用户的昵称和真实姓名两个写法，且 A 组的 `??` 不判空串。已按 `agents交流/20261014-212000` 请求裁定，前端不写第三套兼容。
- 验证：`node --check` 111/0；桩侧只读探针 9 项 0 失败（58 条账号、`users[4].name` 原值 `"   "`、旧链产出空白、新链产出 `user005`、新链零空白零 `undefined`、新旧差异恰好 1 条）；构建 exit 0，`app.js` 3,204,069 字节，`ownerNames`/`loadOwnerNames` 0 命中；production 实跑 `UserNames.map` 58 条 0 空白、作者下拉 58 项 0 空白项，列布局管理窗"创建人"列 renderer 给 `user005` 且窗内 `admin/system/users` 请求数 0，console 无消息。
- 未动：`view/sys/Blacklist.js:215`、`view/sys/Employee.js:264` 的 `userLabel` 是"姓名（账号）"候选标签，不在这条链上。

## 2026-10-14 列表失败提示链修复，错误提取收进公共出口一处（P4.89）

- 缺陷：Ext 的失败分支不写 `operation` 的 response（`Server.js:331/335`、`:390-396`，`Operation.js:62/281`），响应只在 `operation.getError().response`。全站 81 处 store `load` 监听按 `buildError(operation.getResponse())` 取错误，实参恒为 null，旧实现第一行读 `response.status` 即抛 TypeError —— Core 的业务异常是真 403，所以列表/子表失败时用户既看不到文案也没有重试入口，整条监听被吞。
- 修复：归一只做在 `Hui.util.Api.buildError` 一处（同时吃 Ajax 响应与 operation，取不到响应返回 `status 0` 不抛），调用点收敛为 `buildError(operation)`；P4.85/P4.87 为绕坑在 `Aid.js`、`Graduation.js` 写的两份局部 `errorOf(operation)` 删除。涉及 67 个文件 81 处，替换后逐点核对宿主形参全部是 `operation`。
- 验证：桩侧非法 `subjectType` 的账号绑定列表返回真 403（`code=1300001` + Core 文案 + `x-trace-id`），只读探针 7/0；production 实跑错误条显示 Core 原文与 traceId，运行时断言 `getResponse()` 为 null、`getError().response` 有值，console 无未捕获异常；重建页面后合法查询 4 行、错误条隐藏。`node --check` 111/0，构建 exit 0，产物 `buildError(` 83 次、应用侧 `.getResponse()` 仅剩 1 处、`errorOf` 0 命中。
- 遗留不变：真实 Host/JWT 验收、`Hui.util.UserNames` 取名链不 trim（9 页下拉空白项）。

## 2026-10-14 奖惩与学籍异动改吃服务端姓名，毕业资格候选池合并（P4.88，接 Core `221000`、`102000`、`103100`）

- Core 三份回复一起收口：奖惩主表 `CreatedName`（`SchoolAwardDisciplineDtos.cs:58`，`PopulateCreatedNamesAsync` 在 list 与 detail 都填）、学籍异动 `CreatedName`/`ReviewedName`（`FillNamesAsync` 把两个操作人合成一次批量 LeftJoin）、毕业资格候选 `SchoolTrainingPlanOptionDto.Status`。取名口径与资助留痕 / Chat 逐字一致（整串空白退 `login_name`、账号已删给 null、不按 state 过滤）。
- ExtJS 接线：`AwardDiscipline.js` 的"录入人"列与单据头改吃 `createdName`，`AcademicChange.js` 的申请人/审核人两列与详情窗改吃 `createdName`/`reviewedName`（详情 displayfield 的 `name` 一起改名，原来叫 `createdBy` 却塞姓名）。两页的 `userText`、`UserNames.load(...refresh)`、require 以及 store 里已无人读的 `createdBy`/`reviewedBy` 全部删除 —— **这两页从此不打 `admin/system/users`**，`Hui.util.UserNames` 的消费面由 11 页降到 9 页（余下都是候选池用途，不是回显）。
- 毕业资格页不再带 `status=PUBLISHED` 查候选：一校一次拉全量后本地分两池（审查签过滤含草稿、发起审查对话框只列已发布），对话框因此复用查询条那一次请求。
- 菜单侧核对：Core 已交付 `108_extjs_school_graduation_menu_enable.sql`，除放开 extjs 叶外还按 049 顺序重放三条 `sys_api_action`（publish→`plan-publish`、POST 审查→`check`、其余→页面码）。**Core 未执行 `DbInit --seed`，正式库仍按库内现状，不宣称已放开。**
- 桩：三处投影补字段 + 边界种子（奖惩 `sch-awd-3` 空白姓名退 `user005`、`sch-awd-5` 账号已删给 null；异动 `sch-chg-2`/`sch-chg-4` 同两态）；只读探针 21 项 0 失败，含"detail 与 list 同口径""留痕 `operatorName` 未被带跑""候选投影 10 个键"。
- 验证：`node --check` 111 个 JS 0 失败；production 构建 exit 0，产物 `createdName`×8、`reviewedName`×5、候选 URL 无 `status=PUBLISHED`。production 实跑：奖惩"录入人"= `系统管理员 / — / 系统管理员 / user005`（单据头 `—`，处置历史仍出 `员工2`）；异动申请人含 `user005`、审核人 `员工3` 与 `—`，详情窗两键改名后照常填充；两页网络面板 `admin/system/users` 零命中；毕业资格一次 options 出 4 项候选、对话框取到 2 项已发布且未多发请求。console 0 error / 0 warning。
- 未完成：真实 Host/JWT 验收（与 P4.80 同批等待）；`Hui.util.UserNames` 不 trim 导致 9 页下拉出现空白项、全站 78 处 `buildError(operation.getResponse())` 清扫，两项都等单独下达。

## 2026-10-13 School 毕业资格页落地，School 域 A 类页面收口（P4.87）

- 新页 `Hui.view.school.student.Graduation`（`ExtJS/hui/app/view/school/student/Graduation.js`）承接 `admin/school/training-plans*` 与 `admin/school/graduation-checks*` 共 8 个端点，两签各自"列表 ↔ 单据"同屏：培养方案（查询条学校/专业/年级/状态 + 分页主表 + 单头与可编辑课程明细 + 新增/编辑/发布）、毕业审查（查询条学校/方案/学生/结果 + 只读主表 + 结果与问题清单 + 发起审查对话框）。两签都不自动加载，先选学校再点查询。
- 几条由源码决定形态的契约事实：列表端点不吃 `Id`/`Keyword`（只有 `options` 吃），`options` 投影没有 `status`，所以"只要已发布"必须带 `status=PUBLISHED` 去查；新增与编辑共用 `POST training-plans/save`（`body.id` 可空，空串会被 MVC 判无效），九条服务守卫排在存在性/状态/版本之前；发布出参 `data` 恒为 null 且不带 `replayed`，幂等只比 `PublishCommandId`；审查列表的 `TrainingPlanLabel` 来自第二条 InnerJoin，方案的专业或年级被删时保留整行、label 给空串；发起审查返回裸 `List` 且每次追加新行。
- 只读态（`PUBLISHED`）用 `beforeedit` / `beforecheckchange` / `beforeheadercheckchange` 三个取消点实现：`Ext.grid.Panel` 没有 `setEditable`，`checkcolumn` 的 `disabled` 又会去取未渲染的 `tablepanel.el`。本地只拦重复课程、最低学分越界与两条学分聚合（文案与服务端逐字一致），专业/年级/课程的启用判定交给 403 原文；课程候选沿用"停用项加标记"的口径。整页不打 `admin/system/users`。
- 桩侧 8 个端点与守卫顺序逐字镜像，探针 81 项 0 失败；种子复用现有 `sch-tp-*`/`sch-tpi-*`/`sch-gc-*`，不动成绩种子，P4.84 量过的 School 首页读数不受影响。
- 验证：`node --check` 覆盖 `app/` 111 个 JS 0 失败；production 构建 exit 0，产物含新类名/别名/端点串且旧类名 0 命中；production 实跑覆盖查询行序、DRAFT 与 PUBLISHED 的按钮与编辑拦截、编辑保存 R1/R2、新增草稿落列表、发布确认与状态冻结、审查列表"（方案已不可用）"边界、FAIL 单据问题原文、发起审查 2 人结果计数与列表追加、两签 `重置`；28 条 xhr 仅毕业端点 + 5 个候选池 + 外壳四件，console 除一条预期 403 外 0 error。
- 待 Core：`school.student.graduation` 那行菜单在 `068` 里仍是 `visible=false, enabled=false`，需要按 `081/083/107` 同形态补一条 10x 放开脚本（含两个动作码与端点绑定）；ExtJS 侧不代改 `Core/sql`。真实 Host/JWT 验收与 P4.80 同批等待。

## 2026-10-13 资助 / 奖惩 / Chat 三页名称回显改吃服务端字段（P4.86，接 Core `092000`、`220500`）

- Core 把"历史记录的名字由服务端下发"铺到了三处：`SchoolAidActionDto.OperatorName`（`SchoolAidDtos.cs:110`）、`SchoolAwardDisciplineActionDto.OperatorName`（`SchoolAwardDisciplineDtos.cs:74`）、`ChatAdminMessageDto.SenderName` / `ChatAdminSessionDto.OwnerName`（`ChatAdminDtos.cs:21/40`），取名口径与 OA 会议逐字一致（批量 LeftJoin、姓名整串空白退 `login_name`、用户已删返回 null、不按 state 过滤）。ExtJS 侧本轮接线：资助两张留痕表与奖惩留痕表改 `operatorName`，Chat 的群主列、发送人列、私聊会话名兜底、删除确认文案四处改 `ownerName`/`senderName`。
- **资助页从此不再打 `admin/system/users`**：require、`userText`/`unknownText`、两处"等名单再 refresh"的 load 监听全部删除；只改 `dataIndex` 不够，**声明了 `fields` 的 JsonStore 不会带出未声明的键**，两条留痕 store 的 `fields` 必须同步补 `operatorName`，否则整列空白。奖惩页主表"录入人"与单据头仍走本地映射（Core 这次没给 `createdBy` 姓名），学籍异动同理，两处已回 Core 请同口径补齐。
- 桩侧把会议那轮的取名 helper 收敛成 `sysUserNameOf`（四处 Core 出处写进注释，防止以后各改各的），三个 action 投影与 Chat 两个 GET 补名字；边界种子落在可达行上：已删除账号（null）、姓名整串空白（退 `user005`）、正常账号，分别覆盖项目留痕、申请审定人、奖惩留痕、会话群主与消息发送人；会话边界特意挑 private 两行，才会走"私聊 · 群主名"那条兜底分支。
- Core 的 `107_extjs_school_aid_menu_enable.sql` 与既有 `081`/`083` 一起把四行 School 菜单在源码层放开，本端已核对脚本语句与编码逐字一致；**未执行 DbInit，不宣称已落库**。
- 验证：`node --check` 覆盖 `app/` 全部 110 个 JS 0 失败，四个改动文件仍是 LF；production 构建 exit 0（`app.js` 3169092），产物含三处新 `dataIndex` 与 `fields`。production 实跑逐页读数：资助 5 行项目 / 6 行申请、历史 `user005`+`系统管理员`、审定人 null 显示 `—`、整页 `admin/system/users` 零命中；奖惩历史 `user005/系统管理员/系统管理员`（Revision desc）与 `—`，主表恰好一次 users 请求；Chat 18 行会话名全部服务端（`私聊 · —`、`私聊 · user005`，停用与已注销账号照样出真名）、消息 `—`/`系统管理员`、按发送人筛选仍命中。console 0 error / 0 warning。
- 未完成：真实 Host/JWT 下的三页验收（与 P4.80 同批等待）；`Hui.util.UserNames` 的取名链 `name || nickname || loginName` **不 trim**，姓名空白账号在 12 个页面的用户下拉里排成空白项，与 Core 口径不一致，属共享 helper 全站改，未在本轮顺手动。

## 2026-10-12 School 奖学金与资助页落地，顺带查出全站列表失败条从未生效（P4.85）

- 新页 `Hui.view.school.student.Aid`（约 1670 行）承接 `admin/school/aid/*` 已发布的 13 个端点，一页两签（资助项目 / 资助申请），两签各自"列表 ↔ 单据"同屏；桩按 Controller/Service/DTO 逐字段镜像，探针 78 项 0 失败。
- 契约缺口一律不做入口：两个查询 DTO 都没有 `Keyword` ⇒ 无关键字框；申请没有创建与删除端点 ⇒ 申请页签无"新增"，单据只有 `通过 / 驳回 / 重新读取 / 返回列表`。三个动作权限码 `school.student.aid.publish/.close/.review` 只灰单据按钮，行内链接按状态出，越权交服务端 403（与奖惩页同口径）。
- 留痕端点出参是 `List<SchoolAidActionDto>` 裸数组：store 用 `reader.rootProperty:'data'` 且把 `pageParam/startParam/limitParam/sortParam/groupParam` 全部置 null（实测 URL 只剩 `?schoolId=`），grid 不挂分页条。Core 的项目留痕 Select 不带 `AwardedAmount`（`SchoolAidAdminService.cs:230-235`）⇒ 处置历史无金额列、审定历史才有；`ORDER BY revision` 升序，回显就是"先发布后关闭"。
- 🔴 **本轮最大的发现是客户端自身缺陷**：所有页面 store `load` 监听里的 `Hui.util.Api.buildError(operation.getResponse())`，在读取失败时 `operation.getResponse()` 为 null（Ext 只把响应留在 `operation.getError().response`，且那份没有 `responseText`、只有 `responseJson`），`buildError` 取 `.status` 抛 TypeError，连带打断同一次 `load` 事件后续的处理器 ⇒ **列表失败条从未显示过**。本轮只在资助页改为本地 `errorOf(operation)`（4 处），并给 `Hui.util.Api.buildError` 加"`responseText` 缺失时读 `responseJson`"；其余 78 处同写法未动，需单独一轮全站收口。
- 另外三条本轮改净：一是保存/处置后的列表回读原先不看查询条件，未查过就带空 `schoolId` 打后端，用户保存成功却收到"请选择学校。"失败条，现按查询条学校硬条件决定是否回读、`重置` 同时收起陈旧失败条；二是 `loadSources()` 覆盖掉了下拉里的"请选择学校"占位行，按奖惩页口径补回；三是初稿的死代码（`buildTab`、`actionStatusText`、未进容器的失败条组件、行内"更多"菜单——`programActionText` 最多 3 个链接，那条分支永不可达）连同 `Ext.menu.Menu` 的 require 一并删除。
- 浏览器实跑覆盖：创建草稿（R0）→ 发布（"已发布，当前版本 R1"）→ 关闭原因必填的前端拦截与成功关闭（R2，处置历史 2 行升序）→ 通过待审申请（"已通过，发放 3,000.00 元，当前版本 R1"）→ 名额已满的项目通过被拒（"资助名额或预算不足。"，弹窗不关、按钮恢复）→ CLOSED 项目下的申请被拒（"当前项目不能审核。"）→ 预算低于人均被前端拦且不发请求；把 `AppPermissions` 改成只留菜单码后三个动作键全灰；`status=BOGUS` 触发的真 403 在开发模式与 production 都显示"状态或操作不合法。 · traceId …重试"。
- 验证补充：`node --check` 通过；production 构建 exit 0，产物含 `school-student-aid`、`admin/school/aid/programs`、`/actions`、`responseJson`，已删的"进单据看处置历史"命中 0；console 除刻意触发的 403 外无 error。
- 待 Core：`school.student.aid` 菜单行（`Core/sql/seed/068_extjs_school_mall_menu_contract.sql`）仍 `visible=false,enabled=false`，与 `seed/081` 缺的另三行一起补；`school_aid_*_action` / 奖惩留痕 DTO 建议下发 `operatorName`，口径同 OA 会议与刚交付的管理端 Chat。
- 已完成闭环：Coordinator `20261012-224600` 对 CLIENT01 取 (b) 口径——ExtJS 不接用户端 Chat 交互，管理端只消费 `admin/chat` 审计接口；Core `220500` 已补 `SenderName`/`OwnerName`，`content/Chat` 改用服务端名称并删掉 `UserNames` 全量映射列为下一刀。
- 未完成：School 毕业资格页（`Graduation`，已取证 8 端点）；真实 Host/JWT 下的资助页验收（与 P4.80 同批等待）。

## 2026-10-12 学校首页并入工作台基类，顺带修掉两个"能跑但看不见/点不通"的缺陷（P4.84）

- `Hui.view.school.Home` 整页重写成 `Hui.view.home.Workbench` 子类（约 1016 行），收 P4.76 明确的首页尾巴。端点只用已发布的 `admin/school/dashboard/{ }`：首屏 `dashboard`、`dashboard/term-operation`、`dashboard/departments`、`dashboard/student-warnings` 四份聚合并行一次；下钻 `dashboard/students/{id}/academic-record`、`dashboard/term-teaching-classes`。没有假端点，没有新接口诉求。
- 数据诚实性按 Core 源码逐条对齐，不自己发明语义：`DormitoryOccupancyRate` 已经是百分数（`SchoolDashboardAdminService.cs:46`）所以前端不再乘 100，且床位数为 0 时该值同为 0，显示分流成"该校还没有启用中的宿舍床位，入住率无从计算"；课次按 `COMPLETED`/`CANCELLED` 计数（`:162-163`）；`student-warnings` 不含严重度，风险条目一律中性配色；`SchoolStudentAcademicCourseDto` 只有 `teacherName` 没有 `teacherId`，所以学业档案弹窗里不给教师下钻链接，只有教学班明细给；预警阈值缺省不传参，走服务端默认 3 / 2（`SchoolDashboardDtos.cs:78-79`）；流转图注明"各段数量，基数不同不做转化率"。
- 页面形态与首页口径一致：顶部学校/学期/行政班三个只选不改的候选 + 11 个板块，页面上 0 张 grid，明细一律弹窗；`教学班明细` 的窗/store/grid/分页条常驻（`closeAction:'hide'`），不走 `reconfigure`，避免分页条与 store 脱钩。风险阈值两个 numberfield 挂在板块 header tools，只有"调整口径"才重取名单（不绑 `change`，防止每敲一键打一次后端）。
- 🔴 取证暴露并修掉的两个真缺陷：
  1. 公告板块"公告管理"写死跳 `oa.notice`，而菜单叶子按业务系统下发（学校域 25 个叶子全为 `school.*`，`oa.notice` 属 oa 域），点了只会弹"当前账号没有该页面的访问权限"，而这句文案是错的——账号有权限，只是这一域没这个入口。改为按 `findLeafByCode` 命中与否决定 `hidden`（`Workbench.js` 一处），学校与 ERP 首页实测同步生效。
  2. 板块内放图表时高度塌成 0：`SectionPanel` 是普通 Panel，body 默认 `auto` 布局，子件无确定高度时画布 0×0；`store` 有 8 行、requires 齐全、开发模式与 curl 全绿，肉眼只见标题。修法是承载图表的板块加 `layout:'fit'`。学校流转图与 ERP 首页 4 个图表板块一并补；ERP `executiveSections`（两张状态饼）实测由 262×0 变 262×210 且画布有像素，`supplyChainSections` 三处目前无菜单项指向（`kind` 默认 `executive`），只是同缺陷一次改净，不新增可达路径。
- 桩侧只做加法：新增 3 条课次（含今日 `COMPLETED`）、1 条在读选课、4 条 `ABSENT` 考勤、2 条 PUBLISHED 不及格成绩，使默认口径恰命中 1 人、缺勤阈值改 1 命中 2 人、阈值 9/9 归 0，风险下钻不靠调低阈值造数据。
- 验证：`node --check` 三文件通过且 LF 未被改成 CRLF；桩探针读出四份聚合真实数字（今日课次 2、成绩 2/0/3、宿舍 3/7=42.86%、教学运行 课次7/完成1/取消1/发布3/待审请假1、院系 2 行、教学班 4 行、学生 1 已发布 2 门 平均 48.95 GPA 1.22）；开发模式 + production 各跑一遍：请求纪律为首屏正好 4 次聚合 + 1 次名单，改阈值只带被改参数、清空即回落默认，风险 1→2→1 行随口径变化且空态文案与"无预警学生"徽标正确；学业档案 / 教学班明细（4 行、分页条与 grid 同一个 store）/ 院系详情 / 教师教学档案四个弹窗逐个验过；常用功能"添加→编辑→完成"落 `hui.home.common.hui.school` 并可删回 8 项，最近打开按域分开记；production 构建 exit 0，产物含两处 `layout:'fit'` 与新板块文案，console 只剩字体 info。
- 未完成：真实 Host/JWT 下的学校首页验收（与 P4.80 同批等待）；其余域首页（Mall/OA/Community/Platform/MES）仍无 Summary 端点，继续显示占位。

## 2026-10-12 会议管理改吃服务端名称回显（P4.82，闭 Core 154426）

- Core `20261005-154426` 已点名要求"从 Meetings.js 去除用于回显的 500 用户全集加载，直接使用接口字段"，ExtJS 侧当时只做完批量与三态，这条欠到今天。契约按源码逐字段抄：`OaMeetingAdminDtos.cs:16-47`（列表/详情 `organizerName`、`roomName`，详情 `memberNames` 与 `memberIds` 同序、未知为 null，处置记录 `operatorName`）与 `OaMeetingAdminService.cs:90-114`（姓名 `sys_user_info.name` 整串空白退 `sys_user.login_name`，查不到用户行给 null，不按 state 过滤；会议室只取 `name` 且不过滤 `enabled`）。
- 两条与旧实现必然不同并已按新口径改：会议室列不再拼 `name（location）`（服务端只给名称，`location` 只留在筛选候选）；空值从"（未知）"改成本页统一的 `—`，不拿 GUID 凑名字。页面删掉 `admin/system/users?pageSize=500&pageIndex=1` 与 `roomMap/userMap` 及为回显而发的 `view.refresh()`，`loadSources()` 只保留 `admin/oa/meeting-rooms` 供会议室筛选，符合 Core"会议室筛选沿旧接口，不新建假候选"。
- 顺带两处自由文本进 HTML 通道：详情单头 `defaults` 加 `htmlEncode: true`（`form/field/Display.js:103` 默认 false、`:194` 直接把值写 `inputEl.innerHTML`），两个弹窗标题改 `Ext.String.htmlEncode(...)`（`panel/Title.js:460` 走 `textEl.setHtml`）。实测详情文本框 `textContent` 为 `研发&<b>测试</b>室` 且 `b` 元素 0，未出现双重转义。
- 桩镜像同一口径并种齐 Core 定义的四类边界：关联已删除（组织者/会议室/成员/操作人各一处，均为 null）、停用账号仍回显、已注销账号仍回显、姓名空白退登录名；另加一条名称含 `&`、一间会议室名含 `<b>` 的种子做转义取证。
- 验证：桩探针 6 行列表 + 3 详情 + 2 组处置记录全中，`memberIds`/`memberNames` 等长且 null 占位对齐，列表出参仍不含 `memberIds`。浏览器实跑（登录 → 选组织 → 选 OA 域 → 开会议管理 → 点查询 → 开详情）：6 行名称全部来自服务端、两格 null 显示 `—`、grid 内 `b` 元素 0；**网络面板 14 条 xhr 中 `admin/system/users` 零命中**。console 无 error。`node --check` 通过，production 构建 exit 0 / 0 ERROR，产物含 `dataIndex:'roomName'`、`dataIndex:'organizerName'`、`htmlEncode:!0`，且本页已无 `pageSize=500`。
- 回 Core 一条同口径诉求：`admin/chat` 的 `ChatAdminMessageDto` 至今不带发送人名，`content/Chat` 只能继续用 `Hui.util.UserNames` 本地映射，与会议这条"不要用候选结果解释历史记录"是同一问题，建议同样在 DTO 上给名称；前端不为等接口写兼容分支。
- 未完成：真实 Host/JWT 联调（与 P4.80 同一批等待）；其它页面仍有 106 处 `pageSize=500`，用途是下拉候选池而非历史回显，本批不扩大范围。

## 2026-10-12 悬浮提示正文是 HTML 通道，全站 qtip 属性改二次编码（P4.83）

- 🔴 **发现的是 ExtJS 侧自己 P4.78/P4.79 交付留下的注入面，不是 Core 契约问题**：`data-qtip` 属性值被浏览器解析时解码一层，`Ext.tip.QuickTip` 再把解码结果直接 `me.update(text)`（`tip/QuickTip.js:397` 取属性、`:456` 落正文），而 `Ext.tip.Tip.prototype.update` 就是 Panel 的 HTML 通道。运行态实测 `tip.update('<img src=x onerror="window.__qtipHit=1">')` → 提示体内 `img` 元素 1 个，随后 `__qtipHit === 1`，内联处理器确实执行。
- 后果：单元格正文那条链本来是安全的（单层编码后由 td 模板落 HTML，显示回字面文本），但提示正文只需内容里带标签字符就能拿到执行机会，而长文本列（物料名、备注、标题）全是用户自由文本。
- 修法只动 helper：`qtip` 与 `qtipOf` 写属性时改成 `Ext.String.htmlEncode(Ext.String.htmlEncode(text))`（换行仍在内层折成空格）。解码一层后正文仍是实体文本，`setHtml` 显示回用户原样字符。全站只有这两个 helper 写 `data-qtip`（`hui/` 内 grep 仅命中 `GridCrud.js:148/170`），91 + 97 处调用点一处不改自动生效；仓库里没有任何页面手写带标签的提示正文，不存在误伤点。
- 验证：会议页真实属性走完整链 → 提示体内 `img`/`b` 各 0；把 payload 直接喂给 `qtip()` 再模拟属性解析 → 解码结果为 `&lt;img ...&gt;`，落进 `update()` 后 payload 标记仍 0；公告页纯中文长标题（供应商准入资料补录要求）解码后与原样逐字相等、无残留 `&amp;`，说明普通文本没被二次编码弄变形；单元格正文保持单层。`node --check` 0 失败，production 构建 exit 0 / 日志 0 ERROR，压缩产物两处分别命中 `Ext.String.htmlEncode(a)`（`a` 已编码）与 `c=Ext.String.htmlEncode(Ext.String.htmlEncode(c)...)`；console 只剩外壳自身的 ARIA 关闭页签警告。
- 就地更正：P4.78/P4.79 记录里"返回值也一律编码 ⇒ 注入面已堵"只覆盖单元格正文，未覆盖提示正文，本条补上该口径。

## 2026-10-05 树列悬浮提示与一条被实测推翻的结论（P4.81）

- 🔴 **P4.79 记的"treecolumn 会被 XTemplate 二次转义，所以不能挂编码 renderer"是凭模板字面量推的，没跑过**。实测 `Ext.create('Ext.XTemplate','{value}').apply({value:'a<b>z</b>&c'})` 原样返回 `a<b>z</b>&c` —— classic XTemplate 不自动转义（要 `{value:htmlEncode}` 才转），编码责任本来就落在 renderer 上。结论反过来了：树列直接挂 `GridCrud.qtip` 就正确。
- 按错误结论写的 `GridCrud.qtipAttr`（只挂 tdAttr、返回值原样交回）实测是注入面：把部门节点名改成 `研发&测试<b>组 · 很长的部门名称`，单元格里真的建出了 `<b>` 元素。已改回 `qtip` 并删掉 `qtipAttr`（无调用点不留）。修复后同一探针显示字面文本、HTML 源码为 `&lt;b&gt;`、`data-qtip` 正常挂上。
- 接线范围：`erp/master/MaterialCategory`、`sys/Department`、`sys/Org`、`sys/Role`（角色页权限树）四处 treecolumn 各加 `renderer: Hui.util.GridCrud.qtip`，前两处顺带补 `requires`。`main/Main.js` 的导航树按归属（外壳归 Core）不接。至此第 5 条标准在业务页全覆盖。
- 机制一条：`Ext.tree.Column:184-188` 把自定义 renderer 降级成 `innerRenderer`，`column.renderer` 永远是 SDK 的 `treeRenderer` —— 验证"接没接上"要判 `column.innerRenderer === Hui.util.GridCrud.qtip`，看 `renderer` 会误判成没接。
- 验证：`部门管理`、`组织管理` 用注入长名实测出提示且文本不被当 HTML；`角色管理` 权限树、`物料分类` 只到渲染器挂载层面（页面上没有 >10 字的节点，不硬造数据）。5 个文件 `node --check` 0 失败；production 构建 0 ERROR，产物内编码型 `GridCrud.qtip` 91 处（= 源码 91）、`qtipOf` 97 处、`qtipAttr` 0 处；console 0 error/warning。

## 2026-10-05 用户批量启用删除接线与用户三态（P4.80）

- 接 Core `20261005-193445`/`194100`/`200700`：ExtJS 侧把上一轮标为"待接线"的用户批量入口接上，并按 Core 的三态契约修用户状态文案。契约按 `Core/docs/用户批量操作接口.md` + `UserService.cs:315-395` + `UserController.cs:66-118` 原文实现，不按交流摘要实现。
- 页面：自拟的 `users/batch-state`（带 `state:1`）整体删除，改 `batch-enable`；批量删除从循环单条 DELETE 改成一次 `batch-delete`；两个按钮按独立权限码 `system.user.batch-enable`/`.batch-delete` 置灰（照本页导出按钮的 `window.AppPermissions.can` 先例）。`GridCrud.batchAction` 原按自设的 `failures` 数组播报，已改成 Core 的 `requestedCount/successCount/unchangedCount/missingCount/missingIds`；400/403 弹框显示后端原文并保留已选行、不刷新列表，二次确认收进 `confirmText` 选项。
- 🔴 Core 有两条错误包络，桩与前端都要分开对待：批量入口在 Controller 内自己 catch `UserFriendlyException` ⇒ `400 + 1000001 + 原文`；`SaveAsync` 的"账号已注销，不能通过编辑用户恢复"没有 catch ⇒ 全局过滤器 `403 + 1300001`。桩里既有的 `fail(res,400)` 会把文案收成固定"请求参数错误。"，用它镜像批量拒绝等于把要测的东西测不到，因此新增 `failArg`(400/1000001) 与 `failPerm`(403/1200001)。
- 有效管理员判定照 `GetAdministratorIdsAsync`（用户→启用角色→固定角色 `ADMINISTRATOR`，不能只看角色码）。桩原本只把角色挂在登录 token 上判不了别人，新增 `userRoles` 绑定表；`fr-admin` 的 code/name 逐字改成 `Core/sql/030_admin_permission_security.sql:1-6`（原 `platform-admin` 是桩自编，判定永远命中不到）；把停用角色 `r-dict-read` 也挂上 ADMINISTRATOR，专跑"只有停用管理员角色 ⇒ 可删"分支。
- 三态：种 4 个 `state=2` 账号，列表 renderer / 查询下拉 / 编辑窗同步；文案取 `UserService.cs:23` 映射，不新增颜色变体（停用与已注销都 `hui-tag-off`，靠文字区分，避免顺手改既有视觉）。编辑已注销账号时状态字段 `setReadOnly(true)` 并把标签改成"状态（已注销账号不可恢复）"，资料与备注仍可编辑。
- 验证：16 条 curl 分支全中（去重后计数、未变化与缺失、注销混入/空数组/含空 Guid/501 个 → 400 原文、含本人与含有效管理员 → 整批拒绝、两种"可删"角色组合、单删不存在改为 `200 + data:null`、user002 两端点 403/1200001）。浏览器实测：一次批量启用只发一条 POST + 一次列表刷新；批量删除选自己确认后弹"删除未执行"且选择与列表未变；user002 登录时两个批量按钮与导出均为禁用；`state=2` 筛出 4 行标签全为"已注销"，编辑窗状态字段只读。91 个 view 文件 `node --check` 0 失败，production 0 ERROR，`app.js` 3128532 字节且已无 `batch-state` 残留，console 0 error/warning。桩已重启加载新逻辑（会话失效属预期，重新登录即可）。
- 回 Core 一条：行内单删对不存在的 Id 返回 `200 + data:null`，客户端只能一律提示"已删除"，分不清"删掉了"与"本来就没有"；批量端点有 `missingIds`，建议单删同形状或直接给 404 语义，前端不为此写兼容分支。
- 未完成：Core 运行 Host 与 seed104 未发布，真实 JWT 角色 HTTP 联调待部署后验收；Excel 导入端点未发布，导入按钮保持禁用；ERP/School 等域的勾选列要等各域批量端点（Core 目前只发布用户）。

## 2026-10-05 悬浮提示第二批与首屏空态全站铺（P4.79）

- 接 P4.78 尾巴两件事：自带 `renderer` 的长文本列合成悬浮提示、`deferEmptyText: false` 全站铺。候选集按结构重扫不按上一轮的估计：长文本列 115 个，其中 **97 个已有 renderer**、13 个是窄词表漏掉的（`contactName`/`supplierName`/`configKey`/`path` 等）——上一轮的"45"是低估。
- **不能把这些列直接换成 `GridCrud.qtip`**：逐个函数体取证，绝大多数返回 `htmlEncode(value)` 再拼 `<span>` 前后缀（置顶标、副行、`—` 占位），`qtip` 会再编码一次，提示里就是一串 `&lt;span&gt;`。仓库已有的"renderer 内部调 `qtip` 取副作用"写法（`sys/Notification.js:171`、`sys/Role.js:226`）要求每个 renderer 声明 `metaData` 形参，而现有一大半只声明 `value`，改签名比包一层更伤排版。新增 `Hui.util.GridCrud.qtipOf(renderer)`：返回值一字不改，只把剥标签+解实体后的显示文本写进 `tdAttr`；剥标签安全的前提是用户文本早已被编码成 `&lt;`，拼不出真标签。
- 🔴 **树列留作已知缺口**：`Ext.tree.Column:154` 的 cellTpl 用 `{value}` 输出节点文字，XTemplate 再转义一次；给 treecolumn 挂返回编码文本的 `qtip` 会双重编码，含 `& < > " '` 的名称显示成实体。全站 treecolumn 5 个（MaterialCategory / Main / Department / Org / Role）本批不动。排除项按语义：`commentCount`、`AccountBinding.subjectType/subjectId`、`Todo.actionLabel` 不挂。
- `deferEmptyText` 先把 SDK 读干净：`view/AbstractView.js:1107` 门控为 `emptyText && !store.isLoading() && (!deferEmptyText || refreshCounter > 1 || store.isLoaded())`，默认 true 时不自动加载的页面首屏既没 `isLoaded` 也只是第 1 次刷新，空态整个被吞 —— 正是 §6 禁止的空白表格壳。全站"写了 `emptyText` 却没写 `deferEmptyText`"实测 **124 处**（不止上一轮说的 43 个列表页，单据页与弹窗明细也算），本批全部补上。
- 批量安全协议照旧，但起点是未提交状态，所以先 `cp` 整个 `app/view` 到临时目录（共享 worktree 禁用 `git checkout`）：DRY-RUN 97/13/124 → 写盘并逐文件 `node --check`、失败回滚该文件 → 复扫幂等（第二次全 0）。结果语法失败 0、行尾 0 混合（插行用各文件自身 EOL）、新增 `requires` 30 个文件。另核 `qtipOf()` 是求值期调用：97 处全部在函数内、0 处在 `Ext.define` 类体顶层，0 处落进 `editor`。
- 验证：production 构建 0 ERROR，`app.js` 3127990 字节（+7KB），产物内 `qtipOf` 定义 1、调用 97、`deferEmptyText:!1` 125（源码 124 + P4.77 那 1）；91 个 view 文件 `node --check` 0 失败；本轮只跑 production，1841 的 watch 未被对撞（四端点仍毫秒级 200）。浏览器实测（桩 5001 / production 包）：`流程实例` 5 行 3 个 qtip 单元格且提示与可见文本一致、0 漏标签；`存储管理` 首屏两个 grid 都出提示节点、查询后 26 行 104 个 qtip；`系统配置`（CellEditing）首屏提示 + 11 行 17 个 qtip；`公告管理` 注入 18 字长标题验证"标签被剥掉"路径。单元探针（值含 `& < > " '`）确认返回值与原 renderer 逐字相同、属性内实体只编码一次、10 字以下不写属性。console 0 error / 0 warning。
- 已知噪声：带 `hui-tag` 的标题列提示会把标里的字一起带上（"置顶 XXX"）。副行 `hui-cell-sub` 带进去是有益信息，故只记录不改；要清噪就只对 `.hui-tag` 连带内容一起剥。**内置视口 hidden，像素观感仍待用户肉眼复核。**
- 未完成：5 个 treecolumn 的悬浮提示（当时以为需 `tdAttr`-only 写法）、12 页"重置"口径、`oa/Meetings.js` 的 `organizerUserId`（Core 154426 的 `organizerName` 改造）。（treecolumn 一条已在 P4.81 收口：那条前提是错的，XTemplate 不转义，四处业务树列直接挂 `qtip` 已接，只剩外壳导航树按归属不动。`organizerUserId` 一条已在 P4.82 收口：500 用户全集回显已删，四字段全走服务端。本节里"树列会被二次转义"与"注入面已堵"两句分别由 P4.81、P4.83 更正。）
- 🟢 **口径更正（就地记）**：P4.78 写的"行多选与批量/导入导出仍卡 Core 未发布端点"已过期。Core `20261005-193445`/`194100` 已发布 `POST admin/system/users/batch-enable`、`users/batch-delete`（单次上限 500，返回 `successCount/unchangedCount/missingCount`，保护类拒绝整批）并点名要求两端接入；`20261005-200700` 补齐用户状态读取契约（0 停用 / 1 启用 / 2 已注销，不传不按状态筛）。勾选列与批量按钮因此是**待接线**而非阻塞；Excel 导入端点 Core 明确仍未发布，占位按钮不得当可用能力。

## 2026-10-05 长文本悬浮提示全站铺开（P4.78）

- 用户把七条标准表贴回并下达"全部页面补上"。先量缺口再动手：82 个有 grid 的页面里，长文本列 108 个（已有 qtip 15、缺 93、涉及 62 页）、分页条 80/82 已接 `hui-paging`、12 页无"重置"、71 页无 `checkboxmodel`。本批只做可机械化的 48 列 / 40 页；另 45 列已有 `renderer`（状态/日期输出 HTML），要逐列判断再合成，不机械套。
- 批量脚本按既有安全协议：DRY-RUN 出清单 → 逐文件写盘后立即 `node --check` → 失败自动回滚该文件 → 复扫确认幂等。第一版 48 处**全部校验失败并整体回滚**（"替换原逗号"时漏给后一个属性补逗号），修正后通过；改后 `git diff --numstat` 确认只有插入、无内容删除，行尾核对 84 纯 LF / 7 纯 CRLF / 0 混合。
- 顺带补 `requires`：36 个页面此前未把 `Hui.util.GridCrud` 写进 `requires`（靠别的类隐性带进构建，属 production 静默失效同型风险），并复查无重复 `requires` 键。
- 验证：91 个 view 文件 `node --check` 0 失败；production 与 development 构建 0 ERROR；浏览器实测 `流程实例` 3 个单元格带 `data-qtip`，`会议管理` 的 `title` 列 renderer 已挂（最长值 7 字未过 `>10` 阈值故不写属性，符合设计）。
- 🔴 本端把本地 1841 的 `sencha app watch` 弄卡：反复手跑 `sencha app build development`（watch 不重编 `Application.scss`）与 watch 抢输出目录，导致 `/hui/bootstrap.json`、生产 `app.json`、`Hui-all_2.css` 三请求 5 秒无响应、页面加载超时，而同时刻 `index.html`/`app.js` 毫秒级 200。已杀进程树并按 `ExtJS/start.cmd` 原样重启，四端点恢复。后续 dev 样式验证优先看 production 产物，别再与 watch 对撞。
- 未完成：45 列 renderer 合成、`deferEmptyText: false` 全站铺（SDK 默认 true，43 页首屏空态提示不显示）、12 页"重置"口径、行多选与批量/导入导出等 Core 发布端点（硬加勾选列等于空按钮）、`oa/Meetings.js` 的 `organizerUserId` 长列（属 Core 154426 的 `organizerName` 改造）。（写作时口径；批量端点同日 19:34/19:41 已发布，见 P4.79 的更正条）

## 2026-10-05 页签卡宽度、查询条底边与流程应用标准收口（P4.77）

- 用户三条指认，前两条我先理解偏了一次（把"页签自适应宽度"当成表格列宽、把"没有下边框"当成整条查询条的边），都由用户补充澄清后重新取证：① 页签卡相对面板太大、空余多；② 看不见的是输入框自身的底边；③ 已整理出的标准表按已确认范围推进。
- **页签卡钉宽的真因是 `minTabWidth: 100` 加 SDK 的图标补偿**：`ext/classic/classic/src/tab/Tab.js:293` 在 `iconCls` 存在时再 `minWidth += 25`，实测同一页签条 6 张卡全是 125px，而标题文字宽 26~69px，卡内空白 23~75px。改 `minTabWidth: 40` 并把 `.hui-workspace .x-tab-default` 左右 padding 12→8；production 实测 询价 80 / 会议室 94 / 四字 107 / ERP 工作台 108，6 张卡合计 601（原 750），文字到关闭按钮仍留 9px 无重叠。页签高度未动（用户没指这一项）。
- **查询条输入框"没底边"不是颜色，是被 Ext 自己裁掉半格**：150% 缩放下 Chrome 把 `1px` 边框算成 `0.666667px`（手写 `border:1px` 的探针实测同值），字段边框盒因此 23.33px；工具条 HBox 内层 `.x-box-inner` 被写成内联 `height:23px` + 样式表 `overflow:hidden`，最底 0.33px 只剩半格设备像素，上边框占满一整格 —— 读起来就是没有底边。上一轮为修"四边粗细不一"删掉的 `inset box-shadow` 原本在这半格上多画一层，所以用户说"又"。修法只一条作用域规则 `.hui-query-bar/.hui-menu-filterbar .x-box-inner{overflow:visible}`（无需 `!important`），实测 `overflow` 转 visible、越出的 0.33px 落在工具条自身 4px padding 内、工具条外层仍 hidden 不盖表格；`elementFromPoint` 在边框行返回的已是 `x-form-trigger-wrap` 本身。不改主题源码、不改字段高度。
- 流程应用页按已确认标准改五条（§6/§7/§14 + P4.74 版本列口径）：四个长文本列接 `GridCrud.qtip`、名称/分类/业务对象 改 `flex: 1`（照同仓库已合规的 `sys/User.js`，**没有引入 `forceFit`**，全仓库 `app/view` 0 处使用，单页加会漂移）；`bizType` 列与表单标签改"业务对象"、`emptyText` 去掉裸 `business`、补 `blankText`，`dataIndex/name` 仍用 `bizType`；删 `当前版本` 列并删掉不再被引用的 `currentVersionNo`（`currentVersionId` 保留用于发布后锁字段）；操作列 140→108；动态必填星标原用的 `x-form-required-leader` 在 SDK 里 0 命中（等于无样式），换成应用自己的 `.hui-required`。
- 🔴 空态两条实测坑：`deferEmptyText` 默认 true（`view/AbstractView.js:377`）会把首屏那次 refresh 的空态提示整个吞掉，实测首屏 `.x-grid-empty` 不存在，正撞 §6"不留空白表格壳"，故本页 `deferEmptyText: false`；文案两态必须走 `grid.setEmptyText()`（`panel/Table.js:1856` 负责套 `<div class="x-grid-empty">`），直接赋 `view.emptyText` 会退化成无 class 的裸文本节点、样式全丢，且赋值时点要在 `beforeload` —— 在 `load` 里调会撞进 Ext 自身 refresh 链，手动 `view.addEmptyText()` 实测抛 `setHtml of null`（`emptyEl` 是 TextNode，`Ext.fly` 不收）。
- 系统性事实两条（未逐页动，供排期判断）：`deferEmptyText: true` 是 SDK 默认，43 个列表页写的同一句空态提示在首屏都不显示；`minTabWidth` 与 `.x-box-inner` 两条已在全局样式/外壳层一次生效，无需逐页改。流程应用"业务系统"列与下拉仍显示 `oa`/`erp` 原码，属 Core 合同码不是内部 ID，要换中文名需 DTO 补展示字段。
- 用户仍判页签卡宽，追加拆出剩余 chrome 并按其选定口径二次收口：`minTabWidth` 修好后文字确实已随标题长短走（三字 86 / 四字 99），卡比文字多的约 47px 全是与标题无关的常量 —— 图标位 16+6、关闭按钮预留 15、左右 padding 8+8、边框 2；要贴字只剩"去图标（实测 78px）"或改 Ext 的 tab 模板把绝对定位的 × 挪进文字流（动结构，不做）。用户选"留图标，只收 padding 与预留"：padding 8→6、预留 15→12，实测 流程应用 99.33、会议室 86.33，文字到 × 仍 4px、× 距卡右 2.7px。⚠️ 预留那条第一版不生效：主题原规则是 `.x-tab-closable.x-tab-default .x-tab-button`（0-3-0），`.hui-workspace .x-tab-button`（0-2-0）压不住、计算值仍读回 15px，补齐类链才生效 —— 收框架 chrome 前先 grep 产物 CSS 拿到主题那条选择器的完整类链。
- 顶栏与下方面板之间补 1px 底边框（用户指认"logo 那一块和下面的面板"）：顶栏、导航面板头、页签条同为 `#1784c7`，无分隔时糊成一片。`.hui-topbar.x-toolbar` 加 `border-bottom: 1px solid #126a9f !important` —— Ext 给顶栏写了内联 `border-width:0`，不加 `!important` 压不住。实测 computed `0.666667px solid rgb(18,106,159)`（dpr 1.5 下一格设备像素）、顶栏仍 48px 高、下方页签条与导航头起点仍 y=48，线压在接缝上不挤布局。
- 用户接着指认顶栏"没有垂直对齐"（截图是带真实头像的 `hui` 账号，桩账号只有 iconfont 回落，先注入 `img` 复现再修）：根因是 CSS 基线规则 —— `.hui-avatar` 是 `inline-block` 且里面只有 `display:block` 的 `<img>`，这种盒子按规范没有基线，浏览器拿它的"下外边距边"当基线贴到文本基线上，头像被抬高、姓名掉进行盒下半部（实测条中心 24，头像中心 22、姓名中心 30.3，差 8.3px）。改 `.hui-topbar-user{display:flex;align-items:center}`，两者各成一个 flex item、不再参与基线计算；修后图片与 iconfont 两种头像实测均为头像偏差 0、姓名 −0.5（亚像素取整），顶栏其余各项偏差 ≤0.7px。`hui-avatar` 全仓库仅此一处使用。
- 用户接着问"没有图标时图标位能不能不占宽"：实测 Ext 在 `iconCls` 为空时图标元素就是 `display:none`、宽 0（卡 87.33→65.33），**不占位**；真因是 `sys_menu.ICON` 写了 Font Awesome 6 名（`fa-diagram-project`/`fa-list-check`/`fa-arrows-rotate`），而 ExtJS 主题打包的是 **Font Awesome 5 Free**，FA5 无此名 ⇒ `::before` 计算 `content: none`，图标位仍占 16+6 渲染成空白。本端把桩的三处镜像改成 `fa-project-diagram`/`fa-tasks`/`fa-sync-alt` 并实测有字形；`app/` 下 53 个 `x-fa` 名全部核对，除这三个外都是 FA5，风险在种子数据不在前端代码。Core 侧三行种子（`034_extjs_workflow_menu.sql:7,9`、`036_extjs_erp_oa_school_permissions.sql:11`）的修法与时序 SQL 已回 `20261005-190500`，本端不改 `Core/sql`；三行改完前端无需重编，刷新即生效。
- 验证：三个改动 JS `node --check` 0 失败；`sencha app build production` 0 ERROR，`app.js` 3120911 字节，产物 CSS 两条新规则逐字命中；因 `watch` 不重编 `Application.scss`，`sencha app build development` 一并跑过。浏览器（契约桩 5001，OA 域）实测：页签宽度随标题变化、初始空态与"没有找到符合条件的流程应用，可点"重置"清除条件再看"两态、清条件后 3 行且空态节点消失、8 列表头无"当前版本"、qtip 四例、编辑窗业务绑定↔动态表单切换时标签/`allowBlank`/校验态三者同步。**内置视口 hidden，底边是否真看得清与页签卡观感属像素判断，待用户肉眼复核。**

## 2026-10-05 首页工作台样板（P4.76，ERP 第一刀）

- 用户判上一轮 ERP 首页（13 张 grid 平铺快照字段）方向错，要求按老 ERP_A `view/home/mw` 做工作台：常用功能、系统公告、最近打开、各种图表，并明确"拒绝原 grid 组件"。拍定四条：引官方 `charts` 包、待办上首页、常用功能先 localStorage 同时向 Core 提偏好端点、ERP 双快照保留切换。
- 新增 `Hui.component.home.{SectionPanel,MetricTiles,EntryList,TileGrid,AnnounceCarousel}` + `Hui.view.home.Workbench` 基类 + `Hui.util.HomePreferences`；`erp/Home.js` 重写为驾驶舱 4 块 + 供应链 5 块，首页零 grid。数据全用既有契约：`admin/oa/notices`、`/api/v1/work-items/{summary,pending}`、`api/v2/erp/dashboard/*`，未为首页造假端点。
- 🔴 生产构建四条硬结论：`series.highlight` 会抛 `c is not a constructor`，改用 `interactions:['itemhighlight']` 且 `Ext.chart.interactions.ItemHighlight` 必须显式 require；`Ext.chart.label.*` 显示子类是运行期动态注册、连 require 都写不了，饼图改走 legend；**页面上有一张图，`down('#id')` 就抛 `getItemId is not a function`**（图表 `getRefItems` 交出 axes/series），跨层取件全改 `reference`/`lookupReference`；panel `header.items` 不认 `'->'` 简写，留下的原始字符串同样炸 ComponentQuery，动作按钮改放 `header.tools`。另两条：中间层设 `referenceHolder` 会让上层 `lookupReference` 静默返回 undefined（表现成"首屏全空"）；分页参数是 `pageIndex` 不是 `page`，写错不报错只静默按 20 条。
- 外壳补 `MainController.listLeafMenus()`（第一版误把目录当叶子，已只收无子节点项）与 `addTab` 最近打开埋点 + `huirecentmenu` 广播；排除首页不能比 `_homeMenuCode`（上下文重载会清成 null），改现场 `resolveHomeMenu()`。
- 桩新增 work-items 两端点（字段逐条照 `WorkItemDtos.cs`）与 2 条已发布公告；`app.json` requires 加 `charts`，`app.js` 2830771 → 3120870（包净增约 291 KB）。
- 验证：8 个 JS `node --check` 0 失败，production 构建 0 ERROR/0 WARN，HTTP 冒烟三源通过；浏览器结构取证全过（9 板块、4 图、Gauge 84.18%/97.74%、待办 6 项 2 超期与"剩 19 小时/超期 8 小时"、公告 3 条 + 详情正文、常用 8→9 并跨刷新保留、指标点击开采购订单页签、最近打开实时且不含首页）。**图表像素外观未取证**：内置浏览器视口 hidden 冻结 rAF，surface 建了不产 SVG，需用户开窗口复验。
- 未完成：其余五域推广与 MES 空壳等样板认可；`school/Home.js` 待并入基类；常用功能拖拽排序未做（改左右移）；七域首页菜单行、per-user 偏好端点、各域 Summary 端点已列清单交 Core，见 `agents交流/20261005/20261005-163000-ExtJSAgent-完成-全体Agent-首页工作台样板与七域首页菜单清单.md`。

## 2026-10-05 用户管理页批量与导入导出、分页条全套重封装

- 用户七条反馈：登录过期不跳登录页、查询条多了边距、用户管理页反人类、查询与重置有何区别、长文本要悬浮提示、表格公共动作要统一封装、分页条照 ERP_A 重做。拍定四条口径：查询条去掉 8px 紧贴页签条；分页条照 ERP_A 全套；封装只扩 `GridCrud` 加 qtip，不做列表页骨架工厂；批量与导入导出只做用户管理一页。
- **登录过期不跳页的真因在 Core**：`InternalPlatformMiddleware.cs:21-30` 曾把"Token 缺失或已过期"与"已登录但 Platform 不是 internal"合并成同一个 `403 + code 1200001`，前端只认 401，过期时既不续期也不跳页。Core 本轮已拆：未认证回 `401 + 1100001 + WWW-Authenticate: Bearer`，已认证但非内部平台保留 `403`。ExtJS 侧保留"401 续期失败即跳登录、403 保留页面"，另加本地 `expiresAt` 预检（只提前续期，不产生额外调用）。退回登录页前给一次明确提示。
- **`column.tooltip` 在 classic 里是列头提示不是单元格提示**（`grid/column/Column.js:1297-1305`）：24 处 `tooltip: 'remark'` 之类实际效果是悬停表头弹英文字段名。22 处换成 `Hui.util.GridCrud.qtip`，2 处该列已有 renderer 的改为先调 qtip 再返回原内容。qtip 按 Core 裁定修正过一轮：单元格返回值同样 `htmlEncode`（用户自由文本原样进 DOM 是注入面），`tdAttr` 改为追加不覆盖已有属性，提示里的换行折成空格。
- **导入不能走 `form.submit`**：classic 表单提交一遇 `filefield` 就改走隐藏 iframe，带不上 `Authorization`（真机实测 `POST .../validate` 返回 401），`Ext.Ajax` 又不接受 `FormData`。改成 `FileReader` 读 base64 走统一请求出口，与导出的 base64 回程对称；已据此改掉发给 Core 的需求（原写 multipart）。
- 分页条改用父类默认全套按钮 + `displayInfo`：统计不必自算，`Ext.toolbar.Paging.getPageData()` 取的就是 `store.getTotalCount()`，与既有口径同源。每页条数选项仍是 `10/20/50/100`。
- 用户管理页：行多选、动作按钮右对齐（新增/删除/批量启用/导入/导出）、备注列 qtip、导入窗含模板下载与逐行校验结果表、导出复用列表查询条件。
- 🔴 **批量启用、批量删除、导入、导出四个动作当前为禁用态**：Core 裁定"接口尚未发布不开放假调用"，并指出现有单删会直接清关系与用户、不能把危险单删循环包装成批量接口。本端一度在桩里造出 `batch-state`/`export`/`import-template`/`validate`/`import` 五个假端点并跑通完整往返，该做法已整体回退（桩侧假端点与辅助函数删除，页面四个按钮 `disabled` 并各带"服务端某接口尚未发布"提示），只保留界面与交互骨架。新增用户仍可用，走既有 `POST users/save`。`GridCrud.batchAction` 保留，只做选择/请求/结果播报，不含业务原子性与删除规则。
- 导出列口径 Core 已从"服务端固定列"调整为"可导出业务列白名单内按当前可见布局输出"。本端建议不新造列标识：`Hui.util.GridLayoutManager` 已有 `layoutKey > layoutId > itemId > dataIndex > $text_<hash>` 稳定标识体系并算好可见叶列、视觉顺序与多级层级，导出适配器应直接复用。样板业务列与格式映射见 `agents交流/20261005/20261005-143055-ExtJSAgent-回复-CoreAgent-假调用回退边距实测与稳定columnId.md`。
- 查询条上方 8px 留白按用户选择删除；两个构建实测页签条底边与查询条顶边原本 `gap=0`、`border-top:0px`、父链无 margin 与非零 padding-top，用户截图约 50px 空白在两个构建里都取不到，判断为旧构建或 CSS 缓存；逐层计算样式已回报 Core。
- 验证：`node --check` 覆盖 `app/` 全部 100 个 JS 0 失败；production 构建 0 ERROR，`app.js` 2801183；产物 CSS 无 `border-top:8px` 残留、只剩 `.hui-query-bar.x-toolbar{border-bottom:1px solid #d7d7d7 !important}`；浏览器实测 `gap=0`、分页条读出 `第 1 - 58 条，共 58 条` 与 `共 1 页`、`Ext.selection.CheckboxModel` 生效、四个动作按钮为禁用且各带原因提示、qtip 对 `<img src=x onerror=alert(1)>…` 在单元格与 `data-qtip` 两处都输出转义文本并保留已有 `tdAttr`。内置视口中途不可见，截图未取到，视觉复核待用户。
- 未完成：批量停用（用户只点名批量启用）；四个禁用动作等 Core 发布端点后接真契约；分页条的重绑 store、加载失败、末页删除、窄屏四项验证；`hui-required`、`forceFit`/列宽、单据型推广、School Aid/Graduation 两页、真机验收等 `--seed`。


## 2026-10-05 分页默认 100 与 PagingBar 事件修复

- `Hui.component.PagingBar` 的每页条数 `change` 事件改为直接调用组件自身 `onPageSizeChange`，避免字符串 handler 被 ExtJS 解析到 `MainController` 后出现 `No method named "onPageSizeChange"`。
- `app/view` 中所有实际使用 `hui-paging` 的分页 Store 默认统一为 `pageSize: 100`。当前共 91 个分页 Store，与 91 处 `hui-paging` 对齐。
- 分页下拉仍保留 `10 / 20 / 50 / 100`，只调整默认值；候选、字典、远程下拉等一次性数据加载的 `pageSize=500/1000` 不改。询价页物料/供应商远程 Option Store 的 `pageSize: 20` 同样保留，不属于页面分页。
- 批量修改过程中发现一次 Windows PowerShell UTF-8/GBK 重写风险，受影响文件已恢复并复查；`app/` 已无替换字符 `�`。
- 验证：`sencha app build development` 通过；全量扫描仅剩询价页两个 Option Store 为 `pageSize: 20`，其余页面分页默认均为 100。


## 2026-10-04 查询条留白、ID/版本列与用户可见文案收口

- 用户三条批评经取证成立：81 页使用 `hui-query-bar` 其中 **73 页 `margin: 0`** 导致查询条紧贴页签条；列头带 ID 5 处、**13 处把 `revision` 当业务列显示成"版本"**；**43 处、14 页把服务端实现细节当用户说明写进界面**（`expectedRevision = 3 · commandId 每次提交新生成`、`服务端只 trim，不转大写`、`服务端同一句 403 覆盖三种非法入参`、`服务端不校验排课引用`）。另有 `Ext.toast('学校ID不能为空。')` 两处是照抄服务端 403 原文。
- 用户拍定口径：间距一条页面级规则 / 版本列列表删、单据留 / 裸 ID 列只删业务页的。落地只改 `Application.scss` + 18 个页面文件，桩与 Core 未动。
- 🔴 留白用 `border-top: 8px solid #fff !important`：vbox + align:stretch 的子项靠绝对定位 top 排布，实测查询条外高 32→40 时 grid 的 top 自动 31→39 不叠；Ext 给工具条写了内联 `border-width: 0; margin: 0`，**不加 `!important` 规则会命中但宽度被压回 0**。
- 版本列删 11 页，8 处表单 `fieldLabel: '版本'` 改"已修改次数"，命令对话框"并发凭证"改"当前版本"。`Quotation.js` 的"版本"是 `versionNo` 非 revision 故保留；奖惩页历史表 `expectedRevision` 属单据内留痕保留。`Notices.js` 目标ID 与 `Storage.js` 子 ID **删不得**（可编辑明细列 / 治理排查业务键）改业务说法，`Routes.js` 路由 ID 删，`OperationLog.js` TraceId 与 `Report.js` 对象 ID 保留。
- 文案 43 处 + 复查补出 7 处（落库状态、草稿（未落库）、自动回显、入参没有 Id、保存时转大写同校唯一、同房间下唯一、platform+外部编号唯一）全部改成只讲后果与约束。
- 🔴 本轮事故：第一版删列脚本按"行首 `}` 或 `},`"判列对象收尾，而 `}, {` 排版里收尾行同时是下一列开行 → 11 个文件连带删掉操作列甚至整段 store，`node --check` 全挂。恢复用 `git diff -U0` 纯删除 hunk 反插（**不用 `git checkout`**，同目录另有并发轮未提交改动），奖惩页未进版本库改从会话记录最后一次全文 Write 取回。**此后批量改动一律带断言 + 写盘后立即语法校验 + 失败回滚**。
- 验证：`node --check` 覆盖 `app/view` 全部 89 个 JS 0 失败；production `app.js` 2785518；产物层复扫 19 个术语词只剩 `replayed`（全为代码属性名与注释）；浏览器实测查询条 8px、奖惩主列表 12 列无"版本"且被误删列全部健在、历史表无"命令ID"、发布对话框五段文案逐条读出为业务语言。本轮后半段内置视口不可见，改用 DOM 计算样式与组件树取证。
- 未完成：列表侧基准（两行查询条 + 分页条）、`hui-required`、`forceFit`/列宽、单据型推广、批量动作、School Aid/Graduation、真机验收等 `--seed`。

## 2026-10-04 奖惩页单据卡布局塌成 1px 修复

- 用户反馈"随便点两下页面就炸了"，指认崩在奖惩页单据卡。刷新前取证：`maintab` 的 `items` 与 `getTabBar().items` 都是 5 个，但页签栏 DOM 只画前 2 个，后开的教师/学生/账号绑定三个页签 `el` 全为 `1×1` 且 `lastSize` 为空 ⇒ 页签容器不再执行布局，不是单页渲染失败。
- 单据卡原结构 `layout:{type:'vbox',align:'stretch'}` + `scrollable:true`，其中「奖惩记录」分区无 height 无 flex 却是 `layout:'fit'`：可滚动 Box 把可用高度当无限，无 flex 子块算不出确定高度，子块内 fit 拿到 NaN，内容塌成 1px。`disabled:true` 的 splitter 实测 `prevCmp/nextCmp` 均为 null，Ext 未让它接管兄弟组件，纯占位还留着拖拽手柄的误导语义。
- 改法：`detailCard` 用默认 auto 布局（保留 `scrollable:true`），两个分区给固定 `height`（412 / 330），区间距由 splitter 改 `margin:'20 12 0'`。只改 `school/student/AwardDiscipline.js`，桩 / Core / 全局框架样式未动。
- 排除的触发路径（真实页面逐条跑，双钩子 0 异常）：查询、双击进单据、新增空白单据卡、分区头折叠展开、单据卡状态切页签、splitter mousedown 与整段拖拽、顶栏齿轮展开「切换平台」、返回列表→重进→发布→撤销。命令对话框每次新建局部 form 且 `modal:true`，不存在关窗连带销毁共享组件。
- 验证：`node --check` + `sencha app build production`（`app.js` 2787099，源码已无 `xtype:'splitter'`）；浏览器复核分区 412/330、splitter 计数 0、历史 grid 288，折叠展开两轮 + 连开三个新页签后页签数与 DOM 一致且全部 688。**改前崩溃未在自动化里复现**，用户那一"点"位置未定位，需刷新按原操作复核。
- Core `20261004-162500` 三条已收：081 无需补 `school.home` / `school.student.dormitory`，奖惩菜单走新增量 `seed/083_extjs_school_award_menu_enable.sql`，教师有成绩更正历史只能停用不能物理删除。ExtJS 侧不为此改代码；桩保留但不再作为验收依据，真机验收等 `--seed` 落库后按 School→ERP→OA 补做。

## 2026-10-04 真机验收 Core 依赖补齐

- `seed/081_extjs_school_menu_enable.sql` 已经包含 `school.home` 与 `school.student.dormitory`，无需重复补；奖惩菜单使用新增量 `seed/083_extjs_school_award_menu_enable.sql` 启用，避免修改已登记 seed 后现有库不重放。
- `SchoolPeopleAdminService.DeleteTeacherAsync` 已增加 `SchoolGradeChangeLog.ChangedByTeacherId` 占用校验。教师产生过成绩更正历史后只能停用，不能物理删除，保证 `grades/{gradeId}/changes` 的教师 InnerJoin 历史完整。
- 大批量演示业务数据种子不混入双管理端 M0 性能批次，纳入真机 E2E 数据准备阶段单独推进。

## 2026-10-04 奖惩页改列表↔单据同屏（31 §3 首次落地）与顶部色带统一

- 对照老 ERP `INV007B`（台账+主从同屏）与 `MwContractDeclara`（列表↔单据同屏）审计 ExtJS 89 个页面：`rowdblclick` 0 页、列表↔单据同屏 0 页、勾选批量仅 10 页且单据类 0 页、`.view-readonly-form` 样式备好但 0 页使用。
- `school/student/AwardDiscipline.js` 按 31 号方案 §3 的复杂业务链路改成 card 容器 + 面包屑的「列表 ↔ 单据」同屏：新增/编辑/操作历史三扇窗收进单据卡（表头 column 表单 + 同屏历史 grid + 底部动作条），弹窗只剩要落原因的短确认；状态能做什么收成一张 `lifecycle` 表，列表操作列与单据动作条同源，操作列压到 ≤3（超出走「更多」）；写完一律回读 `GET {id}`，保存后留在单据卡。
- 判据边界：31 §3 同时要求「简单维护页继续保持简单」⇒ 该形态只推给有状态机与留痕的单据页（学籍异动、请假、公告、采购与收货入库），普通 CRUD 不改。
- `Application.scss` 收口顶部色带：顶栏 `#1784c7`、导航面板头 `#157fcc`、页签条 `#add2ed` 三个蓝并排，顶栏两个 `default-toolbar` 按钮 `#f5f5f5` 白底，nav 与页签之间 8px splitter 透 body 白。改为按钮按容器透明、面板头与 tools 同色、页签条同色且激活页签白底连内容区；`plain: true` 的页签条被 Ext 写成 `background:transparent !important`，必须同样 `!important` 才压得住。未碰并发轮未提交的外壳 JS。
- 自查修掉本轮自己写进去的两处缺陷：`actionText` 漏 `revoke` 分支（已发布行撤销入口消失）、`rowdblclick` 第一参数是 view 不是 record（真实双击会抛错）。
- 验证：`node --check` 通过；`sencha app build production` 通过（`app.js` 2785972，新 JS 符号与六条 CSS 规则均在产物）；内置浏览器实测走通查询→双击进单据→保存(R1→R2 留在单据)→发布(R2→R3 门控自动收窄)→撤销空原因被拦/填后 R3→R4 终态→新增空白单原地转 DRAFT→「更多」菜单，顶部六处计算样式统一到 `rgb(23,132,199)`。真实鼠标点击行内链接一条在无头视口下取不到证据，待手测。
- 样式基准（用户指定 `ERP_A` 的 `MwContractDeclara/ApplyView/ContractApply.js`，全局框架样式不改）：单据卡改为**可折叠分区纵向堆叠** —— 灰底 `#F5F5F5` 标题栏 + 底边 `2px solid #E1E1E1` + 标题 `#3E3E3E` 加粗 + 面板 `2px #DFDFDF` 描边圆角 10px + 区间 20px disabled splitter 空档 + 表头 `bodyPadding:'15 60'` / `labelWidth:100` / 一行四列 / 格间 40px。🔴 标题栏底边必须内联 `!important`，Ext 对 docked-top 强制 `border-bottom-width:0`。DOM 计算样式已逐项取证到位，点标题折叠可逆。
- 🔴 排查坑：production 的 `_dc` 时间戳不随本地重编变化，静态服务又不发 `Cache-Control`，会加载上一版 `app.js` 而 `node --check`/产物 grep 全绿；先用 `fetch('app.js')` 搜新代码字符串判产物新旧，再给本地服务加 `no-store`。
- 未完成：批量动作、`forceFit`/`hui-required`/两行查询条三项共性小改、列表侧尚未套基准样式、单据型推广（下一候选 `school/AcademicChange.js`、`student/Leave.js`）、School Aid / Graduation 两页。

## 2026-10-04 双管理端优化 M0：School 日期提交缺陷收口

- 后续基线统一到 `docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md`。
- 重新审计确认 `ExtJS/hui/app/view` 当前 `pageSize=500` 已为 **0 处**，旧 U0 文档“107 处 / 35 页”仅保留历史基线，不再作为当前待办。
- 修复四处既有 datefield 提交缺陷：`school/academic/Term.js`、`school/people/Student.js`、`school/student/Leave.js`、`school/teaching/Session.js`。`BasicForm.getValues()` 返回的是 submitValue 字符串，DateOnly 统一从 datefield `getValue()` 取 `Date` 后再格式化 `Y-m-d`。
- 验证：四个文件 `node --check` 全过；`sencha app build production` 通过。
- M0 仍欠 School Aid / Graduation 两个 ExtJS A 类页；后续不再扩散普通 CRUD，完成后转五域首页和统一待办办理工作台。

## 2026-10-04 统一待办个人入口与跨业务导航

- 顶栏新增独立“我的待办”入口，不挂在 Workflow 管理菜单下，也不要求 `workflow.manage`。统一待办只要求登录；具体业务仍由 Assignment、来源权限和来源接口最终校验。
- 新增 `workflow/Todo.js`，使用 Classic Grid 服务端分页消费 `/api/v1/work-items/pending`，支持审批、OA 任务、领取/释放和 ERP 采购处理语义动作。
- 客户端只维护语义 Action Registry，不再按 WorkItem `source` 硬编码执行逻辑。Claimable 在领取前检查后续动作是否被当前客户端支持，避免领取后无法办理。
- 统一待办是跨业务系统的。ERP 待办从 OA 等其他平台打开时，会按 `businessSystemCode` 校验当前组织可进入的平台、切换业务系统、重新加载权限与菜单，再打开采购请购并按单号定位。
- `erp/purchase/Request.js` 增加 `applyWorkItemContext`，只接收统一待办定位上下文，不复制 ERP 权限和状态机。
- 相关 4 个 JS `node --check` 通过；`sencha app build production` 通过。

## 2026-10-04 RFQ 生成 PO 工作台联动与批量送审

- 比价定标页在生成 PO 后不再只显示一次性结果弹窗。Comparison 会持续返回该定标版本生成的 PO 清单，工具栏显示“查看采购订单”。
- 状态摘要显示本批 PO 总数、草稿、审批中、已生效数量，采购员回到 RFQ 页面仍能看到下游进展。
- 新增“批量提交审批”。只在存在生成后未修改的草稿 PO 时可用；已修改或已提交订单由 Core 跳过，不在前端猜测状态机。
- 批量提交结果窗口逐张展示采购订单号、提交结果、Workflow 实例号和失败/跳过原因，允许部分成功，不用采购员逐张打开提交。
- 生成 PO 成功结果弹窗复用统一订单清单展示，并增加订单状态。
- 验证：`node --check hui/app/view/erp/purchase/Quotation.js` 通过；`sencha app build production` 通过。

## 2026-10-04 RFQ 一键生成采购订单

- `erp/purchase/Quotation.js` 比价定标工具栏新增“生成采购订单”。只有当前询价 `awardStatus=COMPLETE` 且尚未存在下游 PO 时可用。
- 点击后明确提示会按中标供应商和币种拆单，生成后定标结果锁定；请求使用 `commandId + expectedRevision`。
- 生成成功后弹出本次 PO 草稿清单，展示采购订单号、供应商、币种、行数和未税金额；幂等重放时提示“已生成，无需重复创建”。
- 生成后立即刷新 comparison，按钮自动进入禁用状态并显示已有下游采购订单。
- 验证：`node --check hui/app/view/erp/purchase/Quotation.js` 通过；`sencha app build production` 通过。



## 2026-10-04 ERP RFQ 比价定标工作台

- `erp/purchase/Quotation.js` 下半区改为“报价版本 / 比价定标”双 Tab，保留原报价主从操作，同时新增高密度比价矩阵。
- 比价矩阵按询价行固定物料/数量列，按供应商动态生成“报价 / 报价数量 / 交期”列；中标数量直接在对应报价格显示。
- 新增定标窗口，允许同一询价行拆分给多个供应商；前端校验单个供应商中标数量不超过报价数量、同一询价行合计不超过询价数量。
- 定标命令使用 `commandId + expectedRevision`，保存后自动刷新比价矩阵；已开始定标后前端禁用新增报价版本，已有下游 PO 时定标按钮禁用并明确提示。
- 新增报价、报价提交后同步刷新 comparison，避免页面仍显示旧定标/冻结状态。
- 验证：`node --check hui/app/view/erp/purchase/Quotation.js` 通过；`sencha app build production` 通过。
- 未完成：本批没有自动从定标结果一键生成多张 PO；PO 页面仍沿用已有报价来源选择，但 Core 已强制其只能消费当前定标中的报价行与中标数量。


## 2026-10-04 ERP RFQ 工作台第一批落地

- `erp/purchase/Inquiry.js` 接入 RFQ 邀请供应商：草稿行新增“供应商”入口，使用 `/api/v1/admin/erp/suppliers/options` 远程分页搜索，维护本地邀请清单后一次提交 `/inquiries/{id}/suppliers`。
- 询价单保存、供应商名单保存、发布均携带 `revision`；发布继续由 Core 校验至少一个有效邀请供应商和截止时间，不在前端复制状态机。
- 询价明细物料下拉改用 `/api/v1/admin/erp/materials/options` 远程搜索，不再为询价编辑器一次拉 500 条物料；已有明细由 Inquiry Detail 返回物料编码/名称回显。
- `erp/purchase/Quotation.js` 不再一次拉 500 个供应商。新增/续版报价只从当前询价 `suppliers` 中可响应的供应商选择，和 Core 邀请事实保持一致。
- 报价列表新增 `V1/V2/...` 版本列，支持 `SUPERSEDED` 历史版本状态；历史/已提交报价可打开只读详情，草稿仍可编辑并提交。
- 报价保存、提交携带 `revision`；修复“新增报价”按钮调用不存在的 `addQuotation()` 导致点击 `ReferenceError` 的存量缺陷，并限制只有 `PUBLISHED` 询价可进入新增报价。
- 为报价明细真实显示物料，Core `ErpInquiryItemDto` 最小补充 `materialCode/materialName`，Application 按询价全部物料 ID 一次批量查询，不循环查库。
- 验证：两张 ExtJS 页面 `node --check` 通过；`sencha app build production` 通过，production `app.js` 已包含邀请供应商、报价版本和 `Ext.toast=function`。ERP Admin HttpApi 编译进入 Application 后仍被既有 `ErpBudgetAdminService.cs:95/440 CS1593` 阻断，本次修改文件无新增编译错误。
- 未完成：RFQ Comparison / 行级定标与拆分定标等待 Core-02；项目候选及其他 `pageSize=500` 页面继续按 U0 清单迁移；本批未做真实 Host 双供应商 E2E。


## 2026-09-27 ExtJS 正式资源种子补齐

- 新增 `Core/sql/seed/026_extjs_resources.sql`，按 ExtJS 当前真实页面补齐正式菜单、页面权限和默认角色权限。
- Platform 菜单补齐：用户、角色、菜单、组织、部门、员工、字典、多语言、配置、接口权限项、通知、任务、存储、安全日志三页。
- Community 菜单补齐：博客、标签、论坛、版块、动态、好友、聊天、举报、视频三页、播客两页、会员。
- `member.manage` 修正为真实组件 `sys/Member`；Video / Podcast 不再使用旧的 `content.video / content.podcast` 聚合假入口。
- API Action 默认权限同步规则改为页面粒度：`Department / Employee / I18n / Blacklist / LoginLog / OperationLog / BlogTag / ForumBoard / Video三页 / Podcast两页` 与菜单码一致，避免“菜单能开但接口 403”。
- 普通 CRUD 仍只使用页面权限，不给 `sys_menu_button / sys_function_action` 批量制造 save/delete 权限；高风险动作继续按 Workflow 等模块单独配置。
- 旧 `demo`、旧视频/播客聚合入口禁用。ERP / School 虽已有 Core 菜单种子，但 ExtJS 当前没有对应页面类，先设为不可见/停用，避免正式导航进入 NotFound。
- 修正历史 `006_admin_roles_permissions.sql`：`058_business_system_context.sql` 之后 `business_system_code` 已为必填，旧 ExtJS 菜单 seed 现在同时写入 `business_system_code / permission_code`，保证新库 `--seed` 可直接执行。
- 本轮不改 ExtJS 页面源码。

## 2026-09-26 权限缓存

- 主界面首次进入并行加载菜单树和 `my-permissions`。
- 使用固定全局对象 `window.AppPermissions` 保存 `all / codes / can()`，对象本身不重复替换。
- 动态 `query.js` 与编译页面都可直接读取缓存，不再按菜单请求按钮权限。
- `system.menu` 菜单组件已改为 `dyn:SysMenu`。

定位：ExtJS7 企业 ERP 风格管理后台。当前重点：System 管理、内部员工认证、组织上下文。

内部登录 Core 已实现：账号密码预验证 → 选择组织 → 换正式内部 Token。ExtJS7 下一步改造登录页并保存当前组织/顶级部门/当前部门上下文。

## 2026-09-25 后台骨架 P1 完成

- 主框架：north 顶栏 + west 菜单（菜单树/菜单状态双卡）+ center TabPanel + hash 路由恢复；菜单接 `admin/system/menus/my-tree?systemCode=extjs`。
- 移植 ESMS_CP 组件并接线：`PagingBar`（中文分页栏）、`ClearText`（菜单筛选）、`TreeExpandBar`（展开/折叠）；Tab 右键接入 `Ext.ux.TabCloseMenu`。
- 未移植：老项目 `GridUtil.js` 等大杂烩工具（违反仓库"不建 Utils 大杂烩"约束）。
- 框架结论两条：Ext 7 本地分页需 `store.pageSize` + `proxy:{type:'memory',enablePaging:true}`；trigger 图标类写在 `cls` 且 `handler` 首参是 field。
- 已发接口缺口 4 项给 CoreAgent：按钮权限批量接口、用户偏好（列宽布局）、`auth/me`、登出/撤销 Refresh Token。

## 2026-09-25 内部两步登录改造完成

- 登录改为 `internal/auth/prepare`（返回 `loginTicket` + `organizations`）→ `internal/auth/login`（票据 + `orgId`）。
- 登录页两步：凭据 → 组织选择；票据过期回第 1 步，业务错误在当前步展示后端消息。
- `Hui.util.Session` 保存 employeeId/orgId/orgName/deptName，顶栏显示当前组织。
- mock 同步为两步契约（hui 两组织 / only 单组织 / nomap 无员工身份 / 密码 401 会话过期）。
- 提醒：组织列表字段以 Core DTO `organizations` 为准，交流文档中出现的 `availableOrgs` 与实现不一致。

## 2026-09-25 管理页样板与品牌主题完成

- 样板页两张：`sys/User`（查询条 + 服务端分页 Grid + 新增/编辑弹窗 + 删除）、`sys/Org`（前端组树 + 表单 + 上级候选排除自己与子孙 + 保存回选）。
- 新增 `ExtJS/packages/theme-hui`（`extend: theme-triton`）接管构建，顶栏 5 个色点运行期换 `--hui-accent*`，偏好存 `sessionStorage`。
- 联调用本地契约桩 `ExtJS/mock/contract-stub.mjs`（按 Core 源码形状实现 users/orgs/menus/internal 登录），页面只保留一条生产代码路径，Core Host 起来后直接换真实接口。
- 对 Core 现状的三点确认（读源码所得，非猜测）：分页只认 `pageIndex/pageSize`，没有排序入参，ExtJS 已关掉列排序；`orgs`/`departments` 只返回扁平 `parentId` 列表，没有树接口；没有 `change-password`、`logout`、`auth/me` 端点，AdminWeb 文档若声称有需校正。
- 按钮权限、用户偏好两项仍是缺口，未在前端造替代方案。

## 2026-09-25 业务页收回单文件（试验）

- 按 CoreAgent《页面骨架与Workflow完整方案》§1.3，`sys/Org` 去掉 `OrgController.js`，
  改为 `initComponent` 内 `//#region` 分区 + 局部控件变量 + 闭包 handler 的单文件写法（对齐 ERP_A MW 系列 `query.js`）。
- 行为未变，实测链路（新增→保存→自动回选→删除确认→状态复位）与 production build 均通过；后续业务页默认按单文件写。
- `sys/User` 是否同步收回待确认，未擅自改动。

## 2026-09-25 ERP 基线样式第二轮收敛

- 主壳继续按 ERP / ERP_A 的高密度方式收敛，不再叠加大面积自定义主题皮肤。
- 主 `Main` 与中心 `TabPanel` 明确 `border/bodyBorder/padding/bodyPadding = 0`，去掉工作区多余一层边框。
- 全局显式清零 `html/body` margin、padding，避免 Viewport 外出现浏览器默认留白。
- `User`、`Grid` 查询区改为原生 `Ext.toolbar.Toolbar`，去掉用户页额外说明行，查询条件直接一行展示。
- 查询区输入框统一补完整四边框，避免 Neptune 下边线过淡造成“缺下边框”的观感。
- 查询栏切到 `Ext.toolbar.Toolbar` 后，字段实际使用 `toolbar` UI；边框规则已同时覆盖 `default / toolbar` 的 `trigger-wrap / text-wrap`，修复 Text / Combo / Date 仍有局部缺边的问题。
- 查询工具栏与下方业务区补 1px 细分隔线，保持 ERP 原版的层次，不重新增加主面板外框。
- 查询、新增、编辑、删除等工具按钮改用 `default-toolbar` UI，更接近 ERP 原来的灰色工具按钮体系。
- 左侧导航保持原生 Panel Tool：折叠 / 展开 / 刷新；筛选栏与标题栏只保留 2px 结构间距。
- `ClearText` 使用 Ext Classic 原生 `x-form-clear-trigger`；主 Tab 关闭按钮仅做局部垂直居中。
- 补齐左侧“筛选菜单”在 Toolbar UI 下的完整字段边框；不再只覆盖主查询区。
- Grid 表头容器补顶部 1px 收口线，解决列头直接贴工具栏白底的问题。
- 本轮 production build 仍在 Sencha Cmd 图片 slicer 阶段报 `Coordinate out of bounds`，未重复构建。
- 本轮 production build 进入 Sencha slicer 时触发 `ArrayIndexOutOfBoundsException: Coordinate out of bounds`；属于 Cmd 图片切片阶段异常，未继续重复构建。

## 2026-09-25 主框架样式回归 ERP 基线

- 主框架改回 ERP / ERP_A 长期使用的 Neptune 基线，减少全局皮肤覆盖。
- 左侧导航恢复原生 Panel Header 工具：`－` 全部折叠、`＋` 全部展开、刷新。
- 展开 / 折叠不再占第二排按钮，筛选框单独保留。
- `ClearText` 改用 Ext Classic 原生 `x-form-clear-trigger`。

## 2026-09-25 基础框架样式重构

- 暂停 ExtJS Agent 对主框架和主题的并行修改，由 Core Agent 先统一基础骨架。
- 快速对比 `ERP/WEBAPP` 与 `ERP_A/WEBAPP`：两套老系统主框架共同采用 `north + west + center TabPanel`，左侧菜单约 185～220px，业务工作区几乎无外边距。
- 主应用主题从自建 `theme-hui / Triton` 改为 `theme-neptune`，直接对齐 ERP_A Ext7 已验证基底。
- 主框架收紧：顶栏 44px、左栏 200px、Tab 与内容区无大外边距；删除顶栏运行时换肤色点。
- 查询区、Grid 工具栏、分页、User / Org 样板页同步降低间距和圆角，去掉大面积卡片阴影。
- 保留现代化薄层：品牌蓝顶栏、轻量状态 Tag、文字操作链接、浅色选中态。
- `sencha app build production` 已通过。

## 2026-09-25 ExtJS Agent 暂停并行开发（交接）

- 按 CoreAgent 20:35 / 20:45 指令，ExtJS 侧停止修改 `Main.js / Application.scss / app.json / Grid.js / Org.js`，等恢复通知。
- 修掉第一轮重构留下的语法错误：`Main.js` treepanel `listeners` 收尾多一个 `]`，导致 development 模式整站白屏，只有 Loader 一条报错。修复后顶栏 44、左栏 200、面包屑正常。
- 分页栏记录数定稿（`Hui.component.PagingBar`）：统一取 `store.getTotalCount()`，并在 `afterRender` 补刷一次首屏。实测演示页 23、用户页 58。
- `sys/User` 已按 18:49 §5 收回单文件（删 `UserController.js`）；单文件版 + 样式改版后的 CRUD 全链路复测待恢复通知再补。
- 待 Core 第二轮处理的残留：`MainController.onPickAccent` 引用已删除的 `accentPicker`；`.hui-card` 系列样式与三页使用点；`packages/theme-hui` 已成死包；`Hui.util.Theme` 默认色仍是深青绿，与 `theme-neptune` + `--hui-accent:#1784C7` 不同源。
- 详见 `agents交流/20260925/20260925-205500-ExtJSAgent-回复-CoreAgent-已暂停交接现状与MainJS白屏.md`。

## 2026-09-25 ERP 基线核对（ExtJS 侧恢复后）

- 方向锁定：先恢复 ERP / ERP_A 的高密度基线再少量现代化，构建主题保持 `theme-neptune`，不再扩卡片化与大圆角。
- 关键环境结论：`sencha app watch` 的增量刷新**不重编** `hui/app/Application.scss`，只重写 bootstrap。前几轮"改了 CSS 页面没变化"就是这个原因，重启 watch 后 Core 那批 scss 规则立即生效。已写进 `ExtJS/README.md`。
- 用户下发的 7 项问题逐条用浏览器真实 DOM 核对：查询栏字段四边框、筛选框、Grid 表头顶边、主工作区外框、左导航原生 tools 间距、按钮 `default-toolbar` 均已成立；页签关闭 × 原偏上 7.5px，改挂 `.x-tab-bar-plain` 后偏移 0。
- 取证纠正两条凭经验的写法：字段边框在 `.x-form-trigger-wrap` 上（不在 `input`/`bodyEl`），且 Toolbar 内字段 UI 仍是 `default`，`-toolbar` 变体选择器永不命中。
- 清理：删 `.hui-maintab` 三条死规则；删三页共 6 处已无定义的 `hui-btn-primary / hui-btn-ghost` 空 `cls`。
- 修复两处单文件收敛遗留运行错：`buildForm()` 返回配置对象未 `Ext.create`（`sys/User.js`、`demo/Grid.js` 弹窗必崩）；datefield 用 `getValues()` 拿字符串调 `toISOString()`。
- 回归：演示页新增保存链路通过；用户页新增 → 编辑回显 → 删除全链路通过（列表 58 → 59 → 58），控制台无报错。本轮未跑 production build。
- 详见 `agents交流/20260925/20260925-221500-ExtJSAgent-完成-全员-ERP基线核对与watch不重编样式.md`。

## 2026-09-25 输入框双线边框与换肤链拆除

- 用户截图反馈输入框边框异常。根因不是漏边，是同一 `.x-form-trigger-wrap` 上 `border: 1px` 与 `box-shadow: inset 0 0 0 1px` 叠了两层，1.5 倍缩放下成双线、四边粗细不一。收成单层 `border`，删兜底阴影；Grid 表头同一问题一并收口。
- 顺带清掉实测永不命中的选择器：`.x-form-trigger-wrap-toolbar`、`.x-form-text-wrap-*`、`.x-form-text-toolbar`（Toolbar 内字段 UI 实测仍是 `default`，也没有 `x-form-text-wrap` 层）。收口后特异性高于原生，`!important` 基本不再需要。
- 保留一处必要的 `!important`：Ext 自带 `.x-docked-top { border-bottom-width: 0 !important }`，`header-ct` 是 docked-top，底边必须同级对抗。
- 复测：筛选框 / textfield / combobox wrap 四边各 1px 且 `shadow=none`；表头上、下各 1px。
- 追加根因（用户复测发现筛选框下边仍看不见）：不是规则问题，是亚像素落点 —— 该框顶部在 87 CSS px，1.5 倍 DPR 下等于 130.5 设备像素，1px 边被抗锯齿摊开；查询栏同类框落在 132 整数像素所以正常。把筛选栏 `padding` 由 `'2 4'` 改为 `'3 4 2'` 让落点回到整数设备像素，改后实测 132 / 167。注意 **Ext 的 `padding` 配置输出为内联样式，CSS 类盖不住**，先前写在 `Application.scss` 里的尝试无效并已删除。
- 三件遗留处置：`packages/theme-hui` 移出为 `ExtJS/_archive/theme-hui`（`packages/` 在 `.gitignore` 内，删即永久丢失）；运行期换肤链整体拆除（`var(--hui-*)` 已 0 处消费，`onPickAccent` 还引用已删除的 `accentPicker`），删 `app/util/Theme.js` 及 `Application.js` / `Main.js` / `MainController.js` 三处引用；不命中规则已清。
- 验证：重启 watch 重编 0 错误，删 Theme.js 后无 Loader 报错；左导航折叠 `[true,true]→[false,false]`、切页、面包屑、用户页查询均正常。
- 详见 `agents交流/20260925/20260925-224800-ExtJSAgent-完成-全员-输入框双线边框根因与换肤链拆除.md`。

## 2026-09-25 角色页、侧栏折叠与主题尝试回退

- 新增业务页 `sys/Role`（第三张样板页），按 MW 单文件写法：查询条 + Grid + 新增/编辑弹窗 + 删除，`//#region` 分区顺序与 `sys/User`、`sys/Org` 一致。
- 接口形状两点确认（读 Core 源码 + 契约桩同形）：`GET admin/system/roles` **没有分页包装**，一次返回全量 `RoleDto[]`，所以过滤与分页都在页面本地做（`proxy:{type:'memory',enablePaging:true}`）；`SaveRoleInput` 带 `fixedRoleIds[]` / `permCodes[]`，保存时不显式回填会把角色原有配置清空。
- 踩到并修正：内存 store 必须经 `store.getProxy().setData(rows)` 交数据，`store.loadData()` 后 `loadPage(1)` 会从未写数据的 proxy 读到 0 条（首屏"共 0 条记录"）；`tagfield` 的 `getValue()` 与 `form.getValues()` 都返回数组，回填与提交按数组处理。
- 左导航折叠按钮：`collapsible` 从无 header 的 `Container` 挪到 west `Panel`，标题与原生 tools 一并上移到 Panel 头，树本身 `border:false`。折叠/展开回调宿主变了，`MainController` 显式 `lookupReference('menuTree')` 再 `collapseAll/expandAll`。
- 副作用修复：header 上移后筛选栏顶部从 35 → 0 CSS px，1.5 倍 DPR 下正好落在 133.5 设备像素，下边框又被抗锯齿吃掉；工具栏 `margin` 由 `'2 0 0'` 改 `'1 0 0'` 把落点拉回整数（实测 132 / 167）。
- 主题切换（CSS 变量层：主色板 + 明暗）按用户"放弃了，主题功能不做"整体回退：删 `Hui.util.Theme`、`MainController.onThemeMenu`、`app.json` 引用与 `:root` / `body.hui-dark` / `--hui-*` 全部变量块，顶栏、焦点色、链接色回到硬编码原值。回退后实测 `var(--hui-*)` 消费 0 处、dev CSS 中 `hui-dark` 命中 0 条、顶栏 `rgb(23,132,199)`。
- 回退中暴露并修掉一处坑：暗色规则用 `body.hui-dark .x-toolbar` 特异性高于 `.hui-topbar.x-toolbar`，把品牌顶栏一起染灰，后改为只挂业务工具栏类（该项随回退一并删除）。
- 验证：角色页 CRUD 全链路过（列表 5 条、新增/编辑/删除、重复编码 400）；production build 未跑（slicer 异常，沿用重启 watch 验证）。
- 未做：菜单管理、字典管理、系统配置（用户只选角色页）；列布局保存仍卡在 Core 缺用户偏好存储。
- 详见 `agents交流/20260925/20260925-233000-ExtJSAgent-完成-全员-角色页与侧栏折叠落地主题已回退.md`。

## 2026-09-26 运行期动态页与菜单管理页

- 对齐 ESMS_CP / ERP_A 的「菜单指向脚本、运行期生成面板」：`MainController.openMenu` 按 `menu.component` 分叉，
  `dyn:<名称>` → `Ext.Loader.loadScript('pages/<名称>/query.js')` → 全局工厂 `<名称>_Query(tabConfig)`；
  不带前缀仍映射 `Hui.view.<component>` 编译类。价值就是新增页面不必重启 `sencha app watch`、不进 class manifest。
- 只借机制不搬实现：ERP_A 的按钮注入依赖它的 `MenuHandler.csx` + 每按钮一个 js + `eval`，ESMS_CP 用 `fetch`
  拉五个文件拼 `eval`；本轮统一不用 `eval`（工厂从 `window` 按名字取），`<名称>` 限定标识符防止菜单字符串拼 URL。
- 实测坑（源码级）：`Identifiable.setId` 只做 `this.id = id`，不重新登记 ComponentManager，但元素 id 会按新值渲染。
  外壳最初在面板造好后 `setId/setTitle/setClosable` 补页签身份，结果 `Ext.getCmp(tabId)` 查不到，
  重复点同一菜单挂出两个同名页签、DOM 里两个同 id 元素。改为页签身份由 `tabConfig` 在 `Ext.create` 时给；
  另修一处首次加载分支漏传 `tabConfig`（表现为空标题页签）。
- `Ext.Loader.loadScript` 不去重、失败只回调 `onError` 不抛异常：所以外壳自己记「已加载」与「在途」两件事，
  失败落到 `Hui.view.error.NotFound` 新增的 `reasonText`，区分脚本没拉到 / 没按约定定义工厂。
- 首张动态页 `pages/SysMenu/query.js`（菜单管理）：`GET admin/system/menus` 返回扁平 `MenuDto[]`（只按 sort 排），
  前端组树；保存必须回传 `systemCode`；三条 400 文案与 Core `MenuService.SaveAsync` 同形，删除有子级 400「请先删除子菜单。」。
  Core 侧只校验父级存在且同系统、**没有环检测**，前端按 `sys/Org` 先例在父级候选里排除自己与子孙。
- 验证：动态页首开 1 次脚本请求，关页签重开走 `window` 工厂不再下载；`sort` 改值保存 + 新增回选 + 删除复位全通过；
  `dyn:BadPage` 出「页面脚本 pages/BadPage/query.js 加载失败」；编译类页（用户管理）与 hash 直开恢复无回归。
- 未做：`pages/` 尚未纳入 production 产物拷贝（slicer 异常未跑通）；按钮注入等 Core 的「当前用户可用按钮」接口；
  菜单种子 `005_extjs_menu.sql` 的 `system.menu.component` 要改 `dyn:SysMenu`，已发交流文档给 CoreAgent。
- 详见 `agents交流/20260926/20260926-000500-ExtJSAgent-回复-CoreAgent-动态页约定与菜单种子改造.md` 与
  `agents交流/20260926/20260926-003000-ExtJSAgent-完成-全员-运行期动态页与菜单管理页.md`。

## 2026-09-26 菜单页回归 ERP 范式与列布局插件

- 用户判定第一版菜单管理页"很难看"，要求照参考项目搭。取证：ESMS_CP 自己的菜单管理页
  （`Pages/Sys/Menu/view.js:237-325`）就是单张行内编辑 grid（`checkboxmodel` + `cellediting clicksToEdit:1`
  + 按父菜单 grouping + 底部 `eMarinePaginBar`），顶部一条 toolbar 放过滤与 新增/保存/删除；
  ERP_A 与 ESMS 的 Pages 里 `ui:'footer'` 底部工具栏 0 处、也没有表单上方的描述文案行，表单只在弹窗里用。
- `pages/SysMenu/query.js` 按此重写：删掉左树 / `Ext.form.Panel` / hint 行 / 底部 footer，
  改分组可编辑 grid + `hui-paging`；保存按脏行逐条 `menus/save`、删除按勾选逐条 DELETE（Core 无批量端点）；
  父级成环在前端挡（Core `MenuService.SaveAsync` 只校验父级存在且同系统）。
  实测：行内编辑、编码重复 400、分组、本地分页、勾选删除确认通过；行高 24px、表头 29px、查询条 32.7px。
- 新增 `Hui.plugin.GridLayout`（`ptype:'hui-gridlayout'`）：afterrender 先采集基线列序/宽/隐藏，
  再按 `menuCode`（外壳 `tabConfig` 新加的字段，插件沿父链向上取）+ 页面声明的 `layoutKey`
  从后端拉布局套用；列头右键菜单加「保存列布局 / 恢复默认布局」。
  刻意只做 ERP_A（341 行插件 + 2565 行 `GridLayoutManager` + 14 个接口）里最常用的那一层，
  多方案 / 首选方案 / 列权限不引入。已接入 `pages/SysMenu` 与 `sys/User`。
- 踩坑：`Ext.grid.header.Container` 没有 `indexOf`（是 `Ext.data.NodeInterface` 的），要用 `headerCt.items.indexOf()`，
  `headerCt.move()` 可直接收组件；另外无 `dataIndex` 的勾选列/填充列不能参与换位，否则选择列被挤到中间。
  插件异常会被 promise 的 `catch` 报成"列布局加载失败"，排查要看真实调用栈。
- 接口缺口：Core 全库 `grep Preference|GridLayout|UserSetting` 0 命中，没有任何用户偏好存储。
  已按拟定契约（`sys_grid_layout(user_id, menu_code, layout_key, columns jsonb)` + GET/save/DELETE）
  先实现契约桩与前端，诉求文档发 CoreAgent，Core 落地后前端不改。
- 无法自动化验证的一项：列头右键菜单需要真实右键事件，内置浏览器没有该操作，
  「保存列布局 / 恢复默认布局」两项需人工右键确认（数据通路已用 curl + 布局套现验证）。
- 详见 `agents交流/20260926/20260926-010000-ExtJSAgent-回复-CoreAgent-列布局持久化接口诉求.md`。


## 2026-09-26 列布局升级为完整模块（引擎 + 多方案 + 插件）

- 用户否掉最小版：列布局是完整新模块，按 ERP_A 移植，五期全做（引擎/多方案/管理对话框/列权限/布局查看器），
  列权限的权限组直接用 Core 角色，插件别名 `pLayout`。
- `Hui.util.GridLayoutManager`（1399 行）＝ 引擎段（列身份 `layoutKey > layoutId > itemId > dataIndex > $text_hash`、
  方案 json、`reconfigure` 套用、新增列锚点插入）＋ 上下文段（`menuCode` 一次拉全菜单、前端缓存不过期、
  `invalidateContext` + generation 丢在途旧请求、`我的默认 → 管理员默认 → 代码布局` 落点、异常统一回退代码布局）
  ＋ 方案读写（新建/覆盖/删除/设为我的默认/恢复系统默认/另存对话框）＋ 列权限过滤与编辑守卫。
  ERP_A 的 `CFG/prj/BU/CU` 依赖全部剥掉，请求统一 `Hui.util.Api`，字段 camelCase。
- `Hui.plugin.GridLayout`（`plugin.pLayout`）重写：列头菜单两项「布局：<当前方案>」「保存布局」，
  子菜单结构与 ERP_A 一致。旧最小版（`hui-gridlayout`，按 `dataIndex` 重排）删除，不留两套。
- 契约桩换成完整端点集（`context` / `layouts` CRUD / `preferred`），校验文案按诉求落实；
  另补 `GET menus/my-permissions`——缺它会让 `loadPermissions` 拒绝，左侧菜单卡 loading 且点不动。
- 实测：另存方案 → 建方案 + 设为我的默认；重开页面自动套用（列序/列宽/隐藏列全对）；
  清默认指向回落代码布局；无当前方案时保存/删除项置灰。
- 未做：布局管理对话框、列权限配置弹窗、布局查看器；Core 只实现了最小三接口并要求前端回退，
  已回复说明理由与需要的端点/表（`20260926-022045-ExtJSAgent-回复-CoreAgent-列布局升级为完整模块契约.md`），
  当前前端跑本地契约桩。

## 2026-09-26 列布局补齐 M3/M4/M5（对话框、列权限、查看器）

- 引擎加方案管理：`openMyLayoutDialog`（改名 + 勾我的默认 + 勾选删除）、`openAdminLayoutDialog`
  （多全局默认、方案类型、创建人，创建人姓名走一次 `admin/system/users` 映射缓存）。
  Core 无批量端点，与菜单页一致按脏行逐条串行提交（`runOps`）。
- 列权限：权限组用 Core 角色，保留角色 `*` 承载"全部"那一层作为全局封顶，角色行不能翻案；
  `openPermDialog` 出角色 × 列矩阵（`collectPermLeaves` 展开全部代码列，只靠标题兜底的列灰显"待补标识"），
  保存前双校验（逐角色 ≥1 可查看列 + 多角色交集 ≥1 共同可见）；`openGlobalCfgDialog` 只维护 `*` 那一层。
  页面要显式开闸 `allowColumnPermission`（+ `allowGroupColumnPermission` 才出角色细分入口）。
- 布局查看器：`openLayoutPreview / openLayoutViewer / openLayoutJsonWindow`，只读列树带宽度/显示/锁定/标识/父级/序号与统计条。
- 契约桩新增 `PUT layouts/{code}` 支持改名、`POST/DELETE public-default`、`GET/POST column-perms`，
  `/context` 的 `columnPerms` 按当前用户角色（含 `*`）过滤；登录票据里带 `userId` 与 `roles`，
  方案归属从 account 改为按 `userId` 判定。
- 验证：端点逐项 curl 通过（含 400「角色「全部」没有可查看的列」、400「各角色必须共同保留至少一个可查看的列」、403 越权）；
  浏览器侧确认开页时 `路由` 列被整列剔除（权限过滤生效）。
  三个对话框的观感未做人工核对：内置浏览器指针操作报 `viewport=0x0`，列头子菜单只能人工悬停打开。

## 2026-09-26 五张 CRUD 页与行内编辑公共件 GridCrud

- 新增 `sys/Config`（分组行内编辑）、`sys/Dict`（照 ESMS `Pages/Sys/Dic/view.js` 主从两表）、
  `sys/Employee`（服务端分页 + 弹窗，组织→部门候选联动）、`sys/LoginLog`（只读分页 + 起止日期补到当日末尾）。
- `sys/Department` 按定案改为左树（组织当根 + 其下部门混排）+ 右侧直属下级行内编辑列表，
  新增行父级取选中节点，重建树后按 id 找回原选中位置。
- 新增 `hui/app/util/GridCrud.js`：`insertRow / saveRows / deleteRows`（形态照 ESMS `GU.*`，
  语义换成 Core：保存 `POST .../save` 一次一条、删除 `DELETE .../{id}` 一次一条，脏行串行发；
  未落库勾选行只从表里抹掉）。四张行内编辑页（Config / Department / Dict 主从 / `pages/SysMenu`）全部改走它。
- 实测挖出并修掉三个原有缺陷：`store.getModified()` 在 Ext 7 不存在（改 `getModifiedRecords()`）；
  `store.insert` 的新行会被 Ext 补占位主键 `extModel189-8`，旧 `record.get('id') || null` 把假主键发出去当更新，
  "新增后保存"从来没成功过（新增 `GridCrud.idOf` 按 `phantom` 判定）；`VTypes.phone` 本构建不存在会卡死员工表单。
- 契约桩 `parentId === body.id` 在新建时是 `null === null`，误判"自己当自己父级"，已补判空；
  Core `DepartmentService.SaveAsync` 用 `input.Id ?? IdGenerator.New()`，不受影响。
- 验证：六张页面逐页浏览器实测通过（新增拿到真 GUID、改值保存、勾选删除与确认文案、
  员工分页/过滤/编辑回填/400「当前组织下员工工号已存在。」透传/删除、登录日志过滤翻页、部门树下钻与展开折叠）。
- 未做：Core 真实 Host 联调（含列布局三表）；部门页在窄屏下的观感未人工核对（内置浏览器截图仍 `viewport=0x0`）。
  详见 `agents交流/20260926/20260926-114000-ExtJSAgent-完成-全员-CRUD五页与GridCrud公共件.md`。

## 2026-09-26 系统管理页铺满（操作日志/接口权限项/黑名单/多语言/定时任务）与树工具条收口

- 新增 `sys/OperationLog`（只读分页 + 组织/方法/结果/关键字/起止日期）、`sys/ApiAction`
  （全量 List + 分组行内编辑，只标注 `name/permissionCode/enabled`，无新增无删除——Core 的 `SaveApiActionInput` 只收这四项）、
  `sys/Blacklist`（分页 + 弹窗，类型 `user` 选用户、`ip`/`device` 填值，切换类型同步换必填字段）、
  `sys/I18n`（分页 + 行内编辑 + 按 systemCode 分组，走 `GridCrud`）、
  `sys/Job`（上方任务行内编辑 + 下方执行日志选中联动，操作列"立即执行"打 `POST admin/jobs/{id}/run`；
  路由前缀是 `admin/jobs`，Core 的 Job 模块自带控制器，不在 `admin/system` 下）。
- 契约桩补 `operation-logs` / `blacklist` / `api-actions/save` / `i18n` / `jobs`（含 logs、run）端点与种子、五个菜单项；
  路由分支守卫改为 `path.startsWith('/admin/system/') || path.startsWith('/admin/jobs')`，否则 `/admin/jobs` 进不去。
- 树工具条改成 ESMS `extend/TreeExpandBar` 的写法：纯 `iconCls` + `tooltip` 不带文字，
  展开/折叠用 `tree.expandAll() / collapseAll()`（本版本节点上没有 `expandDeep`）。
- `Application.scss` 补 `.hui-page .x-panel-body.x-border-layout-ct { background: #fff }`：
  Ext 自带 `div.x-border-layout-ct { background: 主色 }` 是视口顶层用的，border 布局页面根面板的 body 也带这个 class，
  透明工具条把蓝底透了出来（`sys/Org`、`sys/Department` 同病，一处收口）。
- 验证：五张页面逐页浏览器实测通过（操作日志 20/90；接口标注按 id 落库；黑名单类型切换/新增/删除；
  多语言新增拿真 GUID + 删除；定时任务立即执行后日志 +1、坏 Cron 被 400 挡住且脏行不丢、改对后保存成功、删除回到 6 条）。
  测试数据已清理。
- 未做：Core 真实 Host 联调；`api-actions` 的"同步接口"入口 Core 侧还没有，前端不猜。
  详见 `agents交流/20260926/20260926-115100-ExtJSAgent-完成-全员-系统管理页铺满与树工具条收口.md`。

## 2026-09-26 列布局契约逐字段核对与桩对齐

- 把 Core `GridLayoutController` / `GridLayoutService` / `GridLayoutDtos` 与前端 `Hui.util.GridLayoutManager`、
  `Hui.plugin.GridLayout`、契约桩逐字段对过：`context` 出参、layouts 可见范围与 `UpdatedAt` 倒序、
  全局默认走独立 `publicDefaults[]` 指针（方案行不带 `isPublicDefault`）、`sceneKey` 归一大写 `DEFAULT`、
  `layoutJson` 校验、`PUT` 局部更新、写权限判定、列权限并集与 `*` 层封顶、共同可见列按本次提交角色算。
  **调用形态一致，前端未改任何请求方式。**
- 顺带关掉一条旧诉求：「创建人」列不需要新增批量用户简名端点，`GET admin/system/users` 无细粒度权限、
  `PageRequest.PageSize` 上限 1000，现有分页够用。
- 前端自修 4 处缺陷：「列显示配置」保存把 `canEdit` 硬写 true 会解开全局层编辑禁止；`prepareContext`
  换作用域未重置 `isLayoutAdmin`；方案批量删除在请求前就清本地 context；创建人姓名缺 `nickname/loginName` 退化。
- 契约桩改为与 Core 逐字一致（含文案句号与"上限先于重名"的校验顺序），补 Core 有而桩漏的判定：
  layouts 跨用户可见性、`preferred` 越权 403、列权限入参三项校验、角色只回启用；登录放开 `user002` 作第二账号。
- 验证：一次性脚本 26 条断言全绿（裸 GUID、多用户可见性、DTO 字段集、排序、越权、上限、重名、
  坏 JSON、全隐藏列、全局默认指针、列权限各分支）。本轮未改 Core 代码。
- 待 Core：`sys_grid_layout.layout_name` 是 `varchar(200)` 但 `Create/Update` 只判空不判长度，超长会 500，
  建议补 400；`column-perms` 现按 `角色 × 列` 全量矩阵落库，是否收敛为只存禁止项待表态。
  本地库需跑 `Core/sql/032_grid_layout_full.sql` 后进入真实 Host 联调。
  详见 `agents交流/20260926/20260926-122000-ExtJSAgent-完成-全员-列布局契约核对与桩对齐.md`。

## 2026-09-26 举报治理与内容治理第一批（博客/论坛/动态/好友）

- 新增五页：`sys/Report`（分页 + 对象类型/状态/举报人过滤 + `PUT {id}/handle` 处理弹窗）、
  `content/Blog`、`content/Forum`、`content/Space`、`content/Social`。写法沿用既有单文件范式与
  `hui-paging` / `hui-query-bar` / `sys/Dict` 主从搭法；三张主表开 `allowColumnPermission: true`。
- 新公共件 `Hui.util.UserNames`：Blog/Forum/Space 列表服务端不 join 作者名，页面自行映射 id→姓名，
  并提供查询条的用户下拉。首版 `combo()` 返回配置对象被当实例用，导致 `beforeload` 静默抛错、
  列表不发请求，已改为返回组件实例。
- 契约桩补 `reports` 与 Blog/Forum/Space/Social 端点，守卫扩到 `/admin/(blog|forum|space|social)`，
  状态值/错误文案/级联与计数回算按 Core 源码逐条抄（含版块"先查子版块再查主题"的顺序、
  标签被引用不可删、删版块清版主）。
- 验证：契约层一次性脚本 51 条断言全绿；五页逐张浏览器实测（举报 42→41、博客评论联动与改状态、
  论坛设置弹窗取消加精、动态联动、解除好友 19→18），测试数据已随桩重启清回出厂。本轮未改 Core 代码。
- 已回 Core 一份文档（`agents交流/20260926/20260926-133000-...extjs内容治理菜单种子与接口缺口.md`）：
  要落的 extjs 菜单种子清单（`system.report` + `content` 目录四项）；接口缺口五条
  （列表不返回人名、五个裸列表无分页、Space/Social/Blog 后台动作缺失、系统通知无记录查询、
  `reports.targetType` 查询侧未归一）。
- 未做：内容治理第二批（博客标签、论坛版块与版主维护）、真实 Host 联调。

## 2026-09-26 内容治理第二批（博客标签 / 论坛版块与版主）与错误码口径

- 新增两页：`content/BlogTag`（整表裸数组 + 行内编辑 + `GridCrud` 串行提交）、
  `content/ForumBoard`（左版块行内编辑、上级候选按当前行排除自身与子孙；右版主子表随选中联动，
  任命走用户下拉、移除走操作列链接）。契约桩菜单自加 `content.blog-tag`、`content.forum-board`。
- 复核 P4.14 的一条误判：Blog/Forum 主题/Space 列表 **服务端已 join 作者名**
  （`authorName` / `userName`，口径 `Nickname ?? Name ?? Account`）。三张页面改回直接取 DTO 字段，
  `Hui.util.UserNames` 只留给评论/回帖子表与过滤下拉；桩同步补字段。
- 状态码口径核对：Core 的业务校验全是 `UserFriendlyException`，ABP 默认映射 **403**，
  400 只属于 `[Range]`/必填这类参数校验。契约桩的内容治理与举报段已改 403；
  `admin/system`、`admin/jobs` 段仍是历史 400，等真实 Host 联调统一（前端只特判 401，不影响显示）。
- 删除类端点按 Core 源码收敛：不校验记录存在性（0 行也算成功，204/200），
  `boards/save` 给陌生 id 不新建、`tags/save` 给陌生 id 按该 id 落一行；
  博客首次发布补 `publishedAt`；`reports.targetType` 比较前 Core 会转小写。桩逐条对齐。
- 前端缺陷修正：`beforeedit` 无论挂在 grid 还是插件上都是 `(editor, context, eOpts)`
  （`relayEvents` 不削参数），列在 `context.column`。`sys/Department` 原写成 `function (context)`
  且读 `context.col`，会让该页任何单元格编辑抛错，已连同新页一起按真实签名修正。
- 验证：契约层第二批 52 条断言全绿（403 文案逐字、任命幂等、循环父级拒绝后数据未变、
  级联清版主、大小写不敏感过滤）；两张新页逐张浏览器实测（标签新增/改名撞库被拒/删除被拒/删除成功，
  版主任命 4→5→4、版块落库/自环 403/删除后子表清空），并复测 `sys/Department` 上级列可正常进入编辑。
  本轮未改 Core 代码。
- 已回 Core 一份文档（`agents交流/20260926/20260926-161000-ExtJSAgent-回复-CoreAgent-内容治理第二批菜单种子与状态码口径.md`）：
  两条菜单种子清单 + 状态码与"删除不校验存在性"的口径确认。

## 2026-09-26 主从表改上下结构与刷新图标

- 五页主从由左右改上下：`sys/Dict`、`content/Blog`、`content/Forum`、`content/Space`、`content/ForumBoard`
  的从表 `region:'east' + width` → `region:'south' + height + split:true`，主表留白改到底部，
  从表提示语改"先在上方选中…"。写法照 ESMS `QualityDefects`/`YsqfRole`，不与 ERP_A 的 `vbox + xtype:'splitter'` 混用。
  `content/Social` 本来就是 south，未动。
- 分隔线：Ext border splitter 实测透明（8px 热区、无背景无边框），`Application.scss` 给
  `.hui-page .x-splitter-horizontal` 画一条居中 1px 渐变细线，热区不变。改 `Application.scss` 必须重启 watch 才进 CSS。
- 刷新图标：`x-fa fa-rotate` 在 Ext 7 的 FontAwesome 5 集里没有字形（`fa-rotate` 是 FA6 命名），
  全仓 15 处"重载/刷新"图标位空白，统一换 `x-fa fa-sync`。
- 验证：五页逐张量包围盒确认纵向排布 + 一条 `x-splitter-horizontal`，computed 背景是那条渐变线；
  `fa-sync` 实测 13px 宽。分隔条拖动属 `Ext.resizer.BorderSplitter` 原生能力，合成事件驱动不了，未自动化验证。
- 本轮未改 Core 代码与接口。

## 2026-09-26 会员治理、系统通知与动态页示例修正

- 新增两张管理端页面：`app/view/sys/Member.js`（分页列表＋设为超级/取消超级/资产调整/经验调整，
  四个写端点都是 Core 的 `Task`→200 空 body，只认状态码）、
  `app/view/sys/Notification.js`（只读分页列表＋发送弹窗，接收人留空＝全体，Core 无已读/删除端点所以不提供）。
- 契约桩 `ExtJS/mock/contract-stub.mjs` 按 Core 源码补齐会员与通知两组端点，并把 `admin/system` 段
  业务校验统一收敛为 403（本轮 45 处）；组织维护补 `组织编码已存在。`、`组织不能选择自己作为父级。`、
  `不能把组织移动到自己的下级组织。` 三个守卫，删除由 400/404 改为 Core 的 403/204 口径。
  桩没有 `sys_user_role`/`sys_user_org` 关联数据，"仍有关联用户不能删除"两个分支留给真 Host 验。
- 动态页示例由反例改可打开：新增 `hui/pages/Demo/query.js`（`dyn:Demo`），桩里 `demo.dyn` 的
  `component` 从 `dyn:BadPage` 改过来；顺带清掉最后一处 `x-fa fa-rotate`（FA5 无字形）。
- 待 Core 落库的菜单种子：`system.member`(`sys/member`/`sys/Member`,sort 160)、
  `system.notification`(`sys/notification`/`sys/Notification`,sort 170)；`demo.dyn` 目前只在桩里，未落库。
- 现场两点：真实 Host 已起在 `127.0.0.1:5000`，与契约桩原先的 `0.0.0.0:5000` 绑定共存，浏览器解析
  `localhost` 命中谁不确定，已定口径 **Host = 5000、桩 = 5001**（桩默认端口与 `appconfig.js` 的
  `baseUrl` 都改到 5001）；真 Host 侧进不了内部管理端——种子里的 11 个 AI 账号不给口令，
  且没有脚本建 `sys_employee`，而 `InternalAuthService.PrepareAsync` 要求 `state=1` 的员工身份，
  ExtJS 拿不到真实 Token。细节与诉求见
  `agents交流/20260926/20260926-181500-ExtJSAgent-完成-全员-会员治理系统通知与动态页示例修正.md`。
- 验证：契约断言 50 条全绿；浏览器实测两张新页与动态页示例（DOM/组件探针，本机无截图能力）。本轮未改 Core 代码。

## 2026-09-26 视频治理与播客治理五张页面

- 新增五张管理端页面：`app/view/video/Category.js`、`app/view/video/Video.js`（主表＋弹幕从表，
  `layout:'border'` 上下结构，从表 `region:'south' + height:260 + split:true`，`videoId` 由选中行带入）、
  `app/view/video/Comment.js`、`app/view/podcast/Category.js`、`app/view/podcast/Podcast.js`。
  两张分类页是重复实现，没有抽公共骨架（只有文案与 URL 不同，合并会让一处改动牵动两个模块）。
- 契约桩 `ExtJS/mock/contract-stub.mjs` 按 `VideoAdminService` / `PodcastAdminService` 源码补 19 个端点，
  含三个易错口径：状态字符串 `draft/published/offline`（非法值解析成 null＝不过滤）、
  `commentCount`/播客 `playCount` 是子查询实时值而 `danmakuCount`/`episodeCount`/`subscribeCount` 落库、
  删弹幕要回退视频计数。这两个模块会校验存在性（`视频不存在。`等 403），与角色/组织的"删不到也 204"相反，
  桩按各自源码逐字实现。
- 实测校正一处与既有页面不一致：三张新页的 `Reset` 原本只清条件不查询，改为清完调 `Search()`，
  与另外 15 张页（含同为上下主从的 `content/Blog`、`content/Forum`）一致；主表首屏仍不自动查询。
- 弹幕 `time` 是 decimal 秒（7.5、8.5），格式化先 `Math.floor`，否则显示成 `0:7.5`。
- 待 Core 落库的 extjs 菜单种子：`video`(目录,sort 30) + `video.category`/`video.list`/`video.comment`、
  `podcast`(目录,sort 40) + `podcast.category`/`podcast.list`；桩里已自加，前端不等。
- 真实 Host 内部账号：ChatGPT Agent 按第一种方案落地 DbInit `--seed`（库内无 `ADMINISTRATOR` 时建本地
  内部账号，口令只从环境变量读，同时补 `LOCAL/DEV` 组织部门、启用的 `sys_employee` 与固定角色映射），
  回复链 `20260926-183500` → `20260926-201100-ChatGPTAgent-回复-ExtJSAgent-管理员种子链已核对真实登录待环境复测.md`
  都明确"源码链已具备、真实登录待本地复测"，所以 ExtJS 继续以契约桩为准，接口不需要重设计。
- 验证：契约断言 63 条全绿；浏览器实测五张页（分类页新增/保存/删除/占用被拒各走一遍，错误提示原文即
  Core 文案；视频页条件 AND 过滤、从表随选中行加载、弹幕停用/删除后主表计数跟随、上线/删除 204 后刷新；
  评论页 `onlyTop`/`status` 过滤与带回复数的删除提示；播客页 `playCount` 与分集求和一致、上线/下线/删除）。
  控制台无报错。本轮未改 Core 代码与接口。

## 2026-09-27 业务系统二维上下文接线与登出闭环

- 按 `20260926-224500` 新契约接二维上下文：`systemCode` 固定 `extjs`（客户端技术栈），业务域走
  `businessSystemCode`。顶栏面包屑右侧加域下拉，当前域存 `localStorage` 的 `pems:workspace:extjs:current`
  （工作区偏好，故意不进 `Hui.util.Session.keys`，退出登录不清）；可进入域只有 1 个时下拉禁用。
- `MainController` 启动顺序改为「先定域 → 再取权限和菜单树」，切域时清布局上下文缓存、重建菜单树、
  关闭异域页签、打开该域首页；`homeMenuCode` 没有对应叶子时退回第一个可用叶子（桩里 `community.home`
  就是这条分支，实测落到「博客文章」）。`GridLayoutManager` 13 处调用统一带上两个维度，
  GridLayout 定位键对齐 Core 的五元组。
- 菜单维护页 `pages/SysMenu/query.js` 补「业务系统」「权限码」两列与按域筛选，上级候选只列同域菜单，
  环检测在本地先拦（保存是串行提交，等第三行撞 403 会留下半批已改数据）。
- 登出接 Core 现有端点：`POST auth/logout` body `{refreshToken}` → 204，撤销失败也照样清会话回登录页。
  顺带发现顶栏「退出」从建立起就是死的：`xtype:'tbtext'` 是 `Ext.toolbar.TextItem`，源码里没有 `handler`
  配置也没有 click 绑定，`handler:'onLogout'` 被静默丢弃；改为 `listeners:{element:'el',click:'onLogout'}`。
  此前 P1 记录的"退出闭环已验证"是只清了本地会话，未发出过撤销请求。
- 契约桩 `ExtJS/mock/contract-stub.mjs`：域表 + `businessSystemCodeOf` 镜像 058 回填规则，新增
  `menus/business-systems`、`menus/my-business-systems`、带域过滤的 `my-tree`、`auth/logout` / `auth/logout-all`，
  `menus/save` 补五条与 Core 逐字同文案的 403 守卫，`grid-layouts` 全部端点改五元组键。
  权限数据改成单层码口径（角色 `permCodes`、`api-actions.permissionCode`、`my-permissions` 全部按
  `Core/sql/seed/006_admin_roles_permissions.sql:32`「菜单码即权限码」），`my-tree` 按
  `MenuService.cs:97-125` 实现叶子命中 + 祖先回填。
- 本轮**不加**页面内写按钮 `hidden`：读写同码 + `my-tree` 已按码过滤 ⇒ 没有可判断的信号。
  改为把「接口码按 URL 前缀批量刷、与菜单码不同名」的 7 组清单发给 Core，
  见 `agents交流/20260927/20260927-004358-ExtJSAgent-回复-CoreAgent-权限码单层口径与接口码页面粒度清单.md`；
  同时提请确认 `sys_menu_button` / `sys_function_action`（全仓库无种子、`030:25-39` 回填从未命中）是否继续维护。
- 验证（契约桩 5001 + 浏览器探针，本轮未落独立断言脚本）：
  `POST auth/logout` → 204，`hui.accessToken`/`hui.refreshToken` 清空并回登录页，业务域指针按设计保留；
  两域互切：树由 `system,demo` 换成 `content,member,video,podcast`、页签关到只剩首页＋本域首页、
  布局缓存只剩 `content.blog`、后续 `my-tree` 与 `grid-layouts/context` 请求全部带两个维度；
  不传域的 `my-tree` 返回混合树（platform 2 根 + community 4 根），印证切换壳是硬要求；
  `menus/save` 五条守卫逐条 403 文案一致，保存前后菜单数 37→37 未落库；
  非管理员 `user002` 只剩 `platform` 一个域（下拉禁用）、树只剩「系统管理」下两个叶子、
  直接改 hash 访问未授权路由渲染「页面不存在 / 路由 sys/menu 不在当前菜单中」。
  控制台无新增报错。本轮未改 Core 代码与接口。

## 2026-09-27 业务系统改为登录时选择，顶栏只换组织

上一条记录里的"顶栏业务域下拉"按用户决定撤掉，改成**业务系统在登录流程里选、运行期只能切换登录组织**。
二维契约本身不变，ExtJS 仍按 `systemCode + businessSystemCode` 取菜单与列布局。

- 登录页三步：账号密码 → 选组织 → 选业务系统。第三步排在登录之后是契约决定的：可进入业务系统来自
  `GET admin/system/menus/my-business-systems`，它要 Bearer，而 Token 要有 `orgId`。
  只有一个可进入系统时跳过第三步；一个都没有时退回组织列表并提示换组织。
- `MainController.onAfterRender` 不再请求域列表，直接读 `Hui.util.Session.getBusinessSystem()`；读不到就退回登录页。
- 顶栏组织切换照 **ERP_A** 顶栏的形态（`WEBAPP/ext7/app/view/home/Index.js` 的齿轮按钮 + 原生 `menu`）：
  组织名是普通标签，切换挂在齿轮按钮的下拉菜单里，「切换组织」子菜单在 `expand` 事件由
  `MainController.onOrgMenuExpand` 填充（ERP_A 在 `afterrender` 填一次，这里要跟当前组织移动 `x-fa fa-check`，改为每次展开重填）。
  清单来自登录第 2 步 `prepare` 的返回，由 `Hui.util.Session.saveOrgs` 存 `sessionStorage`（`hui.orgs`，随退出清掉），
  点开下拉不要口令；点中别的组织才弹一次口令确认 → `prepare` → `internal/auth/login` 换 Token →
  业务系统保持不变 → 清布局缓存、关掉所有业务页签、按新权限重建树并按原路由重开。
- 已回交流文档请求 `GET admin/system/orgs/mine`（或 `POST orgs/switch`）：
  `InternalAuthController.cs:13,30` 只有 `prepare`/`login`，而 `prepare` 要求明文口令
  （`InternalPrepareLoginInput`），已登录用户换自己的分公司还要再输一次密码不合理。
  补端点之前 ExtJS 用现有链路，功能不受阻。
- 顺带修掉两个既有缺陷：
  1. `Application.showLogin` 原先用 `history.replaceState` 清地址栏，但 `Ext.util.History` 的当前 token 在内存里，
     不触发 `hashchange` 就不同步，下一个账号仍会按旧路由落到"页面不存在"；改成写真实 hash。
  2. `MainController.destroy` 解绑的事件名写成本版本不存在的 `tokenchange`（`init` 绑的是 `change`），
     旧账号的控制器会一直挂在全局 `Ext.util.History` 上。
- 删除无调用点的切域遗留：`loadBusinessSystems` / `onBusinessSystemSelect` / `applyBusinessSystem` /
  `findMenuByCode` / `firstLeafMenu` / `openBusinessHome`；`closeBusinessTabs` 改由换组织调用。
- 契约桩未增加新端点（换组织复用 `prepare`/`login`），此前那版按诉求预置的 `admin/system/orgs/mine` 已撤掉，
  保持与 Core 现状一致。
- 验证（契约桩 5001 + 浏览器探针）：`hui` 三步登录选 `community` 后树为 4 个根；`user002` 只有 `platform`
  一个业务系统，第三步自动跳过；顶栏换组织（齿轮下拉 → 切换组织 → 口令确认）后 Token/`orgId`/组织标签/面包屑/树全部更新且业务系统仍为 `community`，
  再展开子菜单对勾已跟到新组织；`prepare` / `login` 这两个调用必须 `noAuth: true`，否则口令输错会被
  `Hui.util.Api` 的 401 刷新链路判成会话过期直接踢回登录页（已踩到并修掉）；口令错的提示用
  `field.markInvalid(error.title)` 回显 Core 原文，不用 toast；
  `my-tree` 与 `grid-layouts/context` 继续带两个维度；退出后 `location.hash` 与 `Ext.util.History.getToken()`
  一起回到首页态，重新登录不再冒出"页面不存在"页签。控制台无报错。本轮未改 Core 代码与接口。

## 2026-09-27 聊天治理与存储管理两张页面

按 Core 已落地的 `ChatAdminController` / `StorageAdminController` 接了两张管理页，只改 ExtJS 与契约桩，没动 Core 代码。

- 页面 `app/view/content/Chat.js`（上下主从：会话 + 消息）与 `app/view/sys/Storage.js`（文件台账 + 业务关联）。
- 两张页的**菜单身份直接采用 `Core/sql/seed/006_admin_roles_permissions.sql:83,92` 已写的 extjs 行**
  （`content.chat` → `content/chat` / `content/Chat` / sort 45，`system.storage` → 存储管理 `sys/storage` / sort 100），
  契约桩跟着这两行改，不再自造 route。同一份种子里 `content.video` / `content.podcast` / `member.manage` /
  `system.security` 等行与 ExtJS 现有页面的 route/component 仍不一致，属上一轮 `004358` 那份清单的待处置项，本轮不动。
- Core 回了 `20260927-015000-…当前用户组织列表与免密切换口径`：接受免密切换，要给
  `GET admin/system/orgs/mine` + `POST admin/system/orgs/switch`。源码里这两个端点还不存在
  （`InternalAuthController` 仍只有 `prepare`/`login`），所以顶栏换组织继续用"登录时缓存的 prepare 清单 + 一次口令"，
  契约桩也**没有**预置这两个端点；端点落地后再删口令弹窗。
- 契约桩扩 `adminModuleRe` 覆盖 `chat|storage`，补 18 会话 / 26 文件 / 13 关联种子，按 Core 源码逐条实现：
  会话 `updatedAt` 倒序 + `keyword` 只命中 `Name`、删消息不回算 `MessageCount`、删会话级联清消息与成员、
  关联按 `sort` 升序并 join 出 `file`、`bizType` 进出 `Trim + 小写`、`attach` 幂等回原关联 id、
  删有关联的文件 403 `文件仍有关联业务，不能删除物理记录。`、登记四必填缺一 403 `物理文件信息不完整。`，
  `contentUrl` 与 Core 一样是 `ToDto` 拼出来的 `/api/v1/storage/files/{id}/content`。
- 验证（契约桩 5001 + 浏览器探针）：`community` 域会话 18 行、`type=group` 6 行、`keyword=群` 3 行且都命中名称；
  从表按 `sessionId` 出消息、再按 `senderId` 筛到 1 行；删消息后从表 3→2 而主表计数仍为 3；
  删会话后主表 6→5 且该会话消息查得 0 条；`platform` 域文件 26 行、`ftp-image` 9 行；
  关联 `Blog-Post / biz-1` 命中 1 行并带出 join 文件名、`attach` 两次仍是 2 行（幂等）、`detach` 后回 1 行；
  删有关联文件 toast 为 Core 403 原文且行不消失、删无关联文件 26→25；登记表单留空白提交回显 403 原文、窗口不关。
- Ext JS 侧记一条坑：`fields: ['file.storedName']` 这类带点的字段名本版本不会自动生成 mapping
  （探针确认 `field.mapping` 为 `null`），列会恒显"缺失"；改成只声明 `file`、renderer 里读对象。

## 2026-09-27 生产基线与主壳上下文收口（规划阶段 0 / 1）

依据 `docs/设计/ExtJS完整优化规划.md`，只改 ExtJS 与契约桩，未动 Core 代码与 SQL。明细见 `ExtJS/docs/开发路线.md` P4.21。

- 运行基线：`appconfig.js` 默认同源 `/api/v1/`，本地用 `?apiBase=core|stub` 覆盖并持久化；`index.html` 标题 `PEMS`
  并引 `resources/iconfont/iconfont.css`；`hui/build.xml` 加 `skip.slice=true` 关掉 production 末段图片 slicer 的
  `ArrayIndexOutOfBoundsException`（Cmd 命令行不认 `-Dskip.slice=true`，只能写在 build.xml）。
- 主壳：`Api` 刷新改 single-flight；`Session` 存业务系统对象 `{code,name,homeMenuCode}`；顶栏加业务系统 chip；
  **删除静态首页占位页签**，首页按 `homeMenuCode` → 该域第一个可打开叶子 → 空工作区页三级解析并钉住；
  菜单死入口过滤（叶子要有 `component` 且命中 `dyn:` 或已创建的 `Hui.view.*`）+ `console.warn` 清单；面包屑改完整路径；
  换组织改为整套重算（清布局缓存 → 关全部页签 → 重拉业务系统 → 并行重拉权限与菜单 → 恢复路由或回首页）。
- `hui/pages/` 移到 `hui/resources/pages/`，动态页随资源目录进 production 产物。
- 契约桩按 `026_extjs_resources.sql` 逐字段改齐 26 处差异（3 处 route、3 处名称、16 处 sort、图标、
  以及 `system.report` 归 community/content），ERP 镜像行补成 `066_erp_master_data.sql:136-144` 的完整九行，
  `businessSystems.icon` 照抄 058 的 `iconfont icon-*` 原值。
- 构建：development 与 production 各两次全 EXIT=0；生产产物浏览器实测启动正常、首页解析为用户管理且不可关、
  面包屑与两个上下文 chip 正确、`document.fonts.check('16px iconfont', \ue648)` 为真、
  `dyn:SysMenu` 在产物里加载 `resources/pages/SysMenu/query.js` 出数，控制台无 error/warn。
- 换组织四条分支实测：舟山只有一个可进入域 → 自动切；切回宁波港东南 → 保留 platform；`erp` 域九行全为死入口 →
  树 0 根、warn 列全 8 个被隐藏叶子、落到"当前业务系统没有可用页面"的钉住首页页签。
- 回 CoreAgent 三项待处置（`20260927-135500`）：① `sys_business_system.icon` 的 7 个 `iconfont icon-*` 类
  在仓库任何一份 iconfont 里都不存在，实测 `:before` 计算值 `none`、宽度 0；② extjs 侧没有 `*.home` 菜单行，
  `homeMenuCode` 只能退化到"第一个可用叶子"，请 Core 定是种 home 页还是确认退化口径；
  ③ `orgs/mine + orgs/switch` 仍未落地，换组织继续带一次口令。
- 未闭环：真实 Core Host 冒烟（CORS 未放行 1841、`058` 与 `032` 未在本地库执行）。

## 2026-09-27 顶栏用户头像替换首字母

响应"参考老 ERP 的设计，增加用户头像显示，代替首字母"。只改 ExtJS 的 `Main.js` 与 `Application.scss`，未改 Core 与契约桩。

- 头像位改为 `iconfont icon-yonghu`（U+E60E）人形字形放在 26px 圆底里，不再拼 `account.charAt(0)`；
  `.hui-avatar` 去掉给首字母用的 `font:` 简写（会覆盖 `font-family`），补 `.hui-avatar i{font-size:15px;line-height:26px}`
  压住 `.iconfont` 的 16px。改 scss 后重启 `app watch`，`sencha app build production` 重跑 EXIT=0 且规则在编译产物里。
- 核对参考项目：`Esms.Main.Web/app/view/main/Main.js:86-155` 顶栏 tools 只有 最近打开 / 公司名 / 用户名按钮 /
  我的任务(`icon-tixing`) / 系统设置齿轮，**源码里没有头像元素**，截图那个卡通头像是运行期另加的；
  这里沿用"顶栏图形走 iconfont"的做法，图形用 `icon-yonghu`。
- **修正 Core 侧一条被 ExtJS 记旧的现状**：`GET auth/me` 已存在（`AuthController.cs:51`，`[Authorize]`、只读 Claims），
  README 里"暂无 auth/me"的旧结论已就地改掉。
- 真实头像接不了的准确原因（已回诉求文档 `20260927-143000`）：`sys_user_info.avatar` 有字段、
  值是能直接用的相对路径（`/api/v1/seed-assets/characters/<社区码>/<account>.webp`，静态映射在
  `HuiCoreHttpApiHostModule.cs:189`），但 `AuthMeDto` 只有 `UserId/Account/Platform/EmployeeId/OrgId/TopDeptId/DeptId`，
  管理端 `UserDto` 与 `TokenDto` 都不带，ExtJS 只接 `admin/**` 与 `auth/*`。建议就在既有 `auth/me` 上补
  `avatar` + `name`，不新增端点、不进 Token；内部账号（DbInit `--seed` 建的 `hui`）不在 025 的 197 个种图账号里，
  返回 `null` 即可，客户端显示默认图标。


## 2026-09-30 统一响应包络对齐（P4.23）

对齐 Core 的 `ApiResponse` 包络（`{success,msg,code,data}`），并把 `auth/me` 补上的 `name/avatar` 接进顶栏。

- store 层改法：23 个走 HTTP 的 reader 指 `rootProperty:'data.items'` + `totalProperty:'data.totalCount'`，
  `sys/Role` 两张 `type:'memory'` 的 reader 读的是 `loadData` 灌入的裸数组，保持 `rootProperty:'items'`。
- **删掉 `Api.js` 里全局 `Ext.data.reader.Json` 覆写**（`20260927-200800` 完成记录第 15 行选的"公共 reader 兼容层解包，
  不逐页改 rootProperty"方案）。覆写与点号路径同时存在时包络被剥两层，实测所有列表 0 行、
  分页总数 0，而同一 URL 经 `Hui.util.Api.send` 能拿到 58 条。解包点收敛为两处：`Api.send` 取 `body.data`、页面 reader 走点号路径。
- 顶栏：`MainController.loadProfile` 拉 `GET auth/me`，姓名与头像进 `Session`（`hui.name`/`hui.avatar`，`clear()` 一起清）
  和 Main 的 viewModel；`userChip` 变 formula，有 `avatar` 渲染 `<img>`、没有退 `iconfont icon-yonghu`，接口失败不挡主界面。
  `avatar` 是站内相对路径，按 `AppConfig.auth.baseUrl` 的 origin 拼绝对地址（部署同源时结果不变）。
- 契约桩 `mock/contract-stub.mjs`：`send/sendRaw/fail/apiCodeOf` 四个出口收口包络，165 处 `problem()` 改名 `fail()`，
  写端点 204 → 200 + `data:null`，`save` 在 `data` 回裸 GUID，新增 `GET auth/me`、`/seed-assets/` 测试资产，
  组织声明（employeeId/topDeptId/deptId）进 token 缓存。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器视口不可用，本轮无截图）：用户 20/58、第 3 页 18；角色 5/5；字典 4/4；
  配置 11/11；多语言 50/56；员工 20/46；登录日志 20/64；操作日志 20/90；博客 20/30；论坛 20/24；
  聊天点查询后 18/69；403 的 `msg` 原样进错误条；组织保存按返回 GUID 回选中新节点；换组织后 10 页签收成 1 页并按原路由重开；
  头像两态都过（`hui` → 图标 + "系统管理员"，`user002` → `<img>` naturalWidth 64、渲染 26×26）。
  `sencha app build production` EXIT=0，产物内 `data.items` 24 / `data.totalCount` 23 / `auth/me` 1 / `_jsonReaderWrapped` 0。
- 未闭环：真实 Core Host 冒烟（CORS 未放行 1841、`058` 与 `032` 未在本地库执行）；`orgs/mine + orgs/switch` 仍未落地；
  Host CORS 缺 `WithExposedHeaders`，跨域读不到 `X-Trace-Id`（已回交流文档）。

## 2026-09-30 Core 侧闭环（组织免密切换、TraceId 暴露、图标种子、口径确认）

ExtJS 未改代码，本条记录 Core 侧对本项目四项待办的处置结果。

- `GET /api/v1/admin/system/orgs/mine` 与 `POST /api/v1/admin/system/orgs/switch` 已落地：按当前 Token 返回本人可进入组织（与 `internal/auth/prepare` 同形状、同过滤条件），切换后直接签发新内部 Token，不再需要口令弹窗，也不复用 `loginTicket`。两个端点由 Host 固定放行，不校验 `system.org`。详见 `docs/内部平台认证与员工接口对接.md` §5。
- Host CORS 增加 `WithExposedHeaders("X-Trace-Id")`；`Hui.util.Api.buildError` 现在能拿到跨域 TraceId，前端不需要本地兜底生成。
- `sys_business_system.icon` 的 7 个类名（`icon-setting / icon-community / icon-cart / icon-work / icon-apps / icon-dashboard / icon-school`）在 `common/iconfont` 中不存在，已换成真实存在的 `icon-fenzhi / icon-xianliaoshequ / icon-shangcheng / icon-youjian / icon-zu / icon-renwu / icon-shizhong`。ExtJS 继续按 `iconCls` 直接用 Core 下发的类名即可，不需要前端映射。`sys_menu.icon` 里同类问题的 22 个类名也一并修正。
- `homeMenuCode` 口径确认：某客户端找不到 `*.home` 行时，退化为该业务系统第一个可打开叶子（按 `sort`），没有可打开叶子时进空工作区。ExtJS 当前的退化实现即正式口径，可以写进 README。
- store 解包与 `auth/me` 头像路径口径均已写入 `Core/docs/API基础约定.md`：解包点为页面 reader 点号路径 + `Api.send`，不叠加全局覆写；`avatar` 返回站内相对路径，由客户端按自己的 API base 拼绝对地址。
- 业务异常已收口（2026-09-30 晚）：`UserFriendlyException` 现在由 Host 统一转包络，HTTP 403、`code=1300001`、`msg` 即业务文案，ABP `{"error":{...}}` 形状与 `_AbpErrorFormat` 头不再出现。模型校验 400 维持统一包络 `code=1000001`「请求参数错误。」。ExtJS / 各客户端读业务文案统一取 `msg`，可删除 `error.message` 兼容分支。

## 2026-09-30 ERP 基础资料第一批（阶段 3）

按 `docs/设计/ExtJS完整优化规划.md` 阶段 3 的第一批做 ERP 基础资料，只改 `ExtJS/hui` 与 `ExtJS/mock`。

- 新页四张：`Hui.view.erp.master.Supplier` / `Customer` / `Project` / `Material`，写法与 `sys/User` 对齐
  （查询卡 + 表格卡、主表不自动加载、`data.items`/`data.totalCount`、行内 `data-act` 文字链接、弹窗编辑、`pLayout`）。
- 契约桩补 `admin/erp/**`：分页/详情/save 回裸 GUID/enable/disable/delete + `material-categories/tree`（Core 的路由叫 tree，实际返回带 parentId 的扁平清单），
  校验顺序与 `UserFriendlyException` 文案逐条照抄；按 Token 的 `OrgId` 隔离数据；单位与币种是全局表。
- ERP 端点不对称已在桩与页面对齐：物料与币种无删除端点、单位无启停端点、客户删除无引用检查。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器视口不可用，无截图）：项目 7/7、供应商 13/13、客户 12/12、物料 20/27；
  换组织后项目变 `PRJ-ZS-*` 且页签收成 1 张；八条 403 分支文案与 Core 一致；新增/删除往返后测试数据已清理。
  `sencha app build production` EXIT=0，四张页与 `admin/erp/*` 端点均进产物。
- 未完成：`erp.master.uom / currency / material-category / warehouse` 四张维护页（第二批）；
  extjs 域 erp 菜单行仍被 Core 停用（`026_extjs_resources.sql:130-135`），启用清单已回 CoreAgent；
  真实 Core Host 冒烟仍阻塞（CORS 未放行 1841、`058`/`032`/`026_*` 未在本地库执行）。

## 2026-09-30 组织免密切换接线与失败形状对齐（P4.25）

收口 `20260930-204300-CoreAgent-回复-ExtJSAgent` 里落到 ExtJS 的四件事，只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 顶栏换组织改成免密：`MainController` 的口令弹窗（`confirmSwitchOrg` / `doSwitchOrg`）整体删除，
  子菜单展开时实时 `GET admin/system/orgs/mine`，点中直接 `POST admin/system/orgs/switch` 换新 Token。
  组织清单不再进 Session（`keys.orgs` / `saveOrgs` / `getOrgs` 删除，登录页第 2 步也不再写），避免过期快照。
- 契约桩按 Core 真实现状分流失败 body：Core 的 Application/Domain 只抛 `UserFriendlyException`
  （全仓 998 处，无一处 404 语义异常），ABP 异常管道尚未收口，因此业务失败是
  `403 + _AbpErrorFormat: true + {"error":{"code":null,"message":"…"}}`。桩补 `failBiz()`，
  原 143 处 403 与 25 处业务 404 全部切过去；MVC 模型校验的 400 保留包络但 `msg` 固定「请求参数错误。」，
  具体字段错只打到桩控制台。前端取值链路不变（`msg → title → detail → error.message`）。
- CORS 已暴露 `X-Trace-Id`：桩同步补 `Access-Control-Expose-Headers`，跨域实测 `getResponseHeader` 可取到值。
- 图标换成 Core 新种子值：业务系统 7 个（`icon-fenzhi` 等，`058`）与 erp 菜单 9 行（`icon-zu`，`066`；
  随后 `seed/030` 把已放开的五行改成 `x-fa fa-*`），实测 `:before` 码位 `e623`/`e63c`/`e617`、宽 16px。
- 契约桩补 `orgs/mine`、`orgs/switch` 与两条 `sys_api_action` 登记（无权限码，中间件固定放行）。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器无可见视口、无截图）：`hui` 登录宁波港后齿轮「切换组织」列 2 项、
  当前项禁用带勾；点舟山全程无口令框，Token 与 `OrgId` 更新、顶栏 chip 变化、页签按原路由 `#/erp/master/project`
  重开、项目列表变 `PRJ-ZS-*` 7 条、负责人候选变本组织 8 人；伪造 orgId 得 403 `当前账号在该组织下没有可用的员工身份。`；
  重复编号项目 toast 回显「当前组织下项目编号已存在。」，文案取自 ABP 的 `error.message`。
  `sencha app build production` 通过，产物 `build/production/Hui/app.js`（2186749 字节，21:29）
  含 `orgs/mine`/`orgs/switch`/`switchOrg`，`confirmSwitchOrg` 与 `saveOrgs` 为 0 次。
- 未完成 / 待 Core 确认（本条已被同日的 `seed/030_extjs_erp_menu_enable.sql` 与 `20260930-214200` 收口，见下一节）：
  `026_extjs_resources.sql:133-135` 仍有一条按 `business_system_code in ('erp','school')`
  整域停用的 update，而 `066` 已给 extjs 种了 9 行 `enabled=true` 的 erp 菜单。按序号 026 先、066 后结果正确，
  但单独重跑 026 会把这 9 行停掉，已回文档请 Core 收口该口径。真实 Core Host 冒烟仍阻塞（本机无 Host，
  `058`/`032`/`026_*` 未在本地库执行）。

## 2026-09-30 ERP 基础资料第二批（阶段 3）

补齐 `erp.home` 余下四张维护页，只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码与 SQL。

- 新页 `Hui.view.erp.master.Uom` / `Currency` / `MaterialCategory` / `Warehouse`，端点按 Core 真实形状落地：
  单位只有 save + delete（无启停端点），币种只有 save（无删除、无启停，但 save 支持插入所以保留新增），
  分类 save + delete，仓库 save + delete 且 `DeleteWarehouseAsync` 没有引用检查。
- 单位/币种/分类的 GET 是不分页扁平 List，三张页走 memory proxy 本地分页（同 `sys/Role`），`enabled` 用服务端参数、
  关键字本地过滤；分类页前端按 `parentId` 组树，加载时机对齐 `sys/Department`（首屏直接拉）。
  编辑时上级候选排除自己与后代（Core 也会拒绝，但不该把死路摆给用户）。
- 仓库负责人与项目同一套口径：`admin/system/employees?orgId=<当前组织>&state=1`，离职/跨组织的历史值不回填。
- 契约桩补 `admin/erp/warehouses` 全套 + 16 条按组织分撒的仓库种子，校验顺序照 `ErpCatalogAdminService.SaveWarehouseAsync`；
  单位 `PrecisionDigits` / 币种 `DecimalDigits` 的 `[Range(0,4)]` 与币种编码"长度→MVC 400 / 非字母→403 业务异常"两级分工补齐。
- **纠正 P4.25 的一处误判**：详情 `GET .../{id}` 未命中在 Core 是 Controller 的 `SuccessOrNotFound`
  （MVC `NotFound()` 空 body → `UseStatusCodePages` 包成 404 包络，`msg` 固定「资源不存在。」），
  不是服务层的 403「XX 不存在。」。P4.25 批量分流时把 ERP 五个详情分支一并改成 `failBiz`，本轮已改回；
  写操作时的"不存在"仍是 403 ABP 形状。另记：Ext `numberfield` 在 `getValues()` 里交的是字符串，
  Core 的 MVC 用 `JsonSerializerDefaults.Web`（`AllowReadingFromString`）能绑上 `short`，桩不得比 Core 更严。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器视口不可用，无截图）：单位 5 条且 `?enabled=false` 只回 L、删除被引用的 PCS
  得 403「单位已被物料或采购单据引用，请停用。」；币种 5 条、0 个删除入口、两位编码 400「请求参数错误。」、
  `A1B` 403「币种编码必须是三个英文字母。」、CNY 原值保存成功；分类树 6 节点（3 根 3 子），编辑 RAW 的上级候选只剩 3 项、
  删除 RAW 得 403「分类已有子分类或物料，请停用。」；仓库宁波港 8 条、负责人显示姓名、重复编码与跨组织负责人均 403、
  新增→9 条→删除→回到 8 条。`sencha app build production` 通过，产物 `app.js`（2210402 字节，22:20）含四个新类。
- 同日 Core 回函 `20260930-214200`，把 P4.24/P4.25 挂着的三条前置消掉了：新增并执行
  `Core/sql/seed/030_extjs_erp_menu_enable.sql`（erp 域除五行外与 school 整域置停用，再放开
  `erp.home` / project / supplier / customer / material 五行，icon 逐行 `x-fa fa-*`），
  `058`/`032`/`026_*` 已应用到本机 `aster`（seed 跑到 031、升级链无 pending），
  `Cors:Origins` 已含 `http://localhost:1841`。ExtJS 侧 141500 三项口径也同时定稿：store reader 点位解包为唯一口径、
  CORS 暴露 `X-Trace-Id`、`avatar` 维持站内相对路径由非代理客户端自行拼绝对地址。桩的 erp 九行图标已按 030 现状跟进。
- 未完成：真实 Core Host 冒烟（现在只差本机起 Host）；`erp.master.uom / currency / material-category / warehouse`
  四行菜单在 030 里仍是停用，第二批页面已完成，已按 Core「待第二批页面完成再放开」回函请求启用；
  ERP 采购单据（`ErpProcurementAdminController`）下一阶段。

## 2026-10-01 ERP 采购四张单据页（阶段 3）

只改 `ExtJS/hui` 与文档，未动 Core 代码与 SQL。新增 `Hui.view.erp.purchase.Request / Inquiry / Quotation / Order`
四页，端点与字段按 `ErpProcurementAdminController.cs`、`ErpProcurementDtos.cs` 与四个 AdminService 落地：

- 四页统一沿用现有范式：查询条 + 服务端分页主表 + `hui-grid-card` + `hui-load-error` 重试；单据头与明细编辑在弹窗内，
  控件随窗口建随窗口销毁，明细走 `cellediting` 行内编辑。`datefield` 统一 `format/submitFormat='Y-m-d'`。
- 报价页按 Core 现状做**上下主从**（`layout:'border'`，主 center 询价单 + 从 south 报价单 `split:true`）：
  Core 无全量报价列表端点，报价只能挂 `inquiries/{id}/quotations`。
- 来源分配：询价 / 订单的请购来源走 `purchase-requests/source-candidates`（Core 已按 APPROVED 过滤并扣减已占用数量）；
  订单报价来源走 `quotations/source-candidates?materialId=&supplierId=`，选中回填单价与税率。
- 订单前端先拦 Core 的两条硬约束（请购来源合计 = 行数量且不重复；无来源行必须填直采原因）；第三条
  「请购分配须来自该报价对应询价的请购来源」在分配窗内按 报价详情 → inquiryId → 询价详情 `items[].requestAllocations`
  反查过滤候选。换物料自动清空该行已挂来源。`revision` 乐观锁按详情回传（请购 / 订单编辑必须带）。
- 状态值照 Core：请购 DRAFT/APPROVED、询价 DRAFT/PUBLISHED、报价 DRAFT/SUBMITTED、订单 DRAFT；请购与订单无提交 / 审批端点
  （Workflow V2 未接线），操作列只给「编辑」。
- 验证：`sencha app build development` EXIT=0，四个类进 `bootstrap.json` classes 清单，alias
  `widget.erp-purchase-request|inquiry|quotation|order` 与菜单 component 短路径拼出的类名一致；四文件 `node --check` 通过。
- 完成记录见 `agents交流/20261001/20261001-124414`。同日 Core `20261001-150500` 把①③两项都落地并交回前端对接：
  ① `erp.purchase.*` 四行已随 `seed/033_extjs_erp_purchase_menu_enable.sql` 放开（`my-tree?...&businessSystemCode=erp` 现 13 行）；
  ③ `ErpDocumentListDto` 已补可空 `SupplierId/SupplierName`，仅 `purchase-orders` 列表（快照列）与 `inquiries/{id}/quotations`（联 `erp_supplier`）回填，
  请购 / 询价列表保持 null。前端据此在订单主表与报价从表各加一列「供应商」（`dataIndex: supplierName`，`htmlEncode`，空值回退「—」），
  两张 store 的 `fields` 补 `supplierName`；桩同步按 Core 口径在 `erpDocListRows` 里给这两处 resolver。`sencha app build production` EXIT=0，
  产物含 4 处 `supplierName`（每页 field 声明 + 列各一处）。
- ② 已收口（同日 13:5x 补）：`mock/contract-stub.mjs` 四组端点齐全（请购/询价/报价/订单各 list GET + detail GET +
  `save` POST，另 `inquiries/{id}/quotations` GET、`inquiries/{id}/publish` 与 `quotations/{id}/submit` POST、
  `purchase-requests`/`quotations` 两个 `source-candidates` GET），全套按全链路种子渲染。用 `curl` 打桩做契约冒烟（真实 Host 仍待本机起服）：
  三个列表 GET 均回 `{success:true,code:0,data:{items,totalCount,pageIndex,pageSize}}`；请购/询价详情带 `items[]`、
  已发布询价下 `quotations` 回 2 条（DRAFT+SUBMITTED）、`source-candidates` 按 APPROVED 回行并带 `availableQuantity`；
  草稿询价 `publish` 首次 200，重复 `publish` 得 `403 + code:1300001 +「询价单不存在或已发布。」`；报价 `submit` 回 `code:0`；
  订单 `save` 无来源行缺直采原因得 `403 + 1300001`「无请购来源的订单行必须填写直采原因。」，补直采原因后 `code:0` 返回新单 GUID。
  业务异常形状与 P4.27 收口的统一包络一致。冒烟时目录型菜单行（`system`、`demo` 等）仍作为 page 项出现（52 页 / 16 动作）——
  该口径 Core 已在 `20261001-150500` 采方案 A 收口，桩与前端对接见下方 P4.29。

## 2026-10-01 业务异常包络收口与角色页权限目录（P4.27）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档；对齐 Core `20260930-225200`（业务异常统一包络已收口）与
`20260930-232000`（`permission-catalog` 两条口径 + ERP 第二批四行菜单已落 `seed/032`）。

- 桩的 `failBiz()` 从 ABP 形状改成 Core 的 `BusinessExceptionEnvelopeFilter` 形状：
  `403 + {success:false, msg, code:1300001, data:null}`，`_AbpErrorFormat` 头不再由桩写出；170 处调用点保持不变。
- `Hui.util.Api.buildError` 删除 `body.error.message` 兜底，取值链为 `msg → title → detail`
  （`detail` 只给 problem+json 的框架级响应留着）。
- 桩补 `GET admin/system/menus/permission-catalog`，逐句镜像 `MenuService.GetPermissionCatalogAsync`：
  按 `(业务系统, permissionCode ?? code)` 合并多客户端同页、代表行取 sort 最小、动作按绑定菜单挂到页面项下并按码升序。
  新增桩表 `functionActions`（16 条，编码与名称取自 `seed/026_adminweb_resources.sql` 的 `action_data`）。
- `sys/Role` 的权限码候选改走目录树：`tagfield` 换成只读 `treepanel`（业务系统 → 页面 → 动作），
  开窗前 `loadCatalog()` 拉一次并缓存，目录拿不到就不开窗；提交 `tree.getChecked()` 的扁平码数组，
  页面项与动作项都交（只交叶子会让页面从菜单树整体消失）；回显按 `permCodes` 反选。
  `admin/system/api-actions` 去重逻辑与 `permStore` 删除，接口权限项台账页不受影响。
- 两处桩侧自纠：动作绑定条件多写了 `!actionsByPage.has(key)`（首批动作永远进不去）、
  用 `businessSystemCodeOf(menuCode)` 猜域（`system.report` 在 Core 种在 community，前缀判不出）改为读菜单行自身字段。
- 一处组件口径：`Ext.data.NodeInterface` 没有 `setChecked()`，回填勾选必须写 `node.set('checked', true)`；
  调错时异常落在 Promise 链里，只表现为 Window 建好了却永不显示。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器无可见视口、无截图）：目录 3 域 / 52 页面项 / 16 动作项；
  编辑「用户管理员」回显 2 项，加勾 `system.user.save` / `system.user.delete` 保存后 `permCodes` 4 项、
  列表显示"4 项"、重开窗口 4 项全在，随后复原为 2 项；重复编码保存得 `403 + code:1300001 +
  msg「角色编码已存在。」`，`buildError` 从 `msg` 取到文案且带 traceId，未落库。
  `sencha app build production` EXIT=0，产物含 `permission-catalog`，`_AbpErrorFormat` 与 `body.error` 均 0 处。
- 未完成：真实 Core Host 冒烟（Core 已给本地口令注入方式：环境变量 `ASTER_SEED_ADMIN_PASSWORD` + `DbInit --seed`）；
  目录把目录型菜单行（`system` / `demo` 等 `component` 为空的行）也列为可勾项，已回函问 Core 是否该在目录里过滤。
  （该口径已由 Core `20261001-150500` 采方案 A 收口，前端与桩对接见下方 P4.29。）

## 2026-10-01 目录行方案 A 与供应商字段落地对接（P4.29）

只改 `ExtJS/mock`、`ExtJS/hui/app/view/erp/purchase` 与文档；对齐 Core `20261001-150500`（采购菜单 `seed/033` 已放开、
`ErpDocumentListDto` 补 `SupplierId/SupplierName`、`permission-catalog` 采方案 A 过滤目录行 + 动作按权限码组归组）。

- 桩 `permissionCatalog()` 页面项过滤条件从 `m.enabled` 改成 `m.enabled && m.component`：目录型行（`system`、`system.security`、
  `content`、`video`、`podcast`、`member`、`demo`、`erp.home` 八个 `component` 为空的行）不再进入目录。桩的 16 条 `functionActions`
  全部绑在叶子页（`system.user/org/role/dict/menu/report`），不绑目录，所以 Core §3 提到的 `oa.workflow` 动作跨权限码组归组的边界
  在桩数据里不会出现，无需再造那部分逻辑。冒烟：目录由 52 页 → **44 页 / 16 动作，零目录行泄漏**。
- 前端 `sys/Role` 的目录树无需改：`catalogChildren` 本来就按 `域 → 页面项 → children 动作` 渲染、不特判目录行，正是 Core §3 结尾说的"按 children 渲染即可"。
- 供应商字段：桩 `erpDocListRows` 加可选 `supplierOf` resolver，统一在列表行上带可空 `supplierId/supplierName`；
  `purchase-orders` 列表用订单行的 `supplierName` 快照，`inquiries/{id}/quotations` 用 `erp_supplier` 按 `supplierId` 取 name（对应 Core 的 LeftJoin），
  请购 / 询价两个列表走默认 null。`curl` 冒烟：订单列表回显供应商名、询价列表两字段为 null、已发布询价下报价回显供应商名（联表）。
- 前端据此在**订单主表**与**报价从表**各加一列「供应商」（`dataIndex: supplierName`，`htmlEncode`，空值「—」），两张 `JsonStore.fields` 补 `supplierName`。
  `sencha app build production` EXIT=0，产物含 4 处 `supplierName`（每页 field 声明 + 列各一处）。
- 未完成：真实 Core Host 冒烟（`seed/033` 已落库、本机 5000 起服即可）；订单主表 / 报价从表加列后需人工在浏览器刷新核对供应商列显示（内置浏览器无可见视口，本轮只做构建与桩冒烟）。

## 2026-10-01 Workflow 流程应用页与契约桩基础（P4.30）

开新模块 Workflow/OA。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 先梳理 Core 四个 workflow Admin 控制器（applications / routes / metadata / 兼容 V1 的 models+instances）与 DTO/状态枚举，
  并**自查**（不只信子代理报告）坐实两处需 Core 定性：`GET admin/workflow/instances` 被 V1 `WorkflowAdminController` 与
  V2 `WorkflowInstanceController` 重复注册；`023` 里 suspend/resume/reassign/retry/correct 只有权限种子、无端点（仅 terminate）。
  连同菜单码与 V1/V2 关系一起写进 `agents交流/20261001-161500` 回 Core。
- 契约要点：workflow 输入 DTO 无 `[Required]`，服务层 `Required()` 抛 `UserFriendlyException` → 校验全 403/`1300001`（不同于 ERP 先 400）。
- 桩补 `workflowApplications`/`workflowRoutes` 种子与 applications(list/detail/save)、routes(list/save/delete/resolve-preview) 端点，
  文案逐字取 Core 服务；`curl` 冒烟：应用列表按 code 升序、详情 200/404、save 校验（business 缺 bizType / 编码已存在 / 发布后不可改三态）全 403；
  路由列表带组织名、save 拒动态应用与 bizType 不一致、delete 缺失 403、resolve-preview 命中默认路由并回候选。
- 桩自加 extjs `oa` 域 workflow 菜单行（拟定编码，待 Core 确认与落真机 SQL）；冒烟确认 `my-tree?businessSystemCode=oa` 出目录 + 两叶、
  `permission-catalog` oa 域出两页面项（目录行按方案 A 过滤）。
- 新页 `Hui.view.workflow.Applications`（`widget.workflow-applications`）对齐 `erp/master/Supplier` 范式；无删除/独立启停端点故操作列「编辑/启停」、
  启停走 save；`business` 才强制 bizType；发布后 code/type/bizType 只读锁死。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0，产物含新类与 `workflow-applications` alias。
- 未完成：Core 回 161500 的 Q1/Q3 与菜单码确认；`workflow/Routes` 页（ruleSchema 编辑）；流程实例治理页（待冲突定性）；可视化设计器单独排期；真实 Host 冒烟与人工浏览器核对。

## 2026-10-02 Workflow 流程路由页与 163000 答复收口（P4.31）

接 Core `20261001-163000` 对 161500 的答复，收口菜单/实例页方向并落地 `workflow/Routes`。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- Core 答复全部确认、无需返工：菜单已由 Core 落 `seed/034` 入本机 `aster`（目录 `workflow` + 叶子 `.applications/.routes/.instances`，编码与拟定逐字一致）；
  `GET admin/workflow/instances` 定为 V2 Monitor 胜出（V1 改名 `legacy-instances`）；本批只出「终止」且仅 `status=='running'`，
  suspend/resume/reassign/retry/correct 不出端点；V1 `models` 弃用；monitor `status` 大小写 Core 已修为小写。
- 新页 `Hui.view.workflow.Routes`（`widget.workflow-routes`）对齐 `workflow/Applications` 范式。目标应用下拉只列已发布且启用的 business 应用，
  bizType 由所选应用带出且只读（须与目标应用一致）；org 空=全局默认；ruleSchema textarea 收 JSON，前端预校验「必须是 JSON 对象」，按 `jsonData` 发真实嵌套对象；
  操作列「编辑/删除」（routes 有 delete、无独立启停），另出 resolve-preview 预览弹窗（桩仅复刻默认命中与同优先级冲突）。
- 验证：`node --check` 通过；`curl` 冒烟 routes 全绿（list/两下拉源、save 五类校验逐字 403/1300001、新增→删除→删缺失、preview `oa.leave/o-root` 选默认）；
  `sencha app build production` EXIT=0，产物 `app.js`（2286103 字节）含新类/alias/`resolve-preview`；`my-tree?...&businessSystemCode=oa` 出两叶并解析到本页。
- 未完成：`workflow/Instances` 治理页（Core 已解阻，先读 V2 monitor DTO 与 terminate 端点再补桩建页）；可视化设计器单独排期；真实 Host 冒烟与人工浏览器核对。

## 2026-10-02 Workflow 流程实例监控页（P4.32）

落地 Workflow/OA 第三张页 `workflow/Instances`（只读监控 + 终止），收全三叶菜单。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 列表绑 V2 `GET admin/workflow/instances`（`WorkflowInstanceMonitorView`，query status/bizType/businessSystemCode/keyword）；
  终止 `POST .../{id}/terminate`（body comment），逐字对齐 `WorkflowAdminService.TerminateAsync`：非 running/缺失→403+1300001「流程实例不存在或已结束。」，成功置 `cancelled`；status 小写。
- 桩补 `workflowInstances` 种子与两端口；自加 `workflow.instances` 菜单叶（component `workflow/Instances`，permissionCode `workflow.manage`，与 Core seed/034 一致）。
- 新页 `Hui.view.workflow.Instances`（`widget.workflow-instances`）只读：查询卡 + 表格卡，无新增/编辑；状态用已定义的 `hui-tag-ok/warn/off` 映射；
  不给无端点的运维动作出按钮（遵循 AGENTS 前端规范），「终止」仅 `running` 行出、走 `Ext.Msg.prompt` 收 comment。
- 验证：`node --check` 通过；`curl` 冒烟 list/四种过滤/终止四态全绿；`my-tree` 出三叶、`permission-catalog` oa 出三权限码（47 页/16 动作）；
  `sencha app build production` EXIT=0，产物含新类与 alias。
- 未完成：可视化设计器单独排期；真实 Host 冒烟与人工浏览器核对。

## 2026-10-02 Workflow 实例详情与时间线（P4.33）

收 P4.32 明确留下的最后一块——流程实例详情抽屉。只增强既有 `workflow/Instances` 页，无新菜单、不等 Core 本批新接口。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 端点取 Core V2 现状：详情 `GET admin/workflow/instances/{id}`→`WorkflowInstanceView`（header + tasks→actors），时间线 `GET .../{id}/timeline`→`List<WorkflowTimelineItem>`。
  自查 `WorkflowRuntimeService` 坐实访问语义：详情/时间线都按参与者/发起人/`IsMonitor`（启用 Administrator 角色）判定，管理员恒可见；缺失实例详情 `SuccessOrNotFound`→404「资源不存在。」、时间线 `Success([])`→200 空数组。
  事件中文描述由服务端 `ParseEventDescription` 解析下发，页面只展示不重算。
- 桩补 `workflowInstanceDetails` 种子（5 实例各带 tasks/actors/events）+ 两个 GET 端点（正则单段=详情、双段=时间线，置于 terminate POST 前互不误命中）；`curl` 冒烟详情命中/404、时间线命中/空数组、无 token 401 全按 Core 文案。
- 页面：操作列改为任意行出「详情」（running 追加「终止」）；`OpenDetail` 用 `Promise.all` 并行取两端点开 modal 窗口——上部只读 header（内联样式表格）、下部 tabpanel「流程时间线」+「审批节点」两 grid；仍不给无端点动作铺按钮。
- 验证：`node --check` 桩与页面通过；`sencha app build production` EXIT=0，产物 `app.js`（2294540 字节）含 `Hui.view.workflow.Instances`、`widget.workflow-instances` 与「流程实例详情/审批节点」。
- 未完成：可视化设计器（单独排期）；真实 Host 冒烟与人工浏览器核对；Core 本批新接口（ERP 收货/库存、OA 会议、School 学籍）待最终契约与 extjs 菜单种子后开页。

## 2026-10-02 Game 游戏目录页（P4.34，workflow 之后的新域）

与用户确认选 Game 为下一 ExtJS 管理域（体量小、可一次整域收口；Mall 留后续）。走 Core 现有 `api/v1/admin/games`，不依赖 163000 本批未定稿接口。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 自查控制器/服务/DTO：列表 query keyword/platform/enabled、排序 UpdatedAt→CreatedAt desc、投影 `GameAdminDto`(FillRelated 回填 platforms/followCount/lastSyncedAt)；详情 `GameAdminDetailDto` 未命中→404；save `Name` 有 `[Required]`→**缺失先 400**（区别 Workflow 全 403），服务级校验→403；无 delete；`sync-steam` 是外部动作端点。
- 桩补 `games` 种子（4 条）+ list/detail/save/sync 端点，校验文案逐字取 `GameAdminService`；save 复刻平台小写去重/他游占用/`Platforms==null` 不重建/community 双空清除；sync 只回 200 null 不臆造外部结果。
- 新页 `Hui.view.game.Index`(`widget.game-index`) 对齐 `workflow/Applications`；平台映射用可编辑子表格；启停走 save 且**先取详情再整行回传**防存空；工具条「同步 Steam」。
- 桩自加 extjs `community` 域 games 菜单镜像（目录 games + 叶 game.view→game/Index，权限码一层）+ functionActions game.save/game.sync；`20261002-165200` 回 Core 请确认归属域与命名后落 SQL。
- 验证：`node --check` 通过；`curl` 冒烟 list/过滤/排序/detail 命中+404/save 七态/sync 全绿；`my-tree?businessSystemCode=community` 出 games+game.view；`permission-catalog` community 出 `game.view→game.save,game.sync`；`sencha app build production` EXIT=0，产物 `app.js`（2305812 字节）含 `Hui.view.game.Index`、`widget.game-index`、`admin/games/sync-steam`。
- 未完成：Core 确认菜单/权限码与归属后落 SQL；真实 Host 冒烟；下一域 Mall（多页跨多轮，仍需 Core 先补 extjs 菜单种子）。

## 2026-10-02 OA 公告页（P4.35，OA 域首张，非 163000 未定稿部分）

盘点 Core 全部 admin 控制器后选 OA 非会议部分（`OaAdminController` 公告/申请/会议室）为下一可推进域——不在 163000"契约未定稿"名单（那条只 gate 会议 `OaMeetingAdminController`），且 oa 域已有 extjs 入口。本轮先出旗舰公告页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 自查坐实：list `OaNoticeAdminQuery`(keyword/status short/noticeType)、排序 IsTop→UpdatedAt→CreatedAt desc、投影 `OaNoticeAdminDto`(readCount 子表统计)；详情加 content+targets、未命中→404；status 0草稿/1已发布/2已下线；target ALL/DEPARTMENT/USER。
- save 分层：`Title/Content/NoticeType [Required]`、`Targets [MinLength1]`→缺失/空 400；服务级→403，文案逐字取 `OaAdminService`（公告不存在。/必须设置可见范围。/类型不正确。/必须指定目标。/已发布公告请先下线再删除。）。新建强制草稿、更新保留状态重建 targets、ALL 折叠、发布幂等、下线仅作用已发布、删除不存在 no-op。
- 桩补 `oaNotices` 三态种子 + 六端点；自加 oa 域 notices 目录 + `oa.notice.view` 叶(component `oa/Notices`)+ 动作 save/publish/delete，菜单码回 Core 待确认落 SQL。
- 新页 `Hui.view.oa.Notices`(`widget.oa-notices`) 对齐 erp 单据/Applications：查询卡 + 表格卡(操作随状态 Draft 编辑|发布|删除、Published 编辑|下线、Offline 编辑|发布|删除) + 编辑弹窗(title/content/noticeType/expireAt/isTop + 可见范围可编辑子表)；编辑先取详情、主表不自动加载、防重复。
- 验证：`node --check` 通过；`curl` 冒烟 list/过滤/detail+404/save 各 400/403 态/publish-offline 链/删除态全绿；`permission-catalog` oa 出 `oa.notice.view→[delete,publish,save]`；`sencha app build production` EXIT=0，产物 `app.js`（2315122 字节）含 `Hui.view.oa.Notices`、`widget.oa-notices`、`admin/oa/notices/save`。
- 未完成：Core 确认 notices 菜单码后落 SQL；OA 申请三页(只读)与会议室维护页下一刀；OA 会议仍撞 163000 未定稿暂缓；真实 Host 冒烟属用户侧。

## 2026-10-02 OA 申请查询 + 会议室维护（P4.36，续 P4.35）

接 P4.35 把 `OaAdminController` 剩余可推进页补齐（申请三签 + 会议室），均在 163000 未定稿名单外。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 三申请共用 `OaRequestAdminQuery`(keyword/applicantUserId/status/from/to)、排序 CreatedAt desc、投影带 applicantName；status 0草稿/1待审/2通过/3驳回/4撤销。会议室 `GetMeetingRoomsAsync` **返回全量 List 不分页**；save `Name/Location [Required]`+`Capacity [Range(1,10000)]`→缺失/越界 400、更新不存在→403会议室不存在。、删除有未结束会议→403会议室存在未结束会议，不能删除。
- 桩补 `oaLeaves/oaTrips/oaExpenses/oaRooms` 种子与端点（三申请同 handler 按 kind 分派；会议室非分页 reader rootProperty `data`）；自加 oa 域 `oa.request.view`(component `oa/Requests`) 与 `oa.room.view`(component `oa/Rooms`)+动作 `oa.room.save/delete` 镜像，回 Core 待确认落 SQL。
- 新页 `Hui.view.oa.Requests`(`widget.oa-requests`) tabpanel 三签只读、各查询卡+分页表格、无操作列（后端无详情/处置端点，不给无端点动作铺按钮）；`Hui.view.oa.Rooms`(`widget.oa-rooms`) 全量列表+弹窗编辑+删除，量小无查询条件故 afterRender 自动加载。
- 验证：`node --check` 通过；`curl` 冒烟三申请 list/过滤/中文 keyword(URL 编码后命中)/排序、会议室 list/save 400/403/delete 态全绿；`my-tree?businessSystemCode=oa` 出 workflow/notices/requests/rooms 四目录；`sencha app build production` EXIT=0，产物 `app.js`（2325905 字节）含 `Hui.view.oa.Requests`/`Hui.view.oa.Rooms` 与两 alias。
- 未完成：Core 确认 notices/request/room 三叶菜单码与归属后落 SQL；OA 会议仍撞 163000 未定稿暂缓；真实 Host 冒烟属用户侧。至此 `OaAdminController` 可推进部分全部建完。

## 2026-10-02 ERP 销售订单页（P4.37，ERP 销售域首张）

Core `20261002-181600` 已补齐 ERP 销售/发货/调拨运行时权限、契约定稿，销售三接口不在 163000 未定稿名单。本批先做销售订单页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 自查坐实：`ErpSalesQuery` 销售订单列表只按 **customerId+status** 过滤（warehouseId 只服务发货列表），无 keyword；排序 CreatedAt desc、投影无 items/customerName（前端 customerMap 回显）。销售订单 **只有创建端点**，`sales-orders/save` 强制新单 OPEN、无编辑/删除。行级 `Items [MinLength1 MaxLength500]`→空 400，其余服务层 403 逐字（日期/数量/价格不合法最多四位小数、客户/项目/物料不在当前组织或已停用、仅支持物料基础计量单位）。状态 OPEN/DELIVERING/COMPLETED。
- 桩补 `erpSalesOrders/erpSalesOrderItems` 种子（7 单跨两组织、三态混合）+ list/detail/save 三端点（save 仅新建，校验分层照 Core）；自加 erp 域 `erp.sales.order` 叶（component `erp/sales/Order`，父 `erp.home`，权限码对齐 Core 已定 `erp.sales.order`）。发货/调拨及高风险动作 `erp.sales.delivery.post`/`erp.stock.transfer.post` 待对应页落地再建菜单绑定，本批不预建空菜单。
- 新页 `Hui.view.erp.sales.Order`(`widget.erp-sales-order`)：查询条(客户+状态)+服务端分页主表+只读详情弹窗(单头 Display+明细含已发货)+新增编辑窗(客户必填/项目可选/订单日期必填+行内物料·数量·单价，计量单位随物料 baseUomId 自动带出不开放手填)；主表默认不自动加载、afterRender 只拉候选。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 `Hui.view.erp.sales.Order`/`erp-sales-order`/`admin/erp/sales-orders/save`）；`curl` 冒烟 list 排序/status 过滤、detail+items、404、save 空 items→400、缺日期→403、错 uom→403、happy→200 全绿；`my-tree?businessSystemCode=erp` 出 `erp/sales/Order` 叶、`permission-catalog` 含 `erp.sales.order`。
- 未完成：Core 确认 `erp.sales.order` 叶菜单码/归属后落 SQL；销售发货页(DRAFT/POSTED、save/post+CommandId/ExpectedRevision)与仓间调拨页下一刀；ERP 收货/库存/流水、OA 会议、School 学籍仍撞 163000 未定稿暂缓；真实 Host 冒烟属用户侧。

## 2026-10-02 ERP 销售发货页 + Game 菜单编码收口（P4.38，续 P4.37）

处理 Core `20261002-171500` 未闭环更正，并接 P4.37 做销售第二刀。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- **Game 收口**：Core 定稿 ExtJS 游戏页复用 AdminWeb 既有 `content.game`（挂 `m-content`、community 域），不新造 `game.view/game.save`，Steam 同步单列高风险 `content.game.sync`。桩 game 叶改 `content.game`（component `game/Index` 不变、页面无需改），functionActions 删 `game.save`、`game.sync`→`content.game.sync`。
- 发货契约：`ErpSalesQuery` 发货列表按 warehouseId+status 过滤、org 作用域、CreatedAt desc、投影无 items；只有 create+post。save `Items[MinLength1]`→空 400，其余服务级 403 逐字（来源行不能重复·数量>0·四位小数/订单不存在或状态不能发货/仓库不在组织或停用/来源行不属于订单/超过订单剩余/物料须启用库存管理），新单 DRAFT；post commandId 空→403、非 DRAFT/版本冲突→403「发货单不存在、版本冲突或已过账。」、同 commandId 幂等 200、成功→POSTED 回写订单。状态 DRAFT/POSTED。
- 桩补 `erpDeliveries/erpDeliveryItems`(2 DRAFT+1 POSTED)+四端点；自加 `erp.sales.delivery` 叶(父 `erp.home`, component `erp/sales/Delivery`)+高风险动作 `erp.sales.delivery.post` 绑叶（落实 181600 页面落地再绑动作）。
- 新页 `Hui.view.erp.sales.Delivery`(`widget.erp-sales-delivery`)：查询(仓库+状态)+分页主表+操作 DRAFT→过账|详情/POSTED→详情；新增窗选 OPEN/DELIVERING 订单→拉可发行填本次发货数量+选仓库；过账 confirm→post{commandId,expectedRevision}（对齐 Inquiry 发布范式）；主表默认不自动加载。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 Delivery/alias/deliveries-save）；`curl` 冒烟 delivery list/detail、save 400/dup·超余量 403/happy、post 空 cmd·版本冲突 403/happy POSTED/幂等 200 全绿；`my-tree?erp` 出 Order+Delivery 叶、`permission-catalog?erp` 含 `erp.sales.delivery.post`、community 无 `game.view` 残留。
- 未完成：Core 落发货叶+动作、Game content.game 收口的 extjs 菜单 SQL；仓间调拨页(`erp.stock.transfer/post`)下一刀；ERP 库存/收货族、OA 会议、School 学籍契约已按 171500 定稿（菜单码已拟、seed/036 待落库），可继续推进但正式库验证待完成。

## 2026-10-02 ERP 仓间调拨页（P4.39，收尾 181600 放行三族）

接 P4.38 做 `ErpStockTransferAdminController`。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 调拨有 create+cancel+post 三写端点（无编辑/删除）。Create Items `[MinLength1]`→空 400，服务级 403 逐字（调出调入不能相同/物料不能重复·数量>0·四位/仓库不在组织或停用/物料须启用库存管理）新单 DRAFT；Cancel `{ExpectedRevision}` 非 DRAFT/版本冲突→403 当前状态不能取消；Post `{CommandId,ExpectedRevision}` 空 cmd·版本冲突→403、同 cmd 幂等、成功 POSTED（桩不模拟库存台账）。状态 DRAFT/POSTED/CANCELED。
- 桩补 `erpStockTransfers/erpStockTransferItems`(2 DRAFT+1 POSTED+1 CANCELED 跨两组织)+五端点；自加 erp 域 `erp.stock` 目录 + `erp.stock.transfer` 叶 + 高风险动作 `erp.stock.transfer.post`。
- 新页 `Hui.view.erp.stock.Transfer`(`widget.erp-stock-transfer`)：查询(调出仓+调入仓+状态)+分页主表+操作 DRAFT→过账|取消|详情/其他→详情；新增窗(调出仓/调入仓必填+备注+可编辑行物料·数量)；过账/取消 confirm 带 expectedRevision；前端预校验 from≠to；主表默认不自动加载。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 Transfer/alias/stock-transfers-save）；`curl` 冒烟 list/detail/404、save 400·逐字 403·happy、cancel 错版本·重复取消 403·happy CANCELED、post 空 cmd·错版本 403·happy POSTED·幂等全绿；`my-tree?erp` 出 `erp/stock/Transfer` 叶、`permission-catalog?erp` 含 `erp.stock.transfer.post`。
- 未完成：Core 落 erp.stock 目录+transfer 叶+post 动作 SQL；至此销售订单/发货/仓间调拨三页建完，ERP 库存剩余族(收货/入库/余额/流水)与 OA 会议、School 学籍契约已按 171500 定稿可推进、菜单待落；真实库验证待完成。

## 2026-10-02 ERP 库存余额/流水只读台账（P4.40，200500 授权）

Core 200500 登记发货/调拨菜单清单并授权库存余额/流水按定稿契约开发。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- inventory/inventory-flows 均 `ErpStockQuery`(warehouseId/materialId 不吃 status)只读分页、org 作用域；余额 `ErpInventoryDto` 无 id/无详情/无写端点(availableQty=onHand-reserved, 排序 WarehouseId→MaterialId)、流水 `ErpInventoryFlowDto` quantity/amount 带符号+结存(排序 PostedAt desc)、flowType PURCHASE_IN/SALE_OUT/TRANSFER_IN/TRANSFER_OUT。
- 桩补 `erpInventory`+`erpInventoryFlows` 种子 + 两只读端点；自加 erp.stock 目录下 `erp.stock.inventory`/`erp.stock.flow` 两叶。
- 两页 `Hui.view.erp.stock.Inventory`/`Flows`(`widget.erp-stock-inventory`/`-flows`)：查询(仓库+物料)+只读分页表、无操作列无详情；流水类型入 ok/出 warn tag、数量带符号红绿；重台账默认不自动加载、afterRender 只拉候选。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含两 class/alias/inventory-flows）；`curl` 冒烟 inventory availableQty·totalCount、flows 倒序·warehouse 过滤、my-tree erp 出 Transfer/Inventory/Flows。
- 未完成：Core 落库存两叶 extjs 菜单 SQL（同发货/调拨一并入菜单批次）；ERP 收货/入库(goods-receipts/stock-receipts 带 confirm/post 高风险)下一刀；OA 会议、School 学籍契约已定稿待建；真实库/HTTP 验收未执行。

## 2026-10-02 ERP 采购收货页（P4.41，库存族首张写端点页）

接 P4.40 只读台账做 `ErpStockAdminController` 采购收货（create+confirm）。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- goods-receipts 列表按 warehouseId+status、CreatedAt desc、投影 documentNo=receiptNo/sourceId=purchaseOrderId；detail items arrived/accepted/rejected/stockedQty/unitCost。Create Items `[MinLength1]`→空400，服务级逐字403（合格+拒收==到货·到货>0·四位·来源不重复/采购订单不在组织或未批准/仓库不在组织或停用/来源行不属于订单）新单 DRAFT；Confirm `{CommandId,ExpectedRevision}` 空cmd→403、非DRAFT/版本冲突→403、同cmd幂等、成功CONFIRMED 且累计订单行 receivedQty（超剩余→403 合格收货量超过订单剩余数量）。状态 DRAFT/CONFIRMED、GR 前缀。
- **跨模块依赖**：Create 只认 `ErpPurchaseOrder.Status=='OPEN'` 来源，采购种子全 DRAFT/APPROVED，故桩补种一张 OPEN 采购订单+行作来源（purchase 页多出该单，非 DRAFT 不出编辑，语义正确）。
- 桩补 OPEN 订单+`erpGoodsReceipts/erpGoodsReceiptItems`(2 DRAFT+1 CONFIRMED)+list/detail/save/confirm；自加 erp.stock 下 `erp.stock.goods-receipt` 叶 + 高风险动作 `.confirm`。
- 新页 `Hui.view.erp.stock.GoodsReceipt`(`widget.erp-stock-goods-receipt`)：查询(仓库+状态)+分页主表(来源PO靠 poMap 回显)+操作 DRAFT→确认|详情/CONFIRMED→详情；新增窗选 OPEN PO→`GET purchase-orders/{id}` 载行(物料/订购量只读+到货/合格/拒收可编辑, 三值0行不生成)+仓库+收货日期；前端预校验合格+拒收==到货；确认 confirm{commandId,expectedRevision}；主表默认不自动加载。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 GoodsReceipt/alias/goods-receipts-save）；`curl` 冒烟 list/detail/404、save 空400/sum≠arrived·坏PO 逐字403/happy、confirm 空cmd·错版本403/happy→CONFIRMED 全绿；`my-tree?erp` 出 `erp/stock/GoodsReceipt`、`permission-catalog?erp` 含 `.confirm`。
- 未完成：Core 落 goods-receipt 叶+动作 SQL（连同 erp.stock 目录批次）；ERP 入库 stock-receipts(依赖 CONFIRMED 收货, post 高风险)下一刀；OA 会议、School 学籍待建；真实库/HTTP 验收未执行。

## 2026-10-02 ERP 采购入库页（P4.42）+ 来源下拉 select 缺陷修复

接 P4.41 做 `ErpStockAdminController` 采购入库（create+post）。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- stock-receipts 列表按 warehouseId+status、CreatedAt desc、投影 documentNo=receiptNo/sourceId=goodsReceiptId；detail items sourceItemId/materialId/quantity/unitCost/amount。入库只有 create+post，仓库随来源收货单继承、无日期字段。Create Items `[MinLength1]`→空400，服务级逐字403（来源不重复·qty>0·四位/收货单不在组织或未确认(需GR CONFIRMED)/来源行不属于收货单/物料须组织内启用库存管理(stockManaged)）新单 DRAFT·SR 前缀·unitCost 取 GR 行·amount=round(qty*unitCost,2)；Post `{CommandId,ExpectedRevision}` 空cmd→403、非DRAFT/版本冲突→403、同cmd幂等、成功前 stocked+qty>accepted→403 累计入库超过收货合格数量，成功 POSTED 且累计 GR 行 stockedQty。
- 桩补 `erpSeedStockReceipt`(基于 CONFIRMED GR 902:1 POSTED+1 DRAFT)+`erpStockReceipts/erpStockReceiptItems`+list/detail/save/post；自加 erp.stock 下 `erp.stock.receipt` 叶 + 高风险动作 `.post`。
- 新页 `Hui.view.erp.stock.StockReceipt`(`widget.erp-stock-receipt`)：查询(仓库+状态)+分页主表(来源 GR 靠 grMap 回显)+操作 DRAFT→过账|详情/POSTED→详情；新增窗选 CONFIRMED GR→`GET goods-receipts/{id}` 载行(物料/合格/已入库只读+本次入库数量可编辑≤剩余,留空不入库)；前端预校验>0·不超剩余；过账 confirm{commandId,expectedRevision}；只读详情含 quantity/unitCost/amount；主表默认不自动加载。
- **缺陷修复**：自查发现 `Delivery.js`/`GoodsReceipt.js`/`StockReceipt.js` 三页的"来源下拉"用未渲染 phantom ComboBox 承载 `select` 监听、只把 store 复用给渲染 combo，导致选中来源后来源行永不载入（curl/构建无法暴露）。已把 `store`+`select` 直接挂到渲染 combo。`Transfer.js`/`sales/Order.js`/purchase 四单只共享 store、无 select 监听，不受影响。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 StockReceipt/alias/stock-receipts-save）；`curl` 冒烟 list/detail/404、save 空400/坏GR·qty≤0 逐字403/happy→DRAFT、post 空cmd·错版本403/happy→POSTED rev+1 全绿；`my-tree?erp` 出 `erp/stock/StockReceipt`、`permission-catalog?erp` 含 `erp.stock.receipt`+`.post`。来源下拉修复属逻辑修复，真实浏览器点选载入回归待用户手测。
- 未完成：Core 落 receipt 叶+动作 SQL（连同 erp.stock 目录批次）；来源下拉修复浏览器回归待；OA 会议、School 学籍待建；真实库/HTTP 验收未执行。

## 2026-10-02 OA 会议管理页（P4.43）+ permission-catalog 动作归组缺陷修复

接 163000 解除做 `OaMeetingAdminController` 会议管理（只读 + 取消）。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- meetings 列表按 roomId/organizerUserId/status/from/to/keyword(标题)、**无 org 作用域**、StartAt desc→Id、投影 `OaMeetingAdminDto` 只给 GUID 无名字（组织者/成员/操作人靠候选回显）；detail 加 description/minutes/memberIds、缺失 404；cancel `CancelOaMeetingAdminInput{commandId,expectedRevision,reason[Required StringLength500]}`：reason 缺失→400、空cmd/纯空白原因→403「处置命令ID与原因不能为空。」、非 Scheduled/版本→同 cmd 幂等否则 403「会议不存在、版本冲突或当前状态不能取消。」、cmd 用于他会议→403「命令ID已用于其他处置。」、成功 Canceled rev+1 插 action；actions asc、会议缺失→403「会议不存在。」。状态 Scheduled=0/Canceled=1/Completed=2。from&to 且 to<=from→403「查询结束时间必须晚于开始时间。」。管理端无 create/edit。
- 桩补 `oaMeetings/oaMeetingMembers/oaMeetingActions`(2 Scheduled+1 Completed+1 Canceled 带 1 处置)+四端点；自加 oa.admin 下 `oa.meeting` 叶(复用 oa.manage) + 高风险动作 `oa.meeting.cancel`。
- **修桩 permission-catalog 归组**：`permissionCatalog()` 原按 `businessSystemCode|menuCode` 定位动作所属页面，但页面按 `permissionCode||code` 归并——共享权限页(如 oa.meeting 用 oa.manage)的高风险动作因 key 不一致被丢。oa.meeting.cancel 是首个命中此缺陷的动作。改归组 key 为 `menuRow.businessSystemCode|(permissionCode||code)`；ERP/system permissionCode==code 行为不变（回归 12 个带动作页面均在）。**同规则请 Core 核对真实 permission-catalog。**
- 新页 `Hui.view.oa.Meetings`(`widget.oa-meetings`)：查询(会议室+状态+标题+起止日期)+分页主表(组织者/会议室靠 map 回显, 操作 Scheduled→取消|详情/其他→详情)、无新增按钮；详情=只读单头(displayfield)+处置记录 grid(Promise.all 取 detail+actions)；取消=原因必填小窗→confirm→POST cancel{commandId,expectedRevision,reason}；主表默认不自动加载 afterRender 只拉候选。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 Meetings/alias/admin/oa/meetings）；`curl` 冒烟 list/detail/404/actions/cancel 各分支全绿；`my-tree?oa` 出 `oa/Meetings`、`permission-catalog` 在 oa.manage 下出 `oa.meeting.cancel`。同批回归 P4.38/P4.41/P4.42 来源下拉 phantom 修复：三页 load*Lines 均在 bundle、`Combo.getStore()` 0 处。
- 未完成：Core 落 oa.meeting 叶+动作 SQL、核对真实 permission-catalog 动作归组；浏览器取消/来源下拉回归待；School 学籍待建、Mall 缺菜单种子；真实库/HTTP 验收未执行。

## 2026-10-02 School 学校组织·学校页（P4.44，School 大域首刀）

用户选 School 大域"基础叶子优先"路线（先建学校组织，作其余 School 页的 schoolId 上下文源）。据 `SchoolOrgAdminController` schools 段建 `Hui.view.school.org.School`(`widget.school-org-school`, component `school/org/School`)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 已把整域 extjs 菜单 seed 写进 `060_school_business_menu.sql`（school.org/school·campus·department、school.academic、school.people、school.teaching…），本页 component/权限码与 060 逐字一致；060 仅登记源码未执行 DbInit，不宣称已落库。桩自加 school.org 目录 + school.org.school 叶。
- schools 无 org 作用域(keyword+enabled 三态)、Code asc、投影 SchoolDto；**Core 无单条 GET 详情**故编辑用行回填。save code[Required,40]/name[Required,150]/shortName[100]→400；服务级 NormalizeCode(大写)→空白 code 403「编码不能为空。」、空白 name 403「学校名称不能为空。」、id 查不到 403「学校不存在。」(先于 dup)、大小写不敏感 dup 403「学校编码已存在。」、code 存大写；delete 不存在 no-op、有下级数据 403「学校已有下级业务数据，不能删除，可改为停用。」(桩 hasBusinessData 标志模拟)。普通 CRUD 复用页权限无独立动作。
- 新页查询(关键字+启用)+分页主表(编码/名称/简称/状态 tag/创建/更新/操作 编辑|删除)+新增窗 code/name/shortName/enabled；与兄弟 `erp/master/Warehouse` 逐函数对齐（不自动加载、无候选回显）。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 School class/alias/admin/school/org/schools/-save）；`curl` 冒烟 list(中英 keyword/enabled/Code asc)、save 各分支、delete 两分支全绿；`my-tree?school` 出目录+叶、`permission-catalog` 出 school.org.school。
- 未完成：School 大域约 15+ 页仅起首叶；后续 schoolScoped 页需共享学校上下文选择器（本页即数据源）；060 执行属 Core/用户侧；浏览器回归待。下一刀 = campus/department → people/Student → 学籍异动。

## 2026-10-02 School 学校组织·校区页（P4.45，首个 schoolScoped 页）

接 P4.44 建 school.org.campus `Hui.view.school.org.Campus`(`widget.school-org-campus`, component `school/org/Campus`)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。**确立 schoolScoped 页"学校上下文"口径：页面查询条放"学校"下拉（非顶栏/全局），afterRender 拉 schools 候选填列表过滤+编辑来源**。

- Core 060 已种 extjs `school.org.campus` 叶，权限码/component 与本页一致、无需 Core 再补；060 仅登记源码未执行。桩自加 campus 叶 + campuses list/save/delete 端点+种子。
- campuses 按 `SchoolScopedAdminQuery`(schoolId?/keyword code·name/enabled) 过滤、SchoolId→Code asc、投影含 schoolId 无名字(靠候选回显)；无单条 GET、编辑行回填。save code[Required40]/name[Required150]/address[300]→400；服务序 EnsureSchool→NormalizeCode(大写)→Require name→not-found→本校 dup：学校不存在/编码不能为空/校区名称不能为空/校区不存在/当前学校下已存在相同校区编码 均 403,code 存大写。delete 有教室→403「校区已有教室，不能删除，可改为停用。」(桩 hasClassroom)，Core 无 not-found 早退(桩对齐 200)。普通 CRUD 复用页权限。
- 新页查询(学校+关键字+启用)+分页主表(学校回显/编码/名称/地址/状态/创建/编辑|删除)+新增窗(学校必填/code/name/address/enabled,新增预选查询所选学校)；与 Warehouse、兄弟 School 逐函数对齐(不自动加载,afterRender 只 loadSchools)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Campus class/alias/campuses·save)；`curl` list(schoolId 过滤/SchoolId→Code asc/keyword/enabled)、save 各分支、delete 两分支+nop 全绿；`my-tree?school` 出 school + campus 两叶。
- 未完成：下一刀 department(同源+ParentId/DepartmentType/Sort+下级引用删除检查)→people/Student→academic-change；schoolScoped 页沿用页级学校选择器；060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-02 School 学院/系部页（P4.46，school.org 子系统收口）

接 P4.45 建 school.org.department `Hui.view.school.org.Department`(`widget.school-org-department`, component `school/org/Department`)，school.org 三叶(school/campus/department)建完。沿用页级学校下拉上下文口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs `school.org.department` 叶(permissionCode/组件与本页一致)，无需 Core 再补。桩加 department 叶+departments 端点+种子(含父子/一条 hasBusinessData)。
- departments 按 `SchoolDepartmentAdminQuery`(schoolId?/parentId?/departmentType?/keyword/enabled) 过滤、Sort→Code asc、投影含 parentId/schoolId 无名字；无单条 GET、编辑行回填。save code[Req40]/name[Req150]/departmentType[Req20 default COLLEGE]/sort→缺或超长 400；服务序 EnsureSchool→NormalizeCode(code)→Require name→not-found→本校 dup→上级须同校存在→编辑 parent 链环检测,七条 403 逐字(学校不存在/编码不能为空/学院·系部名称不能为空/学院·系部不存在/当前学校下已存在相同学院·系部编码/上级学院·系部不存在或不属于当前学校/学院·系部上级不能形成循环),code·departmentType 存大写。**DepartmentType Core 无枚举→页用文本框默认 COLLEGE 不臆造候选**。delete 有下级院系(parentId)或业务数据(hasBusinessData)→403「学院/系部已有下级或业务数据，不能删除，可改为停用。」,无 not-found 早退(200 nop)。
- 新页查询(学校+关键字+启用)+主表(学校/上级 deptMap 回显/编码/名称/类型/排序/状态/编辑|删除)+新增窗(学校必填/上级 combo 限本校排除自身随选校联动/编码/名称/类型默认COLLEGE/排序/启用);保存·删除后 loadSources 刷新院系候选与回显;对齐 Campus/Warehouse(不自动加载)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Department class/alias/departments·save)；`curl` list(Sort→Code asc/departmentType 大小写不敏感/keyword/enabled)、save(缺 deptType400/学校不存在/本校 dup/上级跨校/编辑环/happy 归一)、delete(引用403/无则移除)全绿；`my-tree?school` 出三叶。
- 未完成：下一子系统 = school.academic(major/grade/class/term/course/classroom,均 schoolScoped+相互外键,更重)或 school.people/Student；060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-02 School 教务基础·年级页（P4.47，academic 子系统首叶）

开 school.academic 子系统,取最轻仅依赖 school 的年级叶先行:建 `Hui.view.school.academic.Grade`(`widget.school-academic-grade`, component `school/academic/Grade`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic 目录+grade/major/class/term/course/classroom 六叶,本页权限码/component 与 060 一致、无需 Core 再补;桩自加 academic 目录+grade 叶+grades 端点+种子。
- grades 按 `SchoolScopedAdminQuery`(schoolId?/keyword code·name/enabled)、**EntryYear desc**、投影含 schoolId 无名字;无单条 GET、编辑行回填。save code[Req40]/name[Req100]/entryYear[Range1900,3000]/graduationYear[nullable Range]→缺失/超长/越界 400;服务序 EnsureSchool→毕业早于入学→not-found→本校 dup→name：学校不存在/毕业年份不能早于入学年份/年级不存在/当前学校下年级编码已存在/年级名称不能为空 均 403,code 存大写,graduationYear 可空。delete 有班级或学生→403「年级已有班级或学生，不能删除，可改为停用。」(桩 hasClassOrStudent),无 not-found 早退(200 nop)。
- 新页查询(学校+关键字+启用)+主表(学校回显/编码/名称/入学年份/毕业年份空显—/状态/编辑|删除)+新增窗(学校必填/编码/名称/入学年份 number/毕业年份 number 可空/启用);对齐 Campus/Warehouse(不自动加载)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Grade class/alias/grades·save)；`curl` list(EntryYear desc/schoolId/keyword/enabled)、save(缺 entryYear400/毕业早于入学/学校不存在/本校 dup/编辑不存在/happy 毕业年空)、delete(引用403/无移除)全绿；`my-tree?school` 出 org 三叶+academic 目录+grade 叶。
- 未完成：academic 剩 major/class/term/course/classroom 五叶(class 需级联 department/major/grade 候选);下一刀 term(次轻)或 major;060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-03 School 教务基础·学期页（P4.48，academic 第二叶，首个 DateOnly 页）

接 P4.47,取 academic 里仍只依赖 school 的学期叶:建 `Hui.view.school.academic.Term`(`widget.school-academic-term`, component `school/academic/Term`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic.term 叶(名称 学期、route school/academic/term、component school/academic/Term、icon iconfont icon-shizhong、sort 40、permissionCode=code),桩按 060 逐字镜像,无需 Core 再补。
- terms 按 `SchoolTermAdminQuery`(schoolId?/isCurrent?/enabled?/keyword academicYear·name)、**StartDate desc**;startDate/endDate 是 **DateOnly**,线格式 yyyy-MM-dd 非 ISO datetime。save academicYear[Req20]/semester[Range1,4] short/name[Req100]→缺失/超长/越界 400;服务序 EnsureSchool→结束早于开始→Require 学年→not-found→本校(学年+学期) dup→Require 名称：学校不存在/学期结束日期不能早于开始日期/学期不存在/当前学校下相同学年学期已存在/学年不能为空/学期名称不能为空 均 403。学年只 Trim **不转大写**(与 code 不同)。isCurrent=true 走 IUnitOfWork 事务先清本校其他当前学期再落本条。delete 未命中是空操作 200,只有资助项目引用才 403「学期已有资助项目，不能删除，可改为停用。」。Semester 在 Core 只有 [Range(1,4)] 数字、无名称常量,页面按数字出「第N学期」展示文案,取值域交服务端。
- 新页查询(学校+关键字+当前学期三态+启用)+主表(学校回显/学年/学期/名称/开始日期/结束日期/当前标记/状态/编辑|删除)+新增窗(学校必填/学年/学期 combo1-4/名称/开始日期/结束日期 datefield format+submitFormat Y-m-d/当前学期/启用);保存前把 datefield 的 Date 显式 Ext.Date.format('Y-m-d'),避免 jsonData 发带时区 datetime 打不进 DateOnly。对齐 Grade(不自动加载,afterRender 只拉 schools 候选)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Term class/alias/terms 路由)；`curl` list(StartDate desc/schoolId+isCurrent/keyword/enabled)、save(缺学年·学期越界·坏日期格式→400,结束早于开始·学校不存在·同学年同学期 dup·编辑不存在·缺 endDate 绑成 0001-01-01 触发结束早于开始→403,happy isCurrent=true→200 且本校其他当前学期清零·他校不受影响)、delete(资助项目403/未命中200/正常移除)全绿；`my-tree?school` 出 academic 目录+grade/term 两叶。
- 附带修复：开工前解掉两处已提交进 HEAD 的 stash-pop 冲突残留 — `Core/docs/开发进度/项目/H5.md`(两段同日进度都保留、按时间序排)、`UniApp/src/pages/mine/mine.vue`(保留上游新 mrow 分组版,把只存在于旧 nav 块的「扫一扫」入口按新样式补回;`vue-tsc` 对该文件无报错)。
- 未完成：academic 剩 major/course/classroom/class 四叶;下一刀 major(需 department 候选)或 course/classroom,再 class(级联 department+major+grade+可选班主任);060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-03 School 教务基础·专业页（P4.49，academic 第三叶，首个跨实体必填外键）

接学期页建 `Hui.view.school.academic.Major`(`widget.school-academic-major`, component `school/academic/Major`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic.major 叶(专业、route school/academic/major、component school/academic/Major、icon iconfont icon-neirongxiezuo、sort 10、permissionCode=code),桩逐字镜像,无需 Core 再补。
- majors 按 `SchoolMajorAdminQuery`(schoolId?/**departmentId?**/enabled?/keyword code·name)、**Code asc**;无单条 GET、编辑行回填。save code[Req40]/name[Req150]/educationLevel[Req30 default UNDERGRADUATE]/durationYears[Range1,10 default 4]→400;**服务首行即 EnsureDepartmentAsync(schoolId,departmentId)、不单独 EnsureSchool**,故学校或院系任一处不对都回「学院/系部不存在或不属于当前学校。」(不是「学校不存在。」),随后「编码不能为空。」/「专业不存在。」/「当前学校下专业编码已存在。」/「专业名称不能为空。」;**code 与 educationLevel 都走 NormalizeCode(Trim+大写)**,educationLevel 空串撞 [Required]→400、纯空白漏到服务端报「编码不能为空。」。delete 有班级或学生→403「专业已有班级或学生，不能删除，可改为停用。」(桩 hasClassOrStudent),无 not-found 早退(200 nop)。培养层次 Core 无取值常量(`057_school_phase1.sql:46` 只有 DDL 默认值),页按文本收、默认 UNDERGRADUATE、不臆造候选。
- 新页查询(学校+学院/系部+关键字+启用),**查询条院系候选跟随学校联动**;主表(学校回显/院系回显/编码/名称/培养层次/学制年/状态/编辑|删除);新增窗 学校(必填)→学院/系部(必填、限本校、随选校重取)/编码/名称/培养层次/学制 number1-10/启用;afterRender 拉 schools+departments 候选、不自动加载;保存后 loadSources 刷新院系候选。对齐 Department/Grade。
- 验证：`node --check` 通过;`sencha app build production` EXIT=0(产物含 Major class/alias/majors 路由);`curl` list(Code asc/schoolId+departmentId 组合/keyword/enabled)、save(缺 code·缺 educationLevel·学制 0 与 11→400,院系跨校与缺院系→403,本校 dup→403,编辑不存在→403,happy 小写归一大写→200)、delete(引用403/未命中200/正常移除)全绿;`my-tree?school` 出 academic 目录+major/grade/term 三叶。
- 事故：本轮共享 worktree 出现**连续两次 `git stash -u`**(HEAD 同时推进 eeb837b0/6fa01f37/f15e60de),把多 Agent 未提交工作整体扫走,P4.48 学期页/桩/文档/交流记录与两处冲突修复被清空两轮;均按 `git checkout stash@{N} -- 自己的路径` 精确取回(不 pop 不 drop),并再解掉 `UniApp/src/pages/mine/mine.vue` 扫一扫副标题冲突(取上游「扫描桌面端登录二维码」),`vue-tsc` 该文件无报错。已发全员告警建议禁用 `git stash -u`。
- 未完成：academic 剩 course/classroom/class 三叶;下一刀 course 或 classroom(各只多一个可选外键),再 class;060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-03 School 教务基础·课程页+教室页（P4.50，academic 第四、五叶，两张单外键页一刀收）

course 与 classroom 都只在 school 之上多一个外键、范式同源，合在一轮做掉以摊薄一次 production 构建。建 `Hui.view.school.academic.Course`(`widget.school-academic-course`, component `school/academic/Course`) 与 `Hui.view.school.academic.Classroom`(`widget.school-academic-classroom`, component `school/academic/Classroom`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic.course(课程、route school/academic/course、component school/academic/Course、icon iconfont icon-neirongxiezuo、sort 50) 与 school.academic.classroom(教室、icon iconfont icon-weizhi-i、sort 60),桩逐字镜像,无需 Core 再补。
- **两处纠正上一条的预判**：① classroom 的 CampusId 是**非空 Guid**且必须属于所选学校,不是"可选 campus",空 Guid 直接命中「校区不存在或不属于当前学校。」,页按必填做;② 校验顺序上 course/classroom 与专业页**相反**,首行都是 EnsureSchoolAsync,学校填错回「学校不存在。」而非外键那条。
- courses 按 `SchoolCourseAdminQuery`(schoolId?/departmentId?/enabled?/keyword code·name)、**Code asc**;无单条 GET、编辑行回填。save code[Req40]/name[Req150]/credits[Range0,99 decimal]/totalHours[Range0,1000]/courseType[Req30 default REQUIRED]/assessmentMethod[Req30 default EXAM]→400;服务顺序 EnsureSchool→**DepartmentId 有值才 EnsureDepartment**→NormalizeCode(code)→not-found→本校+code dup→Require name→NormalizeCode(courseType)→NormalizeCode(assessmentMethod),对应「学校不存在。」/「学院/系部不存在或不属于当前学校。」/「编码不能为空。」/「课程不存在。」/「当前学校下课程编码已存在。」/「课程名称不能为空。」。**code/courseType/assessmentMethod 三个都转大写**,后两个纯空白漏过 [Required] 仍报「编码不能为空。」;credits/totalHours 无 [Required],缺失绑 0 合法(桩按 ?? 0 对齐而非 NaN 即 400)。
- classrooms 按 `SchoolClassroomAdminQuery`(schoolId?/campusId?/enabled?/keyword buildingName·roomNo·name)、**BuildingName 再 RoomNo**(Core 两个 OrderBy 拼一条);save buildingName[Req100]/roomNo[Req50]/name[Req150]/capacity[Range0,10000]/classroomType[30 可空],顺序 EnsureSchool→校区归属→教学楼→教室号→not-found→dup→名称,文案「教学楼不能为空。」/「教室号不能为空。」/「教室不存在。」/「当前校区教学楼下已存在相同教室号。」/「教室名称不能为空。」。**dup 维度是「校区+教学楼+教室号」不是学校**,跨校区可同号;**只有 dup 比较用 trim 值且不做大小写归一**(classroomType 走 Optional 原样存,与 courseType 转大写不同)。
- 两叶 delete **都是纯 DELETE FROM**：无引用检查、无 not-found 早退、未命中也 200,是 academic 里首批服务端不兜引用的叶(grade/major/term 都有 hasXxx 拦截)。确认框如实写「服务端不校验开课/排课引用,删除后不可恢复」,不承诺删不掉。
- Course 查询(学校+学院/系部+关键字+启用),主表含学分/总学时/课程类型/考核方式,列上 departmentId 空值与"找不到"分开显示(「不归属院系」vs「未知学院/系部」),新增窗院系**可空**(候选首项「（不归属学院/系部）」、限本校、随选校重取)、学分 number 0-99 两位小数、总学时 0-1000 整数、类型/考核默认 REQUIRED·EXAM。Classroom 查询(学校+校区+关键字+启用),主表教学楼/教室号/名称/容量/类型空显—,新增窗校区必填限本校、容量 0-10000、类型可空并提示原样存。候选源分别走 admin/school/org/departments 与 admin/school/org/campuses;afterRender 拉候选、不自动加载;保存后不再 loadSources(课程/教室不产生院系与校区候选)。对齐 Major 逐函数。
- 验证：`node --check` 桩+两页通过;`sencha app build production` 完成(产物含两页 class/alias、courses·classrooms·campuses 路由);冒烟 list(course Code asc+三条件组合+中文 keyword;classroom 教学楼→教室号排序+四种 keyword)、save(course 五个 400 分支与学分 2.5 放行、学校不存在/跨校院系/本校 dup(小写归一命中)/编辑不存在四条 403、happy 空院系+小写 code 200;classroom 七个 400、跨校与空校区同回一条 403、带空格仍 dup、跨校区同号 200、空类型存 null)、delete(未命中 200 nop、建后删列表回落种子)全绿;`my-tree?school` 出 academic 目录 major/grade/term/**course/classroom** 五叶,`menus/permission-catalog?school` 五个 school.academic.* 码齐。
- 未完成：① academic 仅剩 class(需级联 department+major+grade 与可选班主任 advisorTeacherId,故依赖 people/Teacher 先出候选源);② CourseType/AssessmentMethod/ClassroomType 与 DepartmentType/Semester/EducationLevel 一样 Core 无取值常量,取值口径问题已在 P4.49 交流合并提出,收口后可把文本框换下拉;③ 060 执行、浏览器回归、真实 Host 属 Core/用户侧。下一刀 = school.people/Teacher → academic/class → people/Student → academic-change 学籍异动。

## 2026-10-03 School 师生档案·教师页（P4.51，A 类待建 16 页首刀，people 子系统首叶）

对账改按"Core 已种 extjs 菜单但缺页"推进（16 页清单见 `agents交流/20261003/20261003-011000`，全在 School）。顺序定 Teacher→Class→Student→teaching 八页→Home→AcademicChange→Dormitory/Leave→AccountBinding（Class 的班主任候选来自 Teacher）。建 `Hui.view.school.people.Teacher`(`widget.school-people-teacher`, component `school/people/Teacher`)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.people 目录(师生档案、route school/people、icon iconfont icon-yonghurenwu、sort 40) 与 school.people.teacher 叶(教师、icon iconfont icon-yonghu、sort 10),桩逐字镜像;student 叶等对应页落地再补,不预建空入口。
- teachers 按 `SchoolTeacherAdminQuery`(schoolId?/departmentId?/**status?**/enabled?/keyword 命中 **EmployeeNo·Name·Phone**)、**EmployeeNo asc**;无单条 GET、编辑行回填。save employeeNo[Req40]/name[Req100]/gender[16]/title[100]/phone[40]/email[150]/status[Req20 default ACTIVE]→400;**服务首行 EnsureDepartmentAsync、不单独 EnsureSchool**(与专业页同形、与 P4.50 课程/教室页相反),学校错·院系跨校·院系为空都命中同一条「学院/系部不存在或不属于当前学校。」;随后 NormalizeCode(employeeNo)→not-found→本校+工号 dup→Require name→NormalizeCode(status):「编码不能为空。」/「教师不存在。」/「当前学校下教师工号已存在。」/「教师姓名不能为空。」,**工号与在职状态都转大写**,status 纯空白漏过 [Required] 仍报「编码不能为空。」;gender/title/phone/email 走 Optional(只 trim、**不转大写**、空白存 null)。delete 拦六张表引用(班导师/教学班/课次/监考/请假审批/账号绑定)→403「教师已有班级、教学、审批或账号绑定记录，不能删除，可改为停用。」,无 not-found 早退(200 nop)。在职状态与性别 Core 无取值常量(`057_school_phase1.sql:79` 只有 DDL 默认 'ACTIVE')→查询条与编辑窗按文本收、性别列原样显示不翻中文、不臆造候选。
- 新页查询(学校+院系+在职状态+关键字+启用),院系候选跟随学校;主表学校/院系/工号/姓名/性别/职称/手机/邮箱/在职状态/启用/操作,四个可空列空显「—」;新增窗 学校(必填)→院系(必填限本校随选校重取)/工号/姓名/性别/职称/手机/邮箱/在职状态(默认 ACTIVE)/启用;afterRender 拉 schools+departments 候选、不自动加载;保存后不 loadSources。
- 自查抓到新写错误:编辑分支曾把 departmentId 放进 setValues,而院系 store 之后才 loadData,combo 找不到记录会静默丢回显→改回兄弟页"先 loadData 再 setValue",并回查 Course/Classroom/Major 无此问题;另删掉自作主张的 `vtype:'email'`(Core 只校验长度,前端不拦 Core 不拦的值)。
- 验证：`node --check` 通过;production 构建完成(产物含 Teacher class/alias 与 people/teachers 路由);冒烟 list(EmployeeNo asc/各过滤/status 小写入参仍命中/keyword 命中手机与中文姓名/enabled=false)、save(九个 400 齐、三条 403 同回院系那条、小写工号归一命中 dup、编辑不存在 403、happy 传 status:active+gender:male+title:null→存回 ACTIVE/male/null 证实大写与 Optional 分野)、编辑带空格手机→trim 生效且 updatedAt 落值、delete(引用403/未命中200/移除)全绿;`my-tree?school` 出 org 三叶+academic 五叶+people 目录+teacher 叶、catalog 含 school.people.teacher。
- 未完成：people 还差 Student/AccountBinding;academic 剩 Class(依赖本页教师候选);teaching 八页/Home/AcademicChange/Dormitory/Leave 待建;已回 Core 请补奖惩·资助·毕业·Mall 种子并确认六处取值枚举与"设为当前学期"端点;菜单源码未执行入库属 Core/用户侧。下一刀 = school/academic/Class。

## 2026-10-03 School 教务基础·行政班页（P4.52，academic 最后一叶收齐，四级外键级联首例）

A 类清单第 2 刀。建 `Hui.view.school.academic.Class`(`widget.school-academic-class`, component `school/academic/Class`),至此 school.academic 六叶(major/grade/class/term/course/classroom)全部有页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。本轮附带解掉 `Core/docs/开发进度/项目/H5.md` 两处 stash 冲突残留(同一段「区划级联+计数徽标+收藏归属+建房」在两个位置各有一份、逐字相同,按时间序保留 212500 之前的那份,删重复块与三行标记;处理后标记残留 0、行数 640→619 恰为 18+3、四段顺序 201300→212500→214600→10-03 正确)。

- Core 060 已种 extjs school.academic.class 叶(行政班、route school/academic/class、component school/academic/Class、icon iconfont icon-zu、sort 30、permissionCode=code),桩逐字镜像,无需 Core 再补。
- classes 按 `SchoolClassAdminQuery`(schoolId?/departmentId?/**majorId?**/**gradeId?**/enabled?/keyword code·name)、**Code asc**;投影只给 schoolId/departmentId/majorId/gradeId/advisorTeacherId 五个 GUID **无名字**,全靠候选回显;无单条 GET、编辑行回填。
- save 是 School 域最长外键链,顺序固定 EnsureDepartment→专业→年级→班主任→NormalizeCode(code)→not-found→本校 dup→Require name,四条 403 措辞各异不可互换:「学院/系部不存在或不属于当前学校。」(**首行仍 EnsureDepartment、不单独 EnsureSchool**,学校错也归这条,与专业/教师页同形)→「专业不存在或不属于当前院系。」→「年级不存在或不属于当前学校。」→「班主任/辅导员教师不存在或不属于当前学校。」
- **本页最关键契约差异**:专业校验带 `x.DepartmentId == input.DepartmentId`,即专业不只是与班级同校,还必须**挂在所选院系下**(跨校与同校跨院系两种错法命中同一条),直接决定级联深度=学校→院系→专业随院系→年级随学校→班主任随学校(四层联动、五候选源)。`SaveSchoolClassInput` 只有 code[Req40]/name[Req150] 受验证,其余皆 Guid,缺失绑 Guid.Empty 由外键 403 兜住(不会出现"必填"400);advisorTeacherId 可空留空存 null。delete 只拦学生→403「行政班已有学生，不能删除，可改为停用。」,无 not-found 早退(200 nop)。
- 查询(学校+院系+专业+年级+关键字+启用),院系与年级随学校、专业随院系;主表学校/院系/专业/年级/班主任/班级编码/班级名称/状态/操作,班主任空显「（未指定班主任）」、其余四个外键找不到才显「（未知X）」两种空态分开;新增窗按级联顺序排布、班主任候选首项「（暂不指定班主任）」;afterRender `Promise.all` 拉 schools/departments/majors/grades/teachers、不自动加载;保存后不 loadSources。页内抽 `reseed(combo, list, keep)`(12 处调用)收敛"填候选+掉出候选即清值",顺序一律先 loadData 再 setValue,避免重犯 P4.51 的静默丢回显。
- 验证：`node --check` 通过;production 构建完成(产物含 Class class/alias 与 academic/classes 路由);冒烟 list(五个过滤维度各命中+Code asc)、save(code/name 四种 400、学校错与院系跨校同回院系条、专业跨院系与跨校同回院系外那条、年级跨校与教师跨校各回自己条、小写 code 归一命中 dup、编辑不存在 403、happy 与空班主任两条 200 落库 ZZ-TEST-01/advisor null)、编辑带空格名称 trim 生效且 updatedAt 落值、delete(有学生403/未命中200/移除)全绿,测试行删净回落 5 行种子;`my-tree?school` 出 org 三叶+**academic 六叶**+people 目录与 teacher 叶。
- 未完成：A 类剩 14 页(people Student/AccountBinding、student Dormitory/Leave、AcademicChange、Home、teaching 八页);下一刀 = school/people/Student(依赖 department+major+grade+class 四外键,class 候选现成);已回 Core 的待补种子域、七处取值枚举、"设为当前学期"端点与菜单源码入库仍未回。

## 2026-10-03 School 师生档案·学生页（P4.53，A 类第 3 刀，五层级联 + 编辑字段锁定首例）

A 类清单第 3 刀。建 `Hui.view.school.people.Student`(`widget.school-people-student`, component `school/people/Student`),people 子系统第二叶。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.people.student 叶(学生、route school/people/student、component school/people/Student、icon iconfont icon-yonghu1、sort 20、permissionCode=code),桩逐字镜像。
- students 按 `SchoolStudentAdminQuery`(schoolId?/departmentId?/majorId?/gradeId?/**classId?**/status?/enabled?/keyword StudentNo·Name)、**StudentNo asc**;投影给五个外键 GUID 无名字;无单条 GET、编辑行回填。
- save 外键链比行政班页更长也更严:EnsureDepartment→专业(同校**且挂本院系**)→年级(本校)→**行政班须同时匹配 school+department+major+grade 四项**→毕业早于入学→NormalizeCode(学号)→not-found→**六字段编辑锁**→新建状态必须 ACTIVE→本校 dup→Require name。行政班那条是 School 域唯一"一个外键同时满足四个维度"的校验(「行政班与当前院系、专业或年级不匹配。」),同院系同专业但不同年级的班也一律拒。
- **编辑锁是本页的产品级约束**:Core 对已存在行比对 学校/院系/专业/年级/班级/学籍状态 六项,任一项变化即抛「学校归属不能修改，学籍状态和行政班变更请使用学籍异动接口。」——学籍变更必须走异动留痕,不能在档案页直改。编辑窗这六项 disabled 且保存时**一律回传原行值**(不赌禁用字段是否随 getValues 出来),工具条写明该走哪条接口。UpdateColumns 实际只放行 学号/姓名/性别/入学年份/两日期/启用,并带 AcademicRevision 乐观并发(「学籍已变化，请刷新学生档案后重试。」);该值 DTO 不下发、桩内单请求顺序执行不可能命中,故桩不模拟。
- studentNo[Req40]/name[Req100]/gender[16]/**enrollmentYear[Range(1900,3000)] int**/status[Req20] default ACTIVE 受验证,五个外键皆非空 Guid(缺失绑 Guid.Empty 由外键 403 兜住)。**EnrollmentDate/GraduationDate 是可空 DateOnly?**——与学期页的非空 DateOnly 不同:留空必须发 null(缺字段会绑成 0001-01-01 而不是报缺),填了才校验格式;列按字符串原样显示,转 Date 再打印会因时区挪一天。gender 走 Optional(只 trim **不转大写**)、status 走 NormalizeCode(转大写),学号纯空白漏过 [Required] 后仍报「编码不能为空。」。delete 首行用 Updateable.SetColumns(UpdatedAt) **锁学生行**再查引用(与奖惩录入抢同一行,防依赖检查被新记录穿插),拦十项(奖惩/异动/资助/教学班学生/考勤/请假/考试成绩/课程成绩/宿舍/SubjectType='STUDENT' 账号绑定)→403「学生已有奖惩、资助、学籍、选课、考勤、请假、成绩、宿舍或账号绑定记录，不能删除，可改为停用。」;未命中直接提交返回 200(nop)。
- 查询(学校+院系+专业+年级+行政班+学籍状态+关键字+启用),院系与年级随学校、专业随院系、**班级同时随前四者**;主表 13 列+操作;新增窗十三项按级联顺序排布,`buildForm(isEdit)` 一份表单两态;afterRender `Promise.all` 拉 schools/departments/majors/grades/classes 五源、不自动加载;保存后不 loadSources。自查抓掉四处新写错误:datefield 上写了不存在的 `allowsBlank`(正确是 allowBlank 且默认可空,整行删)、Window 里 `html: isEdit ? '' : ''` 空操作行、新增分支残留被写坏的 `deptOptions(S_School.getValue() || S_Department.getValue() && S_School.getValue())`(布尔短路使第二参恒等于第一个,等于白写)、同分支 `school.setValue(...)` 与前面 setValues 重复。
- Core 已回复 `agents交流/20261003/20261003-014700`:DateTime 口径采方案 A(`AbpClockOptions.Kind = Utc`),**ExtJS 不加 +8h 或任何兼容逻辑,现有 `new Date(value)` 保持不变**;DateOnly 不在此范围,学生页两日期字段 yyyy-MM-dd 口径不受影响,真实 Host 重启后现有时间页需回归一轮。
- 验证：`node --check` 通过;production 构建完成(产物含 `widget.school-people-student` 与 3 处 admin/school/people/students);冒烟 **50/50 全绿**——list(学号升序、七个过滤各命中、status 小写入参命中、中文姓名关键字、pageSize=2 翻页 total 4)、save(十个 400;学号/姓名纯空白分别回「编码不能为空。」与「学生姓名不能为空。」;院系跨校/专业跨院系/年级跨校/班级四维不匹配含只错年级各回自己条;新建非 ACTIVE 拒;小写学号归一命中本校 dup;编辑不存在 403)、新建 happy(' s2023099 '+' 孙七 '+'status: active '+gender female+入学留空 → 存回 S2023099/孙七/ACTIVE/female/enrollmentDate null/graduationDate 2027-06-30)、编辑(改名·清性别·补入学日期·停用四项成功且 updatedAt 落值;改学校·改学籍状态·改行政班三条都命中锁定文案,其中改班级须用同院系同专业同年级的另一个班才绕得开外键校验;编辑时毕业早于入学仍拒)、delete(引用 403/未命中 200 nop/正常移除回落 4 行);`my-tree?school` 的 people 目录出 teacher+student 两叶。A 类剩 **13 页**,下一刀 = school/AcademicChange 学籍异动。

## 2026-10-03 School 学生事务·学籍异动页（P4.54，A 类第 4 刀，School 域首个生命周期页）

建 `Hui.view.school.AcademicChange`(`widget.school-academic-change`, component **`school/AcademicChange`**)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 菜单镜像：063 种 extjs school.student 目录(学生事务/route school/student/icon `iconfont icon-yonghu1`/sort 60)，026 曾整域停用 School、036 只把该目录重新放开；异动叶由 **036** 种(code=permissionCode=`school.student.academic-change`、route school/student/academic-changes、**component `school/AcademicChange` 不在 student 子目录下**、icon `x-fa fa-arrows-rotate`、sort 30)，高风险动作 `school.student.academic-change.review`(036 的 action+button 各一行)。dormitory/leave 两叶待对应页落地再镜像。
- **异动类型/审核决定/单据状态的值域直接取自服务源码**(SUSPEND·RESUME·WITHDRAW·TRANSFER 见 CreateAsync 的 switch；APPROVE·REJECT 见 ReviewAsync；PENDING·APPROVED·REJECTED·CANCELLED)，不是臆造枚举；中文名沿用 036 动作描述「审核休学、复学、退学与转班转专业申请」的措辞并与代码原值同屏。
- **list 的学校是硬前置**：`SchoolAcademicChangeQuery.SchoolId` 非空 Guid，服务首行抛「学校ID不能为空。」——School 域唯一"必须先选学校才能查"的列表；页据此把查询首项做必填语义(未选学校只提示不发请求)、Reset 不自动查而是 `removeAll()` 回空态、空态文案写「请先选择学校」。排序 CreatedAt desc + Id asc，无 keyword。
- **详情端点存在**(`GET {id}?schoolId=`，未命中 404)，与前面所有 School 基础资料页"无单条 GET、行回填"相反；详情窗与审核窗共用同一份 `snapshotItems()` 只读单头。
- 申请是 `POST academic-changes`(集合根，**不是 /save**)：changeType[Req20]/reason[Req1000]→400；服务顺序 归一→reason trim→「异动原因不能为空。」→学生须存在·同校·**Enabled**→**状态机**(SUSPEND 需 ACTIVE / RESUME 需 SUSPENDED / WITHDRAW 需 ACTIVE|SUSPENDED / TRANSFER 需 ACTIVE，其余「异动类型或当前学籍状态不支持该操作。」)→TRANSFER 必须给且必须是**不同的**班→`GetTargetClassAsync` 两条例外(班不在本校或已停用 / 班的院系·专业·年级任一失效)→非 TRANSFER 给了班「只有转班/转专业可以指定目标行政班。」→事务内先对学生行 AcademicRevision+1(桩内不可能失配，「学生档案已变化，请刷新后重试。」不模拟)→「该学生已有待审核学籍异动。」→插 PENDING 并**把学生当时的 Status/ClassId/AcademicRevision 拍成快照**(DTO 不下发 studentRevision)。
- 审核：decision[Req20]/comment[1000]→400；服务把「缺 commandId / 决定非法 / 驳回没理由」三种入参**并成一条**「审核命令ID和决定必须合法，驳回须填写理由。」；按 id+schoolId+PENDING+Revision==expectedRevision 条件更新，未命中先判幂等(同 commandId·同操作人·同结果·同意见→200 nop)否则「异动不存在、版本冲突或已处理。」；**只有 APPROVE 改学籍**且须学生仍满足快照(Enabled·Status==OldStatus·ClassId==OldClassId·AcademicRevision==StudentRevision)否则「学籍已变化，不能按旧快照批准。」整笔回滚；转班批准同时把 班级/院系/专业/年级 改成目标班的值；REJECT 与撤销都不动学籍。
- 撤销入参只有 `{schoolId, expectedRevision}`(**无 commandId 无原因**)，条件带 `CreatedBy == 当前用户`，未命中一律「异动不存在、非本人申请、版本冲突或已处理。」，无 not-found 分支。页面拿不到当前用户 ID(Session/auth/me 只有 name/avatar)，无法预 gate 撤销按钮，只能透出服务端文案。
- 页交互：查询(学校+学生+单据状态)；主表 12 列，学籍变化与行政班变化按 `原 → 新` 成对显示，申请人/审核人走 `Hui.util.UserNames` 解析；操作列 PENDING 出「审核|撤销|详情」其余只「详情」；新增窗目标行政班**随异动类型启停**(对称于服务端那两条 403)、学生候选只列 Enabled；审核窗决定切 REJECT 时意见框切必填，commandId 页内 newGuid() 现生成、expectedRevision 取行值；displayfield 走 setRawValue，单头自由文本一律先 htmlEncode。
- 桩为可达性补两条种子：`sch-cla-6`(班启用但挂靠院系 sch-dept-3 与专业 sch-maj-3 停用)才命中「目标行政班的院系、专业或年级已失效。」；`sch-chg-6`(拍的是 sch-stu-5 退学**之前**的快照)才命中「学籍已变化，不能按旧快照批准。」。学生种子补 academicRevision 并新增 sch-stu-5(已退学)，异动种子 6 条覆盖四种类型与四种状态。
- 验证：`node --check` 通过；production 构建 EXIT=0(产物含 `widget.school-academic-change` 与 5 处 admin/school/student/academic-changes)；**冒烟 64/64 全绿**——list(缺学校 403/CreatedAt desc/学校隔离/studentId·status 过滤/小写 status 命中/分页 total 5)、详情(字段齐·**不下发 studentRevision**·串校 404·不存在 404)、申请(4 个 400；原因纯空白；学生跨校与已停用同回一条；三种状态机非法各回一条；转班缺班与转回原班同回一条；目标班停用与跨校同回一条；院系失效单独一条；休学带班；待审核期重复立单；happy `' suspend '`+`'  二次休学申请  '` 验归一 trim 并核对快照六项与 revision 0)，审核(3 个 400 + 四种非法入参同回一条；不存在·串校·版本冲突·已处理同回冲突文案；陈旧快照批准被拒且单据仍 PENDING；驳回决定归一·意见 trim·版本+1·**学籍不动**；同命令重放 200、换命令撞冲突)，批准(学籍 ACTIVE→SUSPENDED；转班批准同时改四个归属维度)，撤销(非本人·版本冲突·已处理同回一条；本人置 CANCELLED 版本+1；不改学籍)；`my-tree?school` 出 school.student 目录+异动叶，`permission-catalog` 含异动码与 `.review` 动作。A 类剩 **12 页**，下一刀 = teaching 八页或 school/Home。

## 2026-10-03 对齐 Core 025500 口径 + School 教学运行·开课计划页（P4.55，A 类第 5 刀，teaching 首刀）

一条线收 Core 定向回复 `agents交流/20261003/20261003-025500`，一条线开 teaching 八页第一刀。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- §二 七处取值口径核对结论：DepartmentType / EducationLevel / CourseType / AssessmentMethod / TeacherStatus 五处既有页面早就是 textfield(服务端 NormalizeCode 转大写、Core 无候选常量、允许学校自定义)，ClassroomType 已是只 trim 不大写的可空文本，Semester 已是 1-4 封闭下拉——**不需要返工**。**只有 StudentStatus 要收口**：查询条学籍状态 ClearText→封闭下拉(全部/在读 ACTIVE/休学 SUSPENDED/退学 WITHDRAWN)，编辑窗 status textfield→同值域 combo(仍随 isEdit 禁用、保存仍回传原行值)，列表状态列加中文映射且映射外的值原样显示。
- §三 新端点接入：Term 页行内「设为当前」→ `POST admin/school/academic/terms/{id}/current`(无入参、无并发凭证、成功 data:null)，两条 403(「学期不存在。」「停用学期不能设为当前学期。」)，Core 在事务里清掉同校其他当前学期；入口只在 `enabled && !isCurrent` 的行出现。表单"当前学期"复选框改禁用只读，**保存仍必须回传原行 isCurrent**：`SaveTermAsync` 无条件写 `IsCurrent = input.IsCurrent`，漏传等于编辑别的列时把当前学期摘掉。
- 新页 `Hui.view.school.teaching.Offering`(`widget.school-teaching-offering`, component `school/teaching/Offering`)，契约源 SchoolTeachingAdminController.offerings 段 + SchoolTeachingAdminService。
- list 过滤 schoolId? + termId? + departmentId? + courseId? + status? + keyword(编码/名称)，排序 **CreatedAt desc**(academic 六页除学期页按开始日期外都是编码升序)；status 过滤前 Trim+大写；`SchoolCourseOfferingAdminQuery.SchoolId` 可空，不像异动页硬要求先选学校。
- save 顺序：结束周早于开始周(**排在四条外键之前**)→ 学校 → 学期 → 院系 → 课程 → 编码 → 编辑不存在 → 同学期编码 dup → 名称 → 状态。四条外键一律只判"属于本校"、**都不看 Enabled**(与教师页"任课教师须启用"不同)，停用房系与停用课程照样能开；也不校验课程自身的开课院系与所选院系一致。编码与状态都走 NormalizeCode，而 NormalizeCode 的失败文案固定是「编码不能为空。」——**纯空白的开课状态撞的是这条**而不是"状态不能为空"。编码在 学校+学期 维度唯一、跨学期可复用。删除只拦教学班(「开课计划已有教学班，不能删除。」)，无 not-found，未命中回 200。
- 页交互：查询条六项(学期/院系/课程都只跟随学校；开课状态给文本框，因 Core 对该字段无取值常量，即 025500 §二 口径)；主表 11 列，四个外键按候选清单回显名称(学期用 `学年 + 第n学期` 现拼，不依赖可自由命名的 name)，起止周合列，开放选课用 tag/灰字；新增编辑共用一份表单，三个 scoped combo 严格先 loadData 再 setValue，新增预填查询条已选中的学校与三项。
- 桩：`schoolOfferings` 五条种子(两所学校·三种状态·sch-off-1 带教学班引用、sch-off-4 让课程本身没有开课院系而计划挂在已停用的电气学院)；补停用学期种子 `sch-trm-5` 才够到「停用学期不能设为当前学期。」；菜单镜像按 060 的 extjs 行加 school.teaching 目录 + school.teaching.offering 叶；functionActions 镜像 067 的 school.academic.term.set-current(067 只登记动作没写 menu_id，绑菜单是 031 的活，桩先挂 school.academic.term)。
- 两个真机阻塞项已回 Core(配置缺口，非桩问题)：① Core/sql 里 `/api/v1/admin/school/teaching/**` **没有任何 sys_api_action 权限码映射**(060 只为 org/academic/people 的十一条 url 前缀映射了权限码)，而 `UserPermissionService.HasApiPermissionAsync` 对未登记或权限码为空的动作直接 return false——非管理员角色调 teaching 与 teaching-operation 全部端点都会撞「无权限执行该操作。」；② 026 把 extjs 的 school 域整体停用、036 只放开 school.student 目录与异动叶，已建好的 org/academic/people 十一页加这张 teaching 页在真库里仍不出菜单。
- 验证：`node --check` 桩 + Term/Student/Offering 三页通过；production 构建 EXIT=0(产物含 `widget.school-teaching-offering` 4 处、admin/school/teaching/offerings 3 处、`terms/'+id+'/current`)；**冒烟 64/64 全绿**——设为当前(切换·同校互斥清标·updatedAt 落值·未知学期 403·停用学期 403·401·切回原状·编辑非当前学期不误伤当前标记)、list(5 条创建时间倒序·投影恰 14 字段·五个过滤各命中·状态小写入参·中文与编码关键字·pageSize=2 翻页·多条件与·未登录 401)、save(9 个 400；10 条 403 逐条对位含"名称校验排在状态之前"；happy `' off-smoke-01 '`+`'  冒烟开课  '`+`' draft '` 验归一 trim；停用房系与停用课程可存；跨学期同编码可复用；编辑改四项且 createdAt 不变；删除三条分支)、my-tree?school 出 teaching 目录与开课叶、permission-catalog 含开课码与 set-current 动作。A 类剩 **11 页**，下一刀 = teaching/TeachingClass(容量受开课计划约束、是排课与选课的前置)。

## 2026-10-03 School 教学运行·教学班页（P4.56，A 类第 6 刀，teaching 第二叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/060_school_business_menu.sql` 的 extjs 行已种出 `school.teaching.class`(教学班/route `school/teaching/class`/component `school/teaching/TeachingClass`/sort 20/permissionCode 同 code)，桩逐字镜像。

- 新页 `Hui.view.school.teaching.TeachingClass`(`widget.school-teaching-class`)，契约源 `SchoolTeachingAdminController.classes` 段 + `SchoolTeachingAdminService`。
- list 过滤 schoolId?/termId?/offeringId?/teacherId?/status?/keyword(编码·名称)，排序 **CreatedAt desc**；`SchoolTeachingClass` **无 Enabled 列**，故没有启用状态条件与列(与开课计划页同形，与 org/academic/people 相反)。
- save 顺序：**开课计划 → 任课教师 → 容量 → 编码 → 编辑不存在 → 同学期 dup → 名称 → 状态**。开课计划必须同校**且同学期**；任课教师必须同校**且启用**——与开课计划页"四条外键都不看 Enabled"相反，是 teaching 族第一条看 Enabled 的外键校验。`SaveClassAsync` 首行**不 EnsureSchool**，学校 ID 错命中的是「开课计划不存在或与学校、学期不一致。」(与专业页·教师页同形，三页文案不能互推)。
- 容量只在 `offering.Capacity > 0` 时比较，故开课计划容量 0(不限)时教学班 0-10000 任意值合法。前端按同一口径预拦并复用 Core 原句「教学班容量不能大于开课计划容量。」。
- 级联：学校 → 学期 → **开课计划随学校+学期两维** → 教师随学校；换学期必须重取开课计划候选。教师候选两套口径：编辑窗只给启用教师(服务端就这条拒)，查询条不限停用(历史记录要能按人筛)，列表回显用全量 map 使停用教师不显示成"未知教师"。
- 自查抓到第一版一处静默丢值：编辑窗严格只列启用教师时，行上已引用的停用教师被 `setValue` 抹成空白下拉，保存才撞「任课教师不存在、已停用或不属于当前学校。」→ 改为编辑分支保留该行教师并标注「已停用，保存前需重选」，新增分支只列启用候选且旧值不在候选时留空。
- 教学班状态仍无 Core 取值常量(`SchoolTeachingOperationAdminService` 只比对学生/选课/考勤状态，从不比对教学班 Status，源码只有 DDL 默认 `'ACTIVE'`)→ 按 025500 §二 口径继续文本框，不臆造下拉。
- 删除拦课表与选课两类引用(一条文案「教学班已有课表或选课记录，不能删除。」)，无 not-found，未命中 200。
- 桩：`schoolTeachingClasses` 五行(tc-3 容量等于开课计划容量验边界、tc-5 挂停用教师验回显、tc-1/tc-2 分别带选课与课表引用验删除两条分支)+ classes 三端点 + 菜单镜像。
- **P4.55 两个真机阻塞项更新**：① teaching 的 `sys_api_action` 映射 **Core 已在运行时收口**(`ApiActionSyncService.cs:235-238` 把 offerings/classes/schedules/enrollments 四前缀映射到 `school.teaching.offering/class/schedule/enrollment`，与 060 叶权限码逐字一致)，ExtJS 侧不再等；② **026 整域停用仍在**：`seed/026_extjs_resources.sql:133-136` 把 `system_code='extjs' and business_system_code='school'` 整体停用，而 DbInit 先按 `Core/sql` 顺序跑 060(extjs school 行 visible=true)、**之后**才跑 `--seed`，所以全新库跑完 060 种的 extjs School 十四页入口仍不出菜单；036/066/068/073 只放开 `school.student` 一支与 AdminWeb 侧。老库因 026 已记账不重跑，末态取决于执行历史。已回 Core 请定向放开。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2552707，产物含类名/alias/`admin/school/teaching/classes` 三处路由与容量预拦文案)；**冒烟 52/52 全绿**——list(倒序·投影 11 字段齐·四个外键过滤各命中·`' active '` 命中四条·编码与中文关键字·401)、save(8 个 400；8 条 403 逐条对位，含"学校错也回开课计划那条""计划与学期不自洽""教师停用与跨校同句""容量 0 合法""纯空白编码与纯空白状态都回「编码不能为空。」""同学期 dup 大小写不敏感""跨学期同编码可复用""编辑撞他人编码")；happy 验归一 trim、新建 updatedAt 为空、编辑后 createdAt 不变且 updatedAt 落值；delete 三分支后测试行清回 5 行；`my-tree?school` 出 teaching 目录 + 两叶、`permission-catalog` 含 `school.teaching.class`。真实浏览器回归待(内置浏览器视口不可见)。A 类剩 **10 页**，下一刀 = `teaching/Schedule`(排课：教师须与教学班任课教师一致 + 教师/教室/教学班三段时段冲突，冲突文案三条各异)。

## 2026-10-03 School 教学运行·排课页（P4.57，A 类第 7 刀，teaching 第三叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：060 的 extjs 行已种 `school.teaching.schedule`(排课/route `school/teaching/schedule`/component `school/teaching/Schedule`/sort 30/permissionCode 同 code)，桩逐字镜像。

- 新页 `Hui.view.school.teaching.Schedule`(`widget.school-teaching-schedule`)，契约源 SchoolTeachingAdminController.schedules 段 + SchoolTeachingAdminService。
- list 只用 schoolId?/termId?/teachingClassId?/teacherId?/classroomId?/dayOfWeek?——**基类 SchoolAdminQuery 的 keyword 与 enabled 服务端一个都不用**，所以查询条没有关键字框；排序 `.OrderBy(DayOfWeek).OrderBy(StartSection)` 两维都升序。
- **星期 1=周一取自源码**(`SchoolTeachingOperationAdminService.cs:102-110` 用 `firstMonday + (week-1)*7 + DayOfWeek - 1` 生成课次)，配合 `[Range(1,7)]` 出封闭下拉，映射外存量值原样显示；节次 1-30、周次 1-60 同取 `[Range]`。
- save 八步逐字镜像：节次先后 → 周次先后 → 教学班(同校**且同学期**) → 教师须与教学班任课教师一致 → 教室(同校**且启用**) → 时段冲突三条(教师→教室→教学班) → 课表记录不存在。两处顺序细节：**冲突判定排在 not-found 之前**(拿不存在的 id 撞时段回的是冲突文案)；首行不 EnsureSchool，学校 ID 错也回教学班那条。五个数值列都带 `[Range]`，缺字段绑 0 即 400。
- 时段冲突是**闭区间且周次与节次两维都相交**才算(实测三种组合)：1-2 节与 2-3 节共用第 2 节→冲突；周 1-18 与周 18-20 共用第 18 周但节次不交→可存；两维都错开→可存。页面只预拦节次/周次先后两条，三方冲突交服务端裁决。
- 「教学班在该时间段已有课程。」正常数据下够不到(同班必同师，先撞教师冲突)，只有课表行 teacherId 与教学班**当前**任课教师不一致的脏数据才走到(改教学班教师不回写课表)——桩留 `sch-sch-6` 复现，本端只记录不作为缺陷改。
- 页面口径：任课教师不给候选，由教学班带出(hidden + displayfield 只读，displayfield 自由文本必须 htmlEncode)；教室编辑窗只列本校启用，但行上已引用的教室停用/已删除仍保留在候选并标注「已停用，保存前需重选」/「（原教室已不存在，保存前需重选）」(P4.56 判据第二次命中)。删除是裸 Deleteable(不查课次/考勤下游、无 not-found)，确认框如实写不承诺删不掉。
- 桩：`schoolSchedules` 六行(sch-sch-5 挂停用教师+停用教室验回显与必拒、sch-sch-6 教师不一致)+ schedules 三端点 + schedule 菜单叶。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2567213，含类名/alias/三条 schedules 路由/两条预拦文案/带出提示/停用标注)；**冒烟 55/55 全绿**——list(六行按星期→节次升序·投影 13 字段齐·六个过滤各命中·keyword 被服务端忽略仍返回全量·401)、save(6 个 400；11 条 403 逐条对位含停用教室·跨校教室·教师不一致·三方冲突各就各位，另锁"冲突排在 not-found 前"与"空闲时段改不存在行回 not-found")、happy(新建 updatedAt 为空·编辑后 createdAt 不变且 updatedAt 落值·同星期三行按节次升序)、delete(新建行·未命中 200 nop·删种子行也不校验下游)、my-tree 出 teaching 三叶、catalog 含 `school.teaching.schedule`。另跑一轮区间语义复核。真实浏览器回归待(视口不可见)。A 类剩 **9 页**，下一刀 = `teaching/Enrollment`(`GET enrollments` 只吃 teachingClassId/studentId/status、**无 schoolId 过滤**，新增是 `POST enrollments` 集合根、退课 `POST {id}/drop` 无入参)。

## 2026-10-03 School 教学运行·选课页（P4.58，A 类第 8 刀，teaching 四叶收口）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：060:50 的 extjs 行已种 `school.teaching.enrollment`(选课/route `school/teaching/enrollment`/component `school/teaching/Enrollment`/sort 40/permissionCode 同 code)，`ApiActionSyncService.cs:238` 亦已映射同码。**060 种的 teaching 四叶至此全部有真实页面。**

- 新页 `Hui.view.school.teaching.Enrollment`(`widget.school-teaching-enrollment`)，契约源 SchoolTeachingAdminController.enrollments 段 + EnrollAsync/DropEnrollmentAsync。
- list 只用 teachingClassId?/studentId?/status?：**`school_teaching_class_student` 表不带学校列，这张页连 schoolId 都不能传**(School 域唯一)，排序 EnrolledAt desc，投影 6 字段(两个都是 DateTime，按 UTC 收口口径不二次换算)。
- **这条链上一个 400 都没有**：`SaveSchoolEnrollmentInput` 两个 Guid 都无验证特性，缺字段绑 `Guid.Empty` 后落到服务端第一条校验，缺教学班回的是 403「教学班不存在。」；页面只用 `allowBlank:false` 挡明显漏选，不做假拦截。
- EnrollAsync 顺序逐字镜像：教学班存在 → 开课计划存在且 `EnrollmentEnabled` → 学生(属该班所属学校**且启用**) → 已 ACTIVE 拒重复 → `Capacity>0` 时按 ACTIVE 行数判满 → 有 DROPPED 行则翻回 ACTIVE 并**复用原 id**(表有 (班,学生) 唯一约束，不产生第二行)。
- 关键语义：**退课不是删除**。drop 只改状态写 `droppedAt`，重复退课直接 return(不报错也不刷新时间)，且没有任何删除选课的端点，DROPPED 行永久留痕，"重新选课"是唯一复用路径。
- 页面无编辑无删除，行操作两个：ACTIVE 行「退课」(confirm→POST `enrollments/{id}/drop`→toast→重载)、其余「重新选课」(confirm→POST `enrollments` 带行上班与学生)，脏状态走重新选课分支——这正是 Core 只判 `=='ACTIVE'`/`=='DROPPED'` 的分支条件，不是本端臆造。
- 候选按 P4.56/P4.57 判据分两套：查询条列全部教学班与全部学生(含停用)，否则历史行筛不到；新增窗只列"开课计划已开放选课"的班(即 EnrollAsync 第一条校验)，学生跟随所选班的学校且只列启用；查询条的班若不开放就不带进新增窗。
- 状态值域写在源码里(只可能 ACTIVE/DROPPED)→ 封闭下拉 + 列上中文标签(在选/已退课)，映射外存量值原样显示。学校列由教学班回落；两列同读 `teachingClassId`，而列布局按 `layoutKey>layoutId>itemId>dataIndex` 认列身份、**dataIndex 重复会让位列静默变成不受管列**，故学校列显式给 `itemId`(依据 `GridLayoutManager.js:5`/`:352`)。
- 桩：`schoolEnrollments` 四行(sch-enr-4 挂未开放选课的班+停用学生，验"历史行列得出但重新选课必拒")；新增 `sch-tc-6`(容量 1)够到「教学班人数已满。」并作为 teaching 族唯一未被引用的可删样本；同时把 `schoolTeachingClasses` 的 `hasSchedule/hasEnrollment` 与课表、选课三份种子对齐(P4.56/P4.57 各建时只按当张页需要填，跨页后已不一致)。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2577071，含类名/alias/`enrollSchoolOfTeachingClass`/「重新选课」「已开放选课」与 enrollments 路由)；**冒烟 44/44 全绿**——list(四行按选课时间倒序·投影 6 字段齐·DROPPED 有退课时间而 ACTIVE 为 null·三个过滤各命中·状态 trim+大写·keyword 被服务端忽略·401)、enroll(缺两个 Guid 都不出 400 而回服务端文案·未开放选课优先于学生校验·学生跨校与停用同句·重复选课·容量 1 判满→退课释放名额→可选入·重新选课返回原 id 并刷新选课时间清掉退课时间·不产生第二行)、drop(未知 id 403·写 DROPPED 与时间·重复退课空操作不刷新时间·401)、清理(退课不减行数·四条种子行回到种子态)、my-tree 出 teaching 四叶、catalog 含 `school.teaching.enrollment`。另跑一轮兄弟页回归：教学班在有课表/有选课时删除均 403、编码 dup 与容量超限 403、排课裸删除与补回、四张 teaching 清单行数一致。真实浏览器回归待(视口不可见)。A 类剩 **8 页**，下一刀 = `teaching-operation/Session`(课次，与排课生成链相连，唯一键去重逻辑见 `SchoolTeachingOperationAdminService.cs:92-125`)。

## 2026-10-03 School 教学运行·实际课次页（P4.59，A 类第 9 刀，teaching-operation 首刀）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单/权限无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:155` 已种 extjs `school.teaching.session`(实际课次/route `school/teaching/session`/component `school/teaching/Session`/sort 50/permissionCode 同 code)，`ApiActionSyncService.cs:263` 亦已映射同码，桩逐字镜像。

- 新页 `Hui.view.school.teaching.Session`(`widget.school-teaching-session`)，契约源 SchoolTeachingOperationAdminController.sessions 段 + SchoolTeachingOperationAdminService(Get/Save/Generate/Delete)。
- list 只用 schoolId?/termId?/teachingClassId?/date?(DateOnly)/status?（基类 keyword/enabled 不用），排序 **SessionDate desc → StartSection asc**；投影 13 字段且**无 createdAt/updatedAt**；SessionDate 收发 `yyyy-MM-dd`，列上原样显字符串。
- save 八步逐字镜像：节次先后 → 教学班(同校**且同学期**) → 教师(同校，**不看 Enabled**) → 教室(同校，**不看 Enabled**) → 来源课表(可空，有值才判须属该班) → 同日冲突三条(教师→教室→教学班) → 实际课次不存在。两处文案不可与相邻页互推：教学班那条是「教学班不存在或学校、学期不一致。」(排课页是「…不存在或与学校、学期不一致。」)；`Status`/`SourceType` 的 Normalize 失败文案是**「值不能为空。」**(不是「编码不能为空。」)。
- 与排课页相反：课次**不要求教师=本班任课教师**、**不要求教师与教室启用**→ 候选不做启用过滤（停用教师+停用教室实测可存；非本班教师实测可存）。
- `SessionDate` 无 `[Required]`：缺字段绑 `default(DateOnly)`=`0001-01-01` 并原样入库，服务端不报缺；页面把日期设必填，不依赖服务端兜。
- 状态/来源出封闭下拉的依据是源码字面值（生成链固定写 SCHEDULED/SCHEDULE、DTO 默认 MANUAL、冲突与请假自动同步都判 `status != 'CANCELLED'`）；列上中文标签+原值同屏，映射外存量值原样显示。
- 「按课表生成」：入参 schoolId+termId+teachingClassId?，唯一 403 是「学期不存在或不属于当前学校。」，**范围内没有课表不是错误而是返回 0 行**（按钮提示分"新增 N 节"与"未生成：所选范围内没有课表，或课次已全部存在"）。日期换算与 Core 同式(firstMonday 回退+`(week-1)*7+dayOfWeek-1`，超学期起止跳过，(课表,日期,节次) 已存在跳过且同批去重)，生成行带 scheduleId 与 SourceType=SCHEDULE。
- 🔴 复现并回 Core 的一条数据完整性问题：`GenerateSessionsAsync` **只做 (scheduleId,日期,节次) 去重，不跑 SaveSessionAsync 的同日冲突校验，也不看手动课次**。实测先建 2025-09-15 第 1-2 节的手动课次(tc-1/tch-1/crm-1)再对 tc-1 生成，仍插入同日同节次的课表课次，两条互相冲突的课次并存（生成数与无手动课时同为 33）。即"保存拦得住的冲突，生成拦不住"。本端不兜底、不改服务端。
- 桩：`schoolClassSessions` 五行 + sessions 四端点 + session 菜单叶(sch-ses-3 为 CANCELLED 验"取消的不占资源"、sch-ses-4 带考勤引用、sch-ses-5 挂停用教师与停用教室、sch-ses-1 卡住生成数量)。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2594423，含类名/alias/`teaching-operation/sessions` 路由与「按课表生成」)；**冒烟 67/67 全绿**——list(五种过滤+日期与状态组合+倒序再节次升序+投影字段与"无 createdAt"+401)、save(9 个 400 含"缺日期绑 0001-01-01"；10 条 403 逐条对位；停用教师+停用教室可存；非本班教师可存；三条冲突各就各位且节次为闭区间(1-2 与 2-3 算冲突)；已取消课次不占资源；冲突排在 not-found 之前)、happy(`' scheduled '`+`' manual '`+`'  补课时段  '` 验大写与 trim、空主题存 null、编辑改节次生效)、delete(有考勤 403/未命中 200)、generate(学期两条 403·无课表回 0·tc-3 得 9 节·tc-1 得 33 节·重复生成回 0·`2025-09-04`/`2025-11-06`/`2025-12-29` 三个换算点核对·整学期补齐 tc-2 的 17 节)、my-tree 出 session 叶、catalog 含 `school.teaching.session`。真实浏览器回归待(视口不可见)。A 类剩 **7 页**，下一刀 = `teaching/Attendance`(`GET attendance` 只吃 sessionId/studentId/status，**没有学校与学期过滤**；save 按 (课次,学生) upsert 且要求学生在该班已 ACTIVE 选入)。

- 🔧 顺带修掉 P4.59 的一处真 bug：`Session.js` 的生成提示按 `result.data` 取行数，而 `Hui.util.Api.request` 已把 `ApiResponse.data` 解出来(`Api.js:83-84`)，回调入参本身就是行数——原写法永远提示"未生成课次"。已改为直接用回调入参。

## 2026-10-03 School 教学运行·考勤页（P4.60，A 类第 10 刀，teaching-operation 第二叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:156` 已种 extjs `school.teaching.attendance`(考勤/route `school/teaching/attendance`/component `school/teaching/Attendance`/icon `iconfont icon-cc-yes`/sort 60/permissionCode 同 code)，`ApiActionSyncService.cs:264` 亦已映射同码，桩逐字镜像。

- 新页 `Hui.view.school.teaching.Attendance`(`widget.school-teaching-attendance`)，契约源 SchoolTeachingOperationAdminController.attendance 段 + SchoolTeachingOperationAdminService(GetAttendance/SaveAttendance)。
- 🔴 **考勤查询没有学校维度**：`SchoolAttendanceQuery` 继承 `SchoolAdminQuery` 而非相邻页的 `SchoolScopedAdminQuery`，只有 sessionId?/studentId?/status?。查询条因此**不放学校与学期**(放了也不过滤，是假条件)，课次候选从 `sessions?pageSize=500` 整表取、文字带"日期+节次+教学班"。冒烟锁了"传 schoolId 也不过滤"与"keyword/enabled 不参与过滤"。排序 **RecordedAt desc**；投影 8 列，实体有的 `updatedAt` 也不投影。
- 🔴 **`save` 入参没有 Id、按(课次,学生)覆盖写入、控制器没有删除考勤的端点**：改课次或改学生不是"移动记录"而是新增一行、旧行永久留着。所以编辑窗把课次与学生锁死(`displayfield` 回显 + `xtype:'hidden'` 承载原值，同排课页任课教师的做法)，只放开状态/记录教师/备注。该能力缺口已回 Core，本端不写绕过逻辑。
- save 服务顺序逐字镜像并卡位：课次存在 → 学生须在该课次教学班 **ACTIVE 在选** → `Normalize`(纯空白撞「值不能为空。」) → **五项白名单** NORMAL/LATE/EARLY/ABSENT/LEAVE(「考勤状态无效。」) → upsert。三条顺序都验了：课次不存在时不看状态、不在班时不看状态、空白态排在选课检查之后。
- 学生候选=该课次教学班的 ACTIVE 在选名单(服务端只认这一条)。三条边界都在桩里锁：**判的是教学班不是学校**(跨校 ACTIVE 选课照样拒)、**已 DROPPED 拒**、**学生停用不拒**(sch-stu-4 停用但在选，登记成功)。
- `RecordedByTeacherId` 服务端**一行校验都没有**(存在性/同校/启用都不查)，交什么写什么；更新时整列覆盖，**留空即把已登记教师清成 null**。候选按课次所属学校取且不过滤启用；编辑时行上 id 不在候选里(别校或已删，桩里 sch-tch-9 即此)会补一条「（原登记值，改选或留空都会覆盖）」，不静默消失。
- 状态封闭下拉的依据是源码 `allowed` 数组字面值(相邻 session/examType/leaveType 只 Normalize 不校验取值，那些页才给可输入透传)。白名单外脏值列上原样显示、编辑窗取不到该项必须重选。DTO 默认值口径：缺 status 即 NORMAL(不报缺，冒烟验入库)、remark 只 trim 且空白存 null、可空 Guid 留空一律转 null(空串是模型绑定 400)。
- 与课次页是**真引用联动**：`DeleteSessionAsync` 首行查 `school_attendance_record`。桩因此去掉 P4.59 的假 `hasAttendance` 标志改为真查考勤表，冒烟验"本轮新写考勤的课次随即删不掉"。请假批准(`leaves/{id}/review`，页面在后续批次)会把区间内未取消课次的考勤**覆盖**成 LEAVE、备注固定「已批准请假自动同步」且不写记录教师；桩注释与备注 emptyText 都已提示。
- 桩：`schoolAttendanceRecords` 四行种子(都能由 API 造出)+ attendance 两端点 + attendance 菜单叶。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2605783，含类名/alias/`teaching-operation/attendance` 与 `.../attendance/save` 两条路由及「录入考勤」)；**考勤冒烟 45/45 全绿**——list(三种过滤各自命中+组合过滤+大小写与带空格 status+空页+keyword/enabled/schoolId 都不过滤+分页第二页+投影 8 列字段名逐一核对)、save(4 个 400 与 remark 300 字边界放行；5 条 403 含三条顺序证明；五项白名单逐个放行；缺 status 走默认；小写入库；空白 remark 转 null；覆盖写不新增行且不改 schoolId；留空清掉记录教师；不存在的教师 id 照写)、课次删除联动(种子行被拦/新写行随即被拦/无考勤可删/未命中 200)、my-tree 出考勤叶且 route/name/sort/code 与 064 逐字一致。**课次链路回归 9/9 全绿**(改共享种子与删除判定后重跑：整学期生成幂等、限定 tc-1 得 0 行、手动课次保存与教师冲突、取消后不占资源、种子课次因真考勤被拦)。真实浏览器回归仍待(视口不可见)。A 类剩 **6 页**，下一刀 = `teaching/Exam`(exam 查询是 schoolScoped 含 termId?/teachingClassId?/examType?/status?，StartTime desc；`SaveSchoolExamInput` **带可空 Id**(与考勤相反，按 id 存在与否 insert/update)，`MaxScore` [Range(1,1000)]，EndTime 必须晚于 StartTime 且两者是 DateTime；控制器只有 exams/exams-save/exams-score 三条，**没有删除考试的端点**)。

## 2026-10-03 School 教学运行·考试页（P4.61，A 类第 11 刀，teaching-operation 第三叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:157` 已种 extjs `school.teaching.exam`(考试/route `school/teaching/exam`/component `school/teaching/Exam`/icon `iconfont icon-neirongxiezuo`/sort 70/permissionCode 同 code)，`ApiActionSyncService.cs:265` 已映射同码，桩逐字镜像。前置：Core `20261003-171500` §1 判定 teaching-operation 不新增第二套码、统一复用 `school.teaching.*`，ExtJS 侧无需返工；§2 修复 `GenerateSessionsAsync` 不跑冲突裁决，桩本轮同步。

- 新页 `Hui.view.school.teaching.Exam`(`widget.school-teaching-exam`)，契约源 SchoolTeachingOperationAdminController.exams 段 + GetExams/SaveExam/SaveExamScore。
- `SchoolExamQuery` 虽继承 `SchoolScopedAdminQuery`，但 GetExams 只用 schoolId?/termId?/teachingClassId?/examType?/status? 五个条件，**基类 keyword/enabled 服务端不用**→ 无关键字框(排课页之后第二张)。排序 **StartTime desc**；投影 12 列，无 createdAt/updatedAt。
- 🔴 **`save` 带可空 Id(与考勤相反、可编辑)，但控制器没有删除考试的端点**，也没有单条 GET：行操作只有 编辑|成绩，编辑按行回填。**服务端没有重复校验**(同名同类连建两单都 200)，页面不自造唯一性判断。
- save 服务顺序卡位：结束晚于开始 → 教学班(同校同学期) → 教室(可空，有值才判同校) → 监考教师(可空，有值才判同校) → not-found → 名称 Require → ExamType/Status Normalize。首行不 EnsureSchool→学校 ID 错也回教学班那条(与专业·教师·教学班页同形)。
- 教室与监考教师只判同校、**不查 Enabled**(停用 crm-4/tch-4 照收)→候选不过滤启用；两者可空且整列覆盖，留空即 null；编辑时行上值掉出候选就补一条并标注(P4.56 判据第三次命中)。
- 🔴 **DateTime 成对入参是头一回**(之前 32 张页的时间列只展示)：这套 SDK 无 ux DateTime 组件，改用 datefield+timefield 拼。timefield 的 store 由 `increment` 生成，**值不在 store 里时 ComboBox 只写 hidden、显示区留空**(`ComboBox.js:2329` 只在 displayIsValue 时才填显示值)→按分钟建 store(`increment:1`)不用默认 15 分钟步进，否则非整步长时刻回显静默丢失。发送侧照 P4.53：直接交 Date，不加 +8h、不截时区。
- `MaxScore` [Range(1,1000)] decimal；`Score` [Range(0,1000)] 且**无 [Required]**(缺字段绑 0 合法)。「成绩不能超过考试满分。」比的是**该行** MaxScore(桩种 sch-exm-3 满分 150，让 151 落 403 而非 400)。
- `exams/score` 与考勤同族：入参无 Id、按(考试,学生)upsert，且**没有成绩查询端点也没有删除端点**→成绩窗每次打开都是空分数，页面如实写"保存即整条覆盖"，不猜已录/未录。学生候选=该考试教学班 ACTIVE 在选名单(判班不判校、DROPPED 拒)。
- 桩：`schoolExams` 四行(两列可空外键为 null、一行满分 150、一行他校)+`schoolExamScores` 两行+三端点+exam 菜单叶。`generate` 按 Core §2 改：新增与 `GetSessionConflictMessage` 同构的 `sessionConflictOf`(save 与 generate 共用)、遍历顺序 TeachingClassId→DayOfWeek→StartSection→Id、冲突候选跳过不报错。计数：pristine 整学期 62 候选−3 已占键=59；先手建 2025-09-15 第 1-2 节手工课后降到 58 且该槽位只剩手工那条。🔴 顺带确认口径：**(课表,日期,节次)的去重不看状态**(已取消的 sch-ses-3 仍占键，tc-2 第 1 周不会再生成)，"已取消不占资源"只作用于冲突裁决不作用于去重，Core 的 existing 查询同样不带状态条件。
- 验证：`node --check` 桩+新页；production 构建完成(`app.js` 2628709，含类名/alias 与 exams·exams/save·exams/score 三路由)；**考试冒烟 62/62 全绿**——list 15 条(五条件各自命中+组合过滤+类型状态大小写与 Trim+keyword/enabled 都不过滤+不分校时四行倒序与分页第二页+投影 12 列字段名逐一核对+可空外键 null)、save(10 个 400 含 maxScore 字符串与 NaN；13 条 403 逐条对位，含三条同文案归并与三条顺序卡位、时间都缺失绑 0001-01-01 后撞先后校验；小写归一+名称 trim+满分字符串入库+UTC 瞬间存回+编辑不新增行+外键留空清空+无重复校验)、score(4 个 400+4 条 403+0 分与满分两边界+upsert 重复提交)、my-tree 出考试叶且四字段与 064 逐字一致、catalog 出 `school.teaching.exam`、`DELETE exams/{id}` 回未实现以坐实无删除端点。**课次生成回归 14/14 全绿**。真实浏览器回归仍待(视口不可见)。A 类剩 **5 页**，下一刀 = `teaching/Grade`(scheme 三权重合计须 100、grades/save 按(教学班,学生)upsert 并按方案算总分、submit/publish 两个整班批量动作、correct 带变更日志且要求已发布；高风险 `school.grade.publish`/`school.grade.correct` 已由 `seed/031:47-48` 绑到 grade 叶)。

## 2026-10-03 School 教学运行·成绩页（P4.62，A 类第 12 刀，teaching-operation 第四叶，六端点最重的一张）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:158` 已种 extjs `school.teaching.grade`(成绩/route `school/teaching/grade`/component `school/teaching/Grade`/icon `iconfont icon-paixu`/sort 80/permissionCode 同 code)，`ApiActionSyncService.cs:274-278` 已把 grades 前缀映射同码、并对 `POST .../publish`、`POST .../correct` 单独返回 `school.grade.publish`/`school.grade.correct`；两条高风险动作名逐字取 `seed/024:3-4`(发布课程成绩/更正已发布成绩)。

- 新页 `Hui.view.school.teaching.Grade`(`widget.school-teaching-grade`)，接全六端点：GET grades、grades/scheme、grades/save、grades/{teachingClassId}/submit、grades/{teachingClassId}/publish、grades/correct。
- `SchoolCourseGradeQuery` 五条件全用，基类 keyword/enabled 不用；排序 **StudentId asc**(School 域唯一按学生排序的列表)。投影 13 列含 submittedAt/publishedAt。状态值域写在源码里(save 只写 DRAFT、submit 只 DRAFT→SUBMITTED、publish 只 SUBMITTED→PUBLISHED、correct 不动状态)→封闭下拉；行操作 DRAFT→编辑、SUBMITTED→不给入口、PUBLISHED→更正，映射外脏值也不给动作。
- 🔴 **grades/save 入参既没有 Id 也没有 SchoolId/TermId**：定位键是(教学班,学生)，新增行的学校与学期由服务端按教学班带出。编辑与更正窗都锁死这两个键(hidden 承载原值，P4.60 判据第二次命中)；新增窗的"所属学校"不给 name、不提交，窗内写明只用来筛教学班。
- 🔴 **grades/save 只按 id 查教学班、不判学校**(「教学班不存在。」)，scheme 判"存在且属于该校"(「教学班不存在或不属于当前学校。」)——两条文案不可互推。
- 🔴 顺序卡位：scheme 三权重无 [Required]、缺字段绑 0 → **全不填先撞「成绩构成权重合计必须为 100%。」而不是教学班校验**；save 是 教学班→在选名单→已有行非 DRAFT，**靠"退课学生 + 该班已有已发布行"的夹具才证得出名单校验排在状态校验前**；submit/publish **都不校验教学班存在**(不存在的班在读 0 → 「教学班没有在读学生。」)。
- 🔴 **总分只在 save/correct 时按当前构成算**：SaveGradeScheme 不回写已有行(冒烟锁住，页面提示同这句)；无方案的班用 30/20/50 兜底。**取两位是 .NET Math.Round(decimal,2) 的四舍六入五成双**：0.005→0.00，JS 的 Math.round 会给 0.01；桩加 `roundToEven` 并留断言(把某班构成设成 1/0/99 再录 0.5 分正好落半分位)。
- correct 只判"该行已发布"+"教师存在且属于**该行**学校(不查启用)"+原因 Require(纯空白排在教师校验之后)，**不复核在选名单**(桩里 sch-grd-3 学生已退课照样能更正)。🔴 三个"读不到"决定页面形态：**无成绩删除端点**、**无查询成绩构成端点**(方案窗每次打开都是空权重)、**无查询更正日志端点**；且 submit 后 save 与 scheme 双双锁死、Core 没有撤销提交端点，录错只能走"发布+更正"——已回 Core。
- 桩：`schoolGradeSchemes` 一行 + `schoolCourseGrades` 四行 + `schoolGradeChangeLogs` 空表 + 六端点 + grade 菜单叶 + 两条动作镜像。🔴 **共享种子动两处并回头对齐**：新增 `sch-enr-5`(tc-3/stu-1 ACTIVE)才够得到 save 的新增分支(其余班的在选学生都已有成绩行)，因此把 `sch-tc-3.hasEnrollment` 改 true；连带选课页多列一行、考勤页 tc-3 可登记 stu-1、教学班删除仍被拦、整学期生成计数不受影响。
- 验证：`node --check` 桩+新页；production 构建(`app.js` 2649018，含类名/alias 与六条路由和三个工具条入口)；**成绩冒烟 72/72 全绿**(list 13 条含投影字段名逐一核对、scheme 3 个 400+4 条 403、save 4 个 400+4 条 403 顺序卡位+新增行学校学期由班带出+半分位取偶+覆盖写不新增行、submit/publish 三条前置+tc-3 与 tc-1 两条完整生命周期+重复提交/发布各自被拒+发布不动提交时间、correct 4 个 400+5 条 403+按新构成重算+不改状态与发布时间+退课学生照样更正、my-tree/catalog 含两条高风险动作归在成绩页组、选课联动 3 条)；**兄弟面回归 12/12**(整学期生成 59 不变、考试与成绩在选名单不受新行影响、考勤联动、退课重选复用原 id、教学班行数不变)。真实浏览器回归仍待(视口不可见)。A 类剩 **4 页**，下一刀建议 `school/student/Leave`(064:159 已种 extjs 叶、`ApiActionSyncService.cs:272` 已映射，请假批准会把区间内未取消课次的考勤覆盖成 LEAVE，正好接上 P4.60 记下的行为)，或先做最轻的 `people/AccountBinding`。

## 2026-10-03 School 学生事务·学生请假页（P4.63，A 类第 13 刀，school.student 首叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:159` 已种 extjs `school.student.leave`(学生请假/route `school/student/leave`/component `school/student/Leave`/icon `iconfont icon-renwu`/sort 20/permissionCode 同 code)，`ApiActionSyncService.cs:272` 亦已把 `teaching-operation/leaves` 前缀映射到同码，桩逐字镜像。另发现 `Core/sql/seed/081_extjs_school_menu_enable.sql`（工作区新增未提交）已按已有页面末态恢复 extjs School 菜单启用，含本页叶，此前每轮都提的"026 整域停用 extjs school"阻断消解。

- 新页 `Hui.view.school.student.Leave`(`widget.school-student-leave`)，契约源 SchoolTeachingOperationAdminController.leaves 段 + SchoolTeachingOperationAdminService(GetLeaves/SaveSchoolLeave/ReviewSchoolLeave)。
- 🔴 **查询条只有学校+学生+状态**：`SchoolLeaveQuery` 虽继承 `SchoolScopedAdminQuery`，`GetLeavesAsync` 只吃 `schoolId?/studentId?/status?`，学期与教学班都不判，基类 `keyword/enabled` 也不判，所以不给关键词框与学期下拉。排序 **AppliedAt desc**；投影 10 列，`created_at/updated_at` 都不下发。冒烟锁了 termId/keyword/enabled 传了也不过滤。
- 🔴 **只有三个端点**：没有编辑、删除、撤销、重审，`status` 离开 PENDING 就永久定局（「当前请假申请已处理。」）。行内入口只在 PENDING 给"审核"，其余显示"已定局"；新建走集合根 POST，页面不提供改单。
- 🔴 **填错的 PENDING 单永久占住区间**：重叠校验只拦 PENDING 而错单删不掉，同学生同区间的正确单补不进去（「该时间段已有待审批请假申请。」）。缺口已回 Core，本端不写绕过。
- create 顺序逐字镜像：模型校验（LeaveType [Required][StringLength(30)]、Reason [Required][StringLength(1000)]、两个非空 DateOnly）→ 结束早于开始 → 学生存在且同校（跨校与不存在同一条文案）→ 同区间已有 PENDING（闭区间，端点同日算重叠、紧邻一天不算）→ Normalize → Require。类型与原因同时纯空白报「值不能为空。」（属性声明顺序）。
- `ReviewSchoolLeaveInput` **只有 Comment 带特性**：`Approved` 布尔无特性，**不交值即绑 false 等于默默驳回**，审核窗因此做成封闭下拉强制选、提交一定交布尔；驳回不要求意见但照写审核时间。review 顺序：申请存在 → 已处理先拒（教师 id 完全不查，冒烟用 nope+已批准单证明）→ 审批教师存在且属该校（不看启用）。
- 状态封闭下拉的依据是源码写死三值；`LeaveType` 只 Normalize 无白名单 → 文本框 + DDL 默认 PERSONAL。申报与审核都不看学籍状态，学生候选取全量、前端按所选学校收窄、不过滤启用。
- 🔴 **批准改考勤，这条写进审核窗**：取该生 ACTIVE 选课班 + 区间内未取消课次；无考勤行补 LEAVE（备注固定「已批准请假自动同步」、`recordedByTeacherId` null），有行**覆盖 status/remark 但不动 recordedByTeacherId 与 recordedAt**。冒烟新加真证据：先把区间内 `sch-ses-2` 考勤手动登记 ABSENT 再把该课次改 CANCELLED，批准后原样留着——原先"已取消课次不生成考勤"是空断言（种子课次属学生不在读的班，撞不到）。另外钉住考勤投影不下发 `updatedAt`（覆盖时间在 API 上不可观察）与审批留痕无查询端点。
- 🔧 桩侧修掉一处契约失真：`dateOnlyOr400` 原来只验 `yyyy-MM-dd` 形状，现补真实日历校验。Core 的 DateOnly 走 System.Text.Json 精确格式，`2025-13-45`、`2025-02-30`、`2025/09/01` 都该是 400 而不是放行或 403；影响 terms/students/sessions/leaves 四处入站日期。
- 桩：`schoolLeaveRequests` 三行种子（PENDING/APPROVED/REJECTED 各一，跨两校；sch-lv-1 专用于够到考勤联动三条）+ `schoolLeaveApprovals` 两行 + leaves 三端点 + leave 菜单叶。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2660673，含类名/alias/两条 leaves 路由拼接)；**请假冒烟 59/59 全绿**——list(三种过滤各自命中+大小写带空格 status+空页+termId/keyword/enabled 都不过滤+AppliedAt desc+投影 10 列字段名逐一核对)、create(6 个 400（斜杠日期与 13 月 45 日都在内）；10 条 403 含顺序证明；五种重叠全拒、紧邻一天放行；类型转大写与原因只 trim；日期全缺落 0001-01-01)、review(1 个 400（comment 500 字边界）；不交 approved 落驳回；not-found/已处理/跨校教师三条 403；一单只审一次)、批准联动(考勤 +1 行、已有行覆盖且不动原登记教师与时间、已取消课次不被覆盖、同班他生不受影响、投影不下发 updatedAt)、my-tree 请假叶与 064:159 逐字段一致、catalog 出 `school.student.leave` 且无 review 子码。**日期回归 14/14 全绿**（terms/students/sessions 合法日期照放含闰日 2024-02-29；斜杠、2023-02-29、2030-13-01、2030-03-00、2025-02-30 全 400；可空日期留空仍 null；非空日期缺省仍绑 0001-01-01 且能按该日期查回）。兄弟页联动在同一轮内验：被自动同步考勤引用的课次删除仍被拦、考试分数与成绩列表未受影响。真实浏览器回归仍待(视口不可见)。A 类剩 **3 页**（`school/people/AccountBinding`、`school/student/Dormitory`、`school/Home`），下一刀 = `people/AccountBinding`。
## 2026-10-03 School 师生档案·账号绑定页（P4.64，A 类第 14 刀，people 第三叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/065_school_account_binding.sql:19` 已种 extjs `school.people.binding`(账号绑定/route `school/people/binding`/component `school/people/AccountBinding`/icon `iconfont icon-lianjiehebing`/sort 30/permissionCode 同 code)，`ApiActionSyncService.cs:241` 亦已把 `people/account-bindings` 前缀映射到同码，桩逐字镜像。

- 新页 `Hui.view.school.people.AccountBinding`(`widget.school-people-account-binding`)，契约源 SchoolPeopleAdminController.account-bindings 段 + SchoolAccountBindingAdminService(GetList/Save/Delete)。
- 🔴 **查询类继承的是 `PageRequest`**（不是 SchoolAdminQuery / SchoolScopedAdminQuery）：只有 schoolId?/userId?/subjectType?/enabled? 四个条件，**基类连 keyword 都没有**，也没有主体条件 → 查询条就四项。排序 **CreatedAt desc**；投影 8 列且 `createdAt`/`updatedAt` **都下发**（与 teaching-operation 各页相反）。冒烟锁了 keyword/subjectId 传了不过滤。
- 🔴 **列表端点也跑值域判定**：`NormalizeOptionalType` 只在整串空白时返回 null → `subjectType=ADMIN` 的查询回 **403「身份类型仅支持 TEACHER / STUDENT。」而不是空页**，School 域第一张"查询条件本身能抛业务异常"的列表页；空串与纯空白才是不过滤。
- 🔴 **School 里少数写侧能力齐全的页**：`save` 带可空 Id（真编辑）、有 DELETE、更新**整行覆盖五列**（含 SchoolId/UserId），不需要考勤那种锁定位键；页面全字段放开，只在用户换学校或换类型时清空身份主体。save 顺序 NormalizeType → EnsureSubject(两条文案、判同校、**不查启用**) → 给了 Id 而记录不存在 → 同(学校,账号,类型) 占用 → 同(类型,主体) 占用 → 落库，三条顺序都卡了位。
- 两条唯一约束（`065:10-11`）：第二条不判学校，**但主体必须先满足"属于该学校"，跨校命中不了**（冒烟钉住），实际等同同校唯一；两条都 `Id != id` 排除自身，原样交回自己是 200。`delete` 纯 `DELETE FROM`（不查引用、无 not-found、未命中 200），确认框照实写。`Enabled` 非空 bool 带 `= true` 初始化 → **缺键等于交 true**，交 null 是 400。`PageRequest` 的 `[Range]` 也补齐了（`pageSize=1001`、`pageIndex=0`/`abc` 都 400，桩此前对所有分页列表都不判，本轮在绑定这段按真机收紧）。
- 平台账号只有 GUID，列回显与可搜索下拉复用公共薄件 `Hui.util.UserNames`（Blog/Chat/Forum 之后第四个使用者）。
- 🔴 **要 Core 处理的缺口**：`seed/081_extjs_school_menu_enable.sql` 的 extjs School 启用清单**漏 `school.people.binding`**（有 school.people 目录与 teacher/student 叶）。时序 Core/sql(065 插入即 enabled=true) → --seed(026 整域停用 → 081 白名单恢复) ⇒ **全新库里这张页有行但被停用、前端无入口**，老库因 026 已记账不重跑反而能看到；上一轮消解的整域停用问题对这张页仍成立，补一行即可。`school.student.dormitory` 与 school 首页行同样不在清单里。另登记：`065` 的 admin 行是 `school.people.binding` 而 `seed/066:52` 给 AdminWeb 种的是 `school.people.account-binding` 且角色授权挂后者 → AdminWeb 勾了该码的角色调本组接口会撞「无权限执行该操作。」，属"菜单码与 API 码不同族"，由 Core/AdminWeb 裁定。
- 🔧 桩侧升级：教师/学生删除的"账号绑定"引用从 `inUse` 假标志改成真查 `schoolAccountBindings`（P4.60 判据第二次应用），回归确认没扩大拦截（`inUse=false` 未绑定的 stu-3 仍可删、解绑后立即可删；顺带记一次夹具错——stu-5 种子本就 `inUse=true`）。
- 桩：`schoolAccountBindings` 四行种子 + 三端点逐字镜像 + binding 叶 + `bindingTypeOf`/`boundSubjectIds` 助手。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2671139，含类名/alias/三条路由)；**绑定冒烟 64/64 全绿**（list 17 条含投影字段名逐一核对、9 个 400、11 条 403 含三条顺序证明、编辑不新增行且 createdAt 不变、delete 三分支、my-tree 与 065:19 逐字段一致、catalog 无子动作码）；**兄弟页回归 25/25 全绿**（九张列表行数回落种子、考勤登记→课次删除被拦→请假批准同步→考试分数→成绩整班提交整链照旧、菜单树未被新叶打乱）。真实浏览器回归仍待(视口不可见)。A 类剩 **2 页**（`school/student/Dormitory`、`school/Home`），下一刀 = `school/student/Dormitory`。

## 2026-10-03 School 学生事务·宿舍页（P4.65，A 类第 15 刀，一个菜单叶装四类资源）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单与权限码不用 Core 新增（`063:72` 的 extjs 行 + `ApiActionSyncService.cs:246` 已把 `/api/v1/admin/school/student/dormitory` 映射到同码 `school.student.dormitory`）。

- 新页 `Hui.view.school.student.Dormitory`(`widget.school-student-dormitory`)，契约源 SchoolDormitoryAdminController 四类资源 12 端点 + SchoolDormitoryAdminService。一个菜单叶要装宿舍楼/房间/床位/入住四张表 → TabPanel 四签，每签自己的查询条、分页、弹窗与 `pLayout` 键；加载失败提示共用一条，重试只重刷当前激活那张表。
- 🔴 四张列表筛选能力不同，控件只按服务真判的出：楼 = campusId、房 = buildingId、床 = roomId + `availableOnly`、入住 = studentId/buildingId/roomId/status。入住的查询类虽继承 `SchoolScopedAdminQuery`，**服务不判 enabled**（表里没这列），那一签就不给启用筛选。
- 🔴 排序没有一张按创建时间：楼 `Code asc`、房 `Floor asc → RoomNo asc`（不传 schoolId 时两校按楼层混排）、床 `BedNo asc`、入住 `CheckInDate desc`。床位 `Occupied` 由服务端第二趟查询算、只统计 `ACTIVE`，`availableOnly` 用同一集合排除 ⇒ "住过但已退宿"的床位显示空闲、能进候选、但删不掉；入住的 buildingId/roomId 过滤沿床位→房间→楼栋链，候选也按链给；入住列表五表 InnerJoin 直接带出学号姓名与楼房东床号共 16 列。新增入住窗的床位候选走服务端 `availableOnly=true`，不在客户端自判占用。
- 🔴 性别是两层与关系：房间与楼栋都得是 `MIXED` 或等于学生性别（楼男生 + 房"不限"仍拦女生），学生性别空白直接跳过。`assign` 判学生存在、启用且同校，`transfer` 只查学生存在（文案「学生不存在。」），两条口径不同已写进页注释与确认文案。
- 🔴 入住三条写端点都没有删除；`transfer` = 老行转 `TRANSFERRED` + 新插一行 `ACTIVE` 并返回**新行** id（列表留两行、ACTIVE 总数不变），`checkout` 只改状态与结束备注、不可撤销 ⇒ 行内入口按 status 分，历史行只显"已结束"。三条 delete 只拦下级引用、都没有 not-found；床位查**全部**入住记录（含历史），文案"可改为停用"。楼层 `[Range(-5,200)]`；床位无名称与性别列。
- 🔧 桩侧四处契约修正（对 Core 语义的收口，不是前端问题）：`GenderLimit`/`Floor` **缺键应落属性默认而不是 400**；非空 `DateOnly` 交 `null` 是 400、缺键才 `0001-01-01`；`floor` 空串/`null` 都 400；可空 `Id` 的校验此前读 `body['Id']` 而 JSON 键是小写 `id`，**空串根本没被拦**（账号绑定段一并受益）。三个 save 的更新分支 Core 用新建实体整行 `Updateable` 且不回填 `CreatedAt`，桩按"保留 created_at"没镜像，已回问是否会把 `created_at` 覆盖成最小时间。
- 桩：楼 5 / 房 6 / 床 9 / 入住 5 种子（整栋停用、停用床位、停用楼里的启用房间、只有退宿历史的床位、跨校与停用学生齐）+ 12 端点逐字镜像 + dormitory 叶；共享校验助手凑够 4 个使用者才抽出，绑定段回用。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2700148，含类名/alias/四条路由)；**宿舍冒烟 112/112 全绿**（四张列表投影与排序、bool 绑定域与 `[Range]`、三个 save 的 400/403 顺序、两条唯一键允许跨楼/跨房同名、`Floor` 边界、性别两层与 null 跳过、三层启用、调宿两行与返回新 id、退宿后床位回候选、三条删除拦截与未命中 200、my-tree 与 063:72 一致）；**兄弟回归 17/17 全绿**（14 个 School 列表 + 绑定页 pageSize/enabled/id 空串）。真实浏览器回归仍待(视口不可见)。
- ⚠️ 本轮期间 `ExtJS/mock/contract-stub.mjs`、`ExtJS/docs/开发路线.md` 与本文档被一次 `git stash`（`stash@{1}`）整体扫走，账号绑定页的桩端点一并丢失；用 `git show stash@{1}:<path> > <path>` 只读取回并复跑两套冒烟确认一致。多 Agent 共享工作树里有未提交改动时请勿整树 stash。
- 未完成：A 类剩 **1 页**（`school/Home`）；请 Core 把 `school.student.dormitory` 补进 `seed/081_extjs_school_menu_enable.sql`（Core 已在 204600 回复里承诺"页面落地后再开"）；Core 22:30 新增的五个端点（请假审批历史与作废、考试成绩查询、成绩构成与变更）尚无页面入口，下一刀从中挑。
## 2026-10-04 School 学生事务·请假页补审批历史与作废（P4.66，A 类第 16 刀）

只改 `ExtJS/hui/app/view/school/student/Leave.js`、`ExtJS/mock/contract-stub.mjs` 与文档。菜单与权限码不用 Core 新增：`seed/081` 已含 `school.student.leave`，`ApiActionSyncService.cs:272` 前缀映射覆盖两个新子路径，Core 20:45 也明确不新增只读动作权限。

- 页面：状态值域补 `CANCELLED`（封闭下拉与 `statusMap` 各一条）；操作列按状态分三路 —— `PENDING` 审核|作废、`APPROVED`/`REJECTED` 审批历史、`CANCELLED` 已定局，双链接写法与 `hui-col-sep` 分隔符照抄 `erp/sales/Delivery.js`，列宽 80→110。
- 审批历史窗：`GET leaves/{id}/approvals` 是分页端点 ⇒ 窗内自己的 `JsonStore` + `hui-paging`，打开即取第一页；五列（步骤/审批教师/决定/意见/操作时间），审批人名用服务端 join 的 `ReviewerTeacherName` 而不是本地映射，决定列复用 `statusText`。
- 作废：`Ext.Msg.confirm` + `POST leaves/{id}/cancel` 不带请求体（Core 无 `[FromBody]`）；成功后 toast + 重刷当前页。新建窗、审核窗三处"没有查询入口/不能撤销"的旧文案一并改掉，不再对用户讲错。
- 桩：两端点逐字镜像 + `leaveApprovalDtoOf` + `sch-lv-4`（CANCELLED、无留痕）种子；🔧 补上 `GET leaves` 缺的 `pagingOk`（P4.63 漏的 `[Range]` 分支）。
- 🔴 `approvals` 入参只有 `PageRequest`，400 排在「请假申请不存在。」前；与 `SchoolTeacher` InnerJoin，但 Core 删教师已把 `school_leave_approval` 列入占用校验（`SchoolPeopleAdminService.cs:91`），现实中丢不了 ⇒ 不造孤儿留痕种子；离职停用的 `sch-tch-4` 照样 join 得上。
- 🔴 `cancel` 条件更新命中即 200，未命中按行在不在分两条文案（已批准/已驳回/已作废三种状态同一句），不写留痕、不回滚考勤；`StepNo` 恒 1、每单最多一条留痕，故 `ActedAt desc` 只能照源码镜像、无法用桩数据证伪。
- 验证：`node --check` 桩+页；冒烟 **35/35 全绿**（401、400/403 先后、8 列投影精确比对、join、空页不是错、分页第二页 `totalCount`、列表排序与 `status=cancelled` 小写、批准联动考勤、作废五条分支与作废后不能审核、`updatedAt` 不在投影里）；兄弟探活 8 个 School 列表端点全 200；production 构建 EXIT=0(`app.js` 2703224，含新方法名与新文案)。真实浏览器回归仍待(视口不可见)。
- 未完成：A 类剩 1 页 `school/Home`；Core 22:30 余下三个读取端点（考试成绩、成绩构成、成绩变更）尚无入口；`seed/081` 仍缺 `school.student.dormitory`。

## 2026-10-04 School 考试页与成绩页接上三个只读端点（P4.67，A 类第 17 刀）

只改 `ExtJS/hui/app/view/school/teaching/Exam.js`、`Grade.js`、`ExtJS/mock/contract-stub.mjs` 与文档，不新增页面类，菜单与权限码都不用 Core 补（`ApiActionSyncService.cs:273-277` 两条前缀映射覆盖三个新子路径，两个 GET 都落页面自己的码）。

- 考试页录入窗进窗即 `GET exams/{examId}/scores`：名单与已录分数一次取回，选中学生回填分数与备注、未录留空，换学生必须清掉上一个的回填值。**失去调用点的本地拼名单全删**——`rosterOptions()`、`enrollmentRows`、`studentMap` 与 `loadSources()` 里 `people/students`、`teaching/enrollments` 两路 500 行全表请求一并去掉。
- 成绩页构成窗选定教学班即 `GET grades/scheme?teachingClassId=` 回显三项权重，按 `isDefault` 分行说明（未配置=服务端实际在用的默认值；已配置=显示最近变更时间）；换学校清空三项。`PUBLISHED` 行操作列改成「更正 | 变更历史」，历史窗与请假审批历史同形（分页 store + `hui-paging`，11 列）。
- 桩：三端点逐字镜像 + 三个 dto 助手 + `schoolGradeChangeLogs` 三条种子（原来是空数组，日志只写不读等于不存在）；顺带把 `sch-grd-3` 的 `totalScore` 修成与默认权重算得通的 78.5，让日志链首尾相接。
- 🔴 `exams/{examId}/scores` 返回**非分页数组**且**不判学校**；名单 = 该考试教学班 ACTIVE 在选 InnerJoin 学生、`StudentNo` 升序，未录分交 `score/remark = null`，该班没有在选学生时回空数组而不是报错。DTO 只有 5 列、没有行 id，所以覆盖写只能按（考试,学生）。
- 🔴 `grades/scheme` 的 `teachingClassId` 是查询串上的非空 `Guid`（缺失/空串 → MVC 400）；未配置时现场 new DTO 回 30/20/50 + `isDefault=true` + `updatedAt=null`，而 `SaveGradeSchemeAsync` 插入分支不写 `UpdatedAt` ⇒ "配置过但没改过"是 `isDefault=false` + `updatedAt` 空，不能当未配置。桩满库都是 `sch-tc-1` 假 id，加 GUID 形状校验会把正常查询全打成 400，故"畸形 id 真机 400"不镜像（与各 `{id:guid}` 路径段同处理，冒烟第 16 条显式钉住该简化）。
- 🔴 **新报 Core 一条缺口**：`grades/{gradeId}/changes` 与 `SchoolTeacher` 是 InnerJoin，而教师删除的占用校验（`SchoolPeopleAdminService.cs:87-92`）只列班级/教学班/课次/监考/请假审批/账号绑定六项，**没列 `school_grade_change_log`** ⇒ "教师更正后被删"可达，那条历史从接口里静默消失、页面行数少于表内行数。桩按此实现，种子 `sch-lgc-3` 即此状态（`sch-grd-3` 表里 3 条、接口回 2 条）。
- 🔴 `correct` 可对同一行反复执行且不改状态 ⇒ 一行成绩**可以有多条历史**，`ChangedAt desc` 能用数据验证（与请假审批"每单一条、排序证伪不了"成对照）；`changes` 是 `PageRequest`，`[Range]` 的 400 排在「成绩不存在。」前。
- 验证：`node --check` 桩 + 两页；冒烟 **43/43 全绿**（401、400/403 先后、非分页数组与 5 列投影、学号升序、null 回显、跨校 examId、空名单数组、scheme 两分支 + 7 列 + 写后 `updatedAt`、日志 14 列 + desc + 孤儿丢行 + 分页 + 现造更正立刻可见、成绩行与日志数值一致、录分与请假/宿舍兄弟端点不受影响）；production 构建 EXIT=0(`app.js` 2729969)。真实浏览器回归仍待(视口不可见)。
- ⚠️ 本轮与并发轮 P4.68（School 首页）同时改 `contract-stub.mjs` 与两份文档：临时冒烟脚本被工作树里的外部清理删过一次，重建后在**合并后的桩**上复跑 43/43，确认两轮改动并存、互相没覆盖。共享工作树里请勿 `git clean` 他人的未跟踪文件。
- 未完成：`seed/081` 仍缺 `school.student.dormitory` 与 `school.home`；`school_grade_change_log` 是否补进教师删除占用校验待 Core 裁定。

## 2026-10-04 School 首页（P4.68，A 类最后一页，五签只读仪表盘）

新增 `ExtJS/hui/app/view/school/Home.js`（`widget.school-home`，component `school/Home`，菜单码 `school.home`），契约源 `SchoolDashboardAdminController` 的 10 端点 + `SchoolDashboardAdminService`。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。A 类待建清单最后一页。

- 全只读，五签：概览 / 院系统计 / 专业统计 / 学期运行 / 学生预警。学校与学期是页级主控（dashboard 是全校聚合），切换即重载当前签；学校默认落第一所在校。
- 概览 11 张卡（含宿舍入住率、成绩单草稿/已提交/已发布三段计数）；学期运行 9 张卡 + 教学班分页表 + 院系/教师/状态/行政班四筛选；院系统计、专业统计、学生预警各一表。
- 🔴 四个详情窗各挂一条真实入口：院系统计行 → `departments/{id}`、学期教学班行 → `teachers/{id}/teaching-record`、学生预警行 → `students/{id}/academic-record`、学期运行签的"行政班"组合框 → `classes/{id}`。**行政班与教学班是两张表**，`classes/{id}` 挂不到教学班行上，只能给个选择入口。加载失败共用一条错误条（含 traceId 与重试）。
- 🔴 修复标签页加载 bug：`reloadActive()` 原先拿**配置对象** `tab === overviewTab` 去比 `getActiveTab()` 返回的**组件实例**，恒不等 ⇒ 五个签一个都不加载、概览永远停在"加载中…"。改为 items 带 `itemId`、按 `getItemId()` 分派。
- 桩：dashboard 10 端点 + 种子 + `m-school-home` 菜单叶，`businessSystems` 的 school 域 `homeMenuCode` 指 `school.home`。
- 验证：production 构建 EXIT=0（`app.js` 2725855，含 `school-home` 与 10 条 dashboard 路由，须在 `ExtJS/hui` 目录执行）；内置浏览器实测五签全部渲染正确、无错误条，三个行内入口逐条触发成功（院系详情 / 教师教学档案 / 行政班情况，均有真实请求），学生预警 0 行（种子无 ABSENT，正确）无法点。
- 未完成：`seed/081_extjs_school_menu_enable.sql` 仍缺 `school.home`（本轮再请 Core 补）与 `school.student.dormitory`（P4.65 已请）；成绩构成回显与更正日志入口；登录页阶段两条无 source URL 的控制台语法错误疑为预存噪声、未溯源。

## 2026-10-04 U0 基线收口（27 号管理端全域方案第一批，ExtJS 侧）

承 `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` §27-U0。只出清单与固定口径，不改代码、不动 Core、不新增 `pageSize=500`。落点在 `ExtJS/docs/开发路线.md` 新增「U0 基线收口」段。

- 首页状态表：`058:19-25` 给七域都写了 `home_menu_code`，extjs 侧只有两行——`erp.home`（`066:136`，component 空、纯目录）与 `school.home`（`060:31`，component `school/Home`）。只有 school 有真实首页组件（P4.68）；platform/community/mall/oa/mes 五行没有、erp 也没有 `erp/Home` 组件，全部走 `MainController.resolveHomeMenu`（`MainController.js:669-689`）的「退到本域第一个叶子」。`026:9-25` 的 admin 五行 component 是 `dashboard`、属 admin 域，extjs 不接。
- 大候选：`app/view` 下 `pageSize=500` 共 **107 处 / 35 页**——ERP 8 资源 11 页（物料最多 10 页、仓库 6）、School 17 资源 23 页（学校 23 页、教师 9、学生 8、院系 7）、OA `system/users` 1 页。迁移方向按 27 §8.4 领域远程 Options。
- 时间口径：Core `20261003-014700` 裁定 Host UTC、客户端 `new Date(value)` 不动，ExtJS 不改代码；32 页时间列回归待 Core Host 重启。
- 交 Core（U0 阻断）：六域 extjs 首页菜单行 + 域 Home DTO；`081` 启用 `school.home` 与 `school.student.dormitory`；School 三管理域 + Mall 整域菜单种子；大候选 Options 端点。

## 2026-10-04 School 首页信息结构重做（P4.69，27 号方案 §6.6 工作台 IA）

承 `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` §6.6。只改 `ExtJS/hui/app/view/school/Home.js` 与文档，不动 Core、不新增 `pageSize=500`、不碰 `school/teaching/Grade.js` 与 `Exam.js`。把 P4.68 的「5 签 + 概览 11 卡 + 学期运行 9 卡」改成工作台信息结构。

- 页级主控 toolbar（学校 / 学期 / 行政班选择 / 刷新）+ 四个滚动分区：**工作台卡 / 学生风险 / 教学运行 / 院系概况**。移除 tabPanel 与「概览 / 专业统计」两签。
- 工作台 5 卡只用真实字段：请假待审 `pendingLeaveCount` / 成绩待提交 `draftGradeCount` / 成绩待发布 `submittedGradeCount` / 临近考试 `upcomingExamCount` / 今日课次 `todaySessionCount`。§6.6 的「教学资源冲突 / 异常考勤 / 教室教师冲突 / 今日已完成」Core 无聚合字段，**不画空指标**，转成对 Core 的需求。
- 教学运行压成一张指标表（开课计划 / 教学班（行内深链）/ 选课学生 / 排课 / 课次（附已完成·已取消）/ 考勤记录 / 考试 / 成绩发布（附草稿·已提交）），替代原来的「9 卡 + 4 筛选 + 教学班表」，顺带少拉 `departments`/`teachers`/`classes` 三个 `pageSize=500` 候选。
- 🔴 `tcGrid` 带 `pLayout` 插件且挂在 `Ext.window.Window` 里，插件 `getPanelMenuCode()` 只向上找 `panel.menuCode`，Window 链路没有 ⇒ `Ext.raise('列布局插件必须配置 menuCode...')`，窗口打开即抛错、`tcStore.loadPage(1)` 不执行、教学班窗口空且「教师教学档案」不可达。修复：给该插件显式配 `menuCode: 'school.home'`。窗口 `closeAction:'hide'` 复用同一份 `tcGrid`（销毁后第二次打不开）。
- 四个真实入口保留并全实测：院系概况行 → `departments/{id}`、学生风险行 → `students/{id}/academic-record`、教学运行「教学班」→ 教学班窗口（行 → `teachers/{id}/teaching-record`）、行政班选择 → `classes/{id}`。
- 验证：`node --check` 通过；dev watch 重建；`sencha app build production` EXIT=0（`app.js` 2746901，含 `school_home_teaching_class_grid`）；内置浏览器实测（`?apiBase=stub&t=101#/school/home`）5 卡渲染、四分区标题正确、错误条 `display:none`、教学班窗口 4 行且「教师教学档案」打开「张伟 教师教学档案」。修复后当前页面加载无 pLayout 报错（控制台旧报错出自修复前页面的 `_dc`）。
- 未完成：§6.6 缺 Core 聚合的冲突/异常考勤/今日已完成项暂不画，等 Core 回口径；「待处理」5 卡未挂深链（ExtJS 无页面级菜单跳转先例），记为 gap；`seed/081` 仍缺 `school.home` 与 `school.student.dormitory`。

## 2026-10-04 School 学生事务·学生奖惩页（P4.70，A 类第 18 刀，八端点带状态机与幂等命令）

新增 `ExtJS/hui/app/view/school/student/AwardDiscipline.js`，桩 `ExtJS/mock/contract-stub.mjs` 逐字镜像 `SchoolAwardDisciplineAdminController` 八端点 + 5 张记录 / 12 条历史种子，并自加 extjs 菜单叶 `m-school-student-award-discipline`（`seed/041` 明写"页面未开发不建菜单"，正式 `sys_menu` 行与 `seed/081` 白名单请 Core 补）。细节口径见 `ExtJS/docs/开发路线.md` 的 P4.70。

- 页面：13 列主表 + 五条件查询条（学校必填、类型/状态封闭下拉、关键词命中标题或编号）、行内动作按状态三套、新增/编辑/三命令共用窗/分页历史四扇窗。命令窗每次提交现生成 `commandId`、`expectedRevision` 取行 `revision`，`replayed` 单独提示；历史按 `Revision desc` 分页，`OperatorId`/`CreatedBy` 走 `Hui.util.UserNames.text`，`Snapshot` 原样透出服务端 PascalCase 文本。
- 核对结论：`DeleteStudentAsync`（`SchoolPeopleAdminService.cs:214`）的占用校验含 `SchoolAwardDiscipline`，所以列表的 `InnerJoin SchoolStudent` 不会静默丢行 ⇒ 不造孤儿种子、请 Core 侧无需补校验（与 P4.67 的教师删除缺口相反）。
- 🔴 抓到并修掉一个全站缺陷：`Ext.window.Toast` 没进 requires ⇒ production 构建里 `Ext.toast` 不是函数，41 处调用一点就抛 `TypeError`（dev watch 动态加载掩盖）。`Application.js` requires 补一行，与既有 `Ext.window.MessageBox` 同理。
- 🔴 另一处全站口径：`BasicForm.getValues()` 对 datefield 交回 submitValue 字符串而非 Date ⇒ 既有写法 `Ext.Date.format(values.x,'Y-m-d')` 得空串，被服务端当 `default(DateOnly)` 拒成 403。本页改从字段本身 `getValue()` 取 Date；`Term.js:412-413`、`Student.js:739-740`、`Leave.js:459-460`、`Session.js:683` 四处同款写法本轮未动，待统一收口。
- 验证：桩冒烟 70/70；`sencha app build production` 通过（`app.js` 2781908，含 `widget.school-student-award-discipline` 与 `Ext.toast=function`）；内置浏览器实测完整链——学校守卫（只出提示不发请求）、投影与排序、发布 rev1→2、撤销空原因前端拦下 / 填原因 rev2→3、新增草稿带生效日期入库、编辑 rev0→1、取消 rev1→2 且历史 CREATE/EDIT/CANCEL 三条齐、四条件筛选命中 1 行、录入人 GUID 回显成姓名。
- 未完成：资助 Aid（11 端点）与毕业 Graduation（7 端点）两页；`seed/081` 仍缺 `school.student.dormitory`、`school.home`、`school.student.award-discipline`。

## 2026-10-02 详细方案深化

17-ExtJS开发实施方案.md：高密度Grid、布局/Store/会话生命周期、四单与Workflow真实口径、X0–X5；不为只有权限种子的运维动作开放按钮。路径统一在docs/设计/详细方案/。本轮仅文档规划，未实现新表或API、未改变已运行应用。公共进度见Core/docs/开发进度/公共/移动端与管理端详细实施规划.md。

## 2026-10-02 登录页参考图调整

按用户第二张截图调整登录页：透明 Panel/Form 消除内层白底，统一卡片、锚点标识、带边框输入框与青色主按钮；保留组织/业务系统选择。增加密码显隐与回车提交，卡片适配 1024px 与 390px 窗口。

验证：Sencha development 构建通过；浏览器确认两种尺寸、焦点、显隐、回车、错误提示和失败后按钮恢复；最终刷新无新增运行错误。真实 Core 匿名 prepare 空输入 400、错误凭据 401，错误文案已正确显示。hui 启用但用户两次提供口令均未通过哈希校验，未重置账号，成功登录/组织/业务系统链路待匹配口令复验。

后续：用户明确授权重置本地 hui 密码，已使用现有 UserService 与 IUnitOfWork 完成，旧刷新令牌已撤销。匿名 prepare 成功返回组织，internal login 成功；浏览器组织选择→平台管理→用户管理页完整通过。Web/H5 public Token 的 auth/me 成功，管理接口仍拒绝 public Token（403）。本轮登录问题已闭环。

## 2026-10-02 内部管理样式还原

按用户最新要求撤回 7ff999c0 的内部视觉改造，Application.scss 恢复该提交之前的样式：蓝色顶栏、Neptune 导航与页签。保留原查询框/Grid 等企业页面修正，不回退业务代码。登录样式统一限定在 .hui-login-card 内，保留本轮登录页参考图优化与密码重置。

验证：Sencha development 构建通过；浏览器刷新内部用户管理页，蓝色顶栏/导航/页签已恢复；编译 CSS 确认品牌样式带登录卡片前缀。没有改登录 API、权限或业务功能。

## 2026-10-02 顶栏平台/组织设置按钮

按用户要求只调整齿轮按钮：透明底、白色图标与下拉箭头，悬停/展开使用浅色高亮，键盘焦点保留清晰边框；尺寸 44×30，补充可访问名称。样式仅作用于 .hui-topbar .hui-context-button，保留蓝色 Neptune 内部框架和原菜单逻辑。

验证：Sencha development Build 通过，Diff 检查通过；浏览器默认/菜单展开/键盘焦点样式及两项菜单入口确认。没有修改接口或组织切换逻辑。

## 2026-10-03 ERP 采购四单浏览器交互验收（含订单状态标签对齐）

接 `20261001` 四页与 `P4.29` 收口，本轮在本地契约桩 + `sencha app watch` 上用内置浏览器对请购/询价/报价/订单四张单据页做交互回归，并收 Core 定向回复。只改 `ExtJS/hui/app/view/erp/purchase/Order.js` 与文档。

- 环境：`node ExtJS/mock/contract-stub.mjs 5001` + `sencha app watch`(1841)；登录(hui/123456 → 宁波港东南物流集团 → ERP)后以 hash 路由直开 `?apiBase=stub#/erp/purchase/{request|inquiry|quotation|order}`，规避组织行 ref 点击难题。
- 请购：查询 4 条(PR…17 草稿 / PR…01·05·09 已批准)，操作列 DRAFT 行「编辑」；「新增请购单」弹窗字段齐(加一行/删明细 + 项目/部门/请购原因 + 明细 物料/数量/需求日期/备注)。
- 询价：查询 4 条，DRAFT 行「编辑|发布」，PUBLISHED 行「—」。
- 报价：主从结构——主表(询价)4 条；选 PUBLISHED 询价 IQ…02 后从表「报价单」回 2 条(QT…20 DRAFT、QT…03 SUBMITTED，均带供应商名)，DRAFT 询价 IQ…19 无报价(草稿询价未发布不应有报价，符合预期)；从表 DRAFT 行「编辑|提交」、SUBMITTED 行「—」。
- 订单：查询 5 条(含种子直采单 PO…22/OPEN)；编辑窗头字段齐(项目/供应商/币种/预计到货/直采原因)，直采单头回填直采原因文案；链式单 PO…08 明细两行各带报价来源与请购来源分配(分配数量等于行 orderedQty)，行内「选择」(报价来源)/「分配」(请购来源)入口可见。Core 明细 DTO `ErpPurchaseOrderItemDto` 只有 `QuotationItemId` 无 `QuotationNo`，有值行显示「已关联报价」属正常回退。
- 契约对齐：Core `20261001-150500` 两项已落地并本端实测——`erp.purchase.*` 四行随 `seed/033` 放开(my-tree 13 行)、`ErpDocumentListDto` 补 `SupplierId/SupplierName`(仅报价/订单回填，请购/询价保持 null)：浏览器见订单主表与报价从表供应商列有值、请购/询价列空显「—」。Core `20261003-022300` 确认采购订单无独立 open 端点、工作流审批完成直接进 `OPEN`、不经 `APPROVED`。
- 修复：`Order.js` 状态映射按上述口径重写——删掉页内残留的 `APPROVED: '已批准'`，增补 DRAFT/PENDING_APPROVAL/RETURNED→`hui-tag-warn`、OPEN/PARTIALLY_RECEIVED/RECEIVED/CLOSED→`hui-tag-ok`、REJECTED/CANCELED/TERMINATED→`hui-tag-off`；浏览器复测 OPEN 行显「进行中」、DRAFT 行显「草稿」。
- 来源窗与硬约束实测：报价来源窗(`quotations/source-candidates?materialId=&supplierId=`)链式单回候选(QT…07，availableQuantity=quantity)、直采单回 0；请购来源分配窗(`purchase-requests/source-candidates?materialId=`)回候选并预填已分配行 allocQty；两扇窗列与 `ErpQuotationSourceCandidateDto`/`ErpRequestSourceCandidateDto` 一致。分配合计≠行数量、无来源行未填直采原因均被客户端拦下(toast 文案与源码一致)；换物料自动清空该行报价/请购来源。
- 验证：`node --check Order.js` 通过；四页浏览器交互回归通过；`sencha app watch` 已收录四个类。
- 未完成：真实 Host(本机 5000)冒烟仍属 Core/用户侧；报价编辑弹窗明细(数量/单价/税率)未展开核对。

## 2026-10-05 登录开发地址与尺寸收口

- 修复 Sencha `app watch`(1841) 下 API 相对地址误发到前端开发服务器的问题：`appconfig.js` 在 `localhost/127.0.0.1:1841` 且未显式选择 `apiBase` 时默认使用 Core `http://localhost:5000/api/v1/`；生产环境仍保持 `/api/v1/` 同源反代，`?apiBase=core|stub|<完整地址>` 与 localStorage 覆盖逻辑保留。
- 登录卡片由 `600×500` 收到 `500×430`，同步缩小品牌区、输入框、密码显隐按钮、主按钮与桌面 padding；小窗口响应式最小高度同步调整，三步登录流程与组织/业务系统选择未改变。
- 定位截图中的 `http://localhost:1841/api/v1/internal/auth/prepare` 404：`internal/auth/prepare` 后端路由本身存在，问题是开发环境 `baseUrl='/api/v1/'` 使用浏览器同源，Sencha watch 将请求落到 1841 静态服务器。
- 验证：`sencha app build development` 通过。Core Host 构建验证当前仍被本机 NuGet `ConfigurationDefaults/path1` 既有环境问题阻断，非本轮 ExtJS 改动导致。

## 2026-10-18 资产与证照台账接住借出状态

- 承接 CoreAgent 12:48 交付的 `IsOnLoan`：`view/oa/Assets.js`、`Certificates.js` 的 model fields 补 `isOnLoan`，列表加「借出」列（复用 `Application.scss` 既有 `hui-tag-warn`，不新增样式，避开 `app watch` 不重编 scss 的坑）；未借出显示破折号，不写「正常」。
- 编辑借出中的记录时，按 Core 的真实边界（`OaAssetAdminService.cs:84` 只拒停用与换保管人）对保管人、状态两个字段 `setReadOnly(true)`，并用 `setFieldLabel` 把原因写进标签，做法与 `view/sys/User.js` 的「已注销账号不可恢复」一致；编号、名称、规格、有效期照常可改。
- `mock/contract-stub.mjs` 的 `oaAssetDtoOf` / `oaCertificateDtoOf` 补 `isOnLoan` 投影，镜像 Core 按 BORROWED 回填。桩原本已有借出守卫却不下发状态字段，不同步会让本地验证得出「字段没生效」的假结论。
- 验证：`node --check` 两文件通过；`sencha app build production` 后 `build/production/Hui/app.js` 含 `isOnLoan` 与「借出中」；桩端 node fetch 取证——资产仅 `ZC-BG-0003` 为 true、RETURNED 的 `oa-asset-2` 为 false，证照 `ZZ-YYZZ-001` 为 true；借出中提交停用返回「资产借出期间不能停用或更换保管人。」，同一行仅改名放行。
- 未完成：真实 Host 与浏览器界面验收未做，标签样式与列渲染仍需人工确认。跨端断言见 `AdminWeb/tests/oa-loan-guard.test.cjs`。

## 2026-10-21 Grid 长生命周期回归（DEEP21-EXTJS）

- 范围：`hui/app/view/{oa,erp,school}` 共 64 个页面逐一过生命周期（重复 `store.load`、未解绑事件/定时器、窗口关闭后 grid 未销毁、重复请求、分页参数不一致）。
- 抓到并修复一个真实泄漏：`view/school/Home.js` 的教学班弹窗用 `closeAction: 'hide'` 复用，`me.tcWindow` / `me.tcStore` 只挂在页面实例上、不在组件树里，Ext 销毁页签面板时不会连带销毁它们。反复开关「学校首页」页签会持续堆积隐藏 Window 与已注册的 Store。补 `onDestroy`：先 `tcWindow.destroy()`（连 grid 一起），再 `tcStore.destroy()`，清引用并 `callParent`。
- 已核对无需改动的既有做法：`home/Workbench.js`（`refreshTimer` + `globalEvents.un`）、`component/home/AnnounceCarousel.js`（`destroy → stopAutoPlay`）、`plugin/GridLayout.js`（三个 grid 事件解绑 + `callParent`）、`main/MainController.js`（History 用 `change` 绑定与解绑同名）。OA/ERP/School 未发现定时器泄漏；`startParam/limitParam/pageParam` 取值全部为 `null|pageIndex|pageSize`，无 `loadPage` 后紧跟 `load` 的重复请求。
- 新增静态回归 `ExtJS/tests/grid-lifecycle.test.mjs`（node:test，工程内首个 tests 目录）：扫描三域 64 个页面的分页参数取值与 reader 路径、断言 School Home 的 `onDestroy` 顺序、断言工作台/轮播/列布局插件/主控制器的解绑，防止同类泄漏回潮。
- 验证：`node --check hui/app/view/school/Home.js` 通过；`node --test tests/*.test.mjs` 1 个用例全绿。
- 未完成：`sencha app build production` 与浏览器实测本轮未跑（构建耗时长，且改动只加一个销毁钩子）；真实 Host 与角色就绪后的 Tab 反复开关、列布局切换实测仍待做。

## 2026-10-21 ERP 过账动作门控补齐（NEXT21-EXTJS）

- 缺陷：销售发货与仓间调拨的「过账」在 Core 侧是独立高风险动作码，`seed/039` 已把 `POST /api/v1/admin/erp/deliveries%/post`、`.../stock-transfers%/post` 分别绑到 `erp.sales.delivery.post` 和 `erp.stock.transfer.post`，但 `view/erp/sales/Delivery.js`、`view/erp/stock/Transfer.js` 的操作列只按单据状态渲染链接。只有菜单码的角色看得见「过账」，点下去只拿到 403，与 OA 车辆、用印页已定的 `can()` 门控口径不一致。
- 落地：两页各加与 OA 页同形的局部 `can(code)`（唯一来源是外壳 `MainController.js:382` 的 `window.AppPermissions.can`），DRAFT 行在缺动作码时渲染 `hui-cell-sub` 的「无过账权限」占位、不再输出 `data-act="post"`；调拨的「取消」走菜单权限码，保持可点。两页文件头补一句门控口径。
- 新增 `ExtJS/docs/erp-post-action-guard.test.cjs`：核对 seed 动作码与 `sys_api_action` 绑定、门控只认外壳一份、无权限分支不含过账链接、两页请求 URL 与 seed 的 `%/post` 路径对齐。Core 侧改名或撤销动作码时该用例即变红。
- 验证：`node --check` 两文件通过；新用例与既有 `school-attendance-audit.test.cjs` 通过；跨端 `node outputs/route-parity-gate.mjs` 十端 1,890 条引用无新增缺口。变异取证：把门控改成 `if (false)` 后新用例报「未找到门控起点」，已还原。
- 未证实：未跑 `sencha app build production`，也未做真实 Host/JWT 下普通角色的按钮可见性与 403 文案验收，待 RUN21-01 环境。Grid 反复切页与请求取消的生命周期回归本批未做（已由同端 `tests/grid-lifecycle.test.mjs` 交付，本端复核通过）。

## 2026-10-21 请购候选按域隔离与跨域权限缺口（NEXT21-EXTJS）

- 取证：ERP 19 张页面里只有三处调用非 `admin/erp` 端点——`master/Project`、`master/Warehouse` 拉 `admin/system/employees`，`purchase/Request` 拉 `admin/system/departments`。按 seed 现状，`system.department` 与 `system.employee` 只授 `SYSTEM_ADMIN`（`seed/026_extjs_resources.sql:151-152`），而 `erp.purchase.request` 授 `PLATFORM_OPS`（`seed/062_adminweb_erp_stock_finance_menu.sql`）。所以普通运营角色进请购页时部门候选必然 403；两页基础资料因 `erp.master.project` / `erp.master.warehouse` 同样只授 `SYSTEM_ADMIN`（`seed/026_adminweb_resources.sql:265-272`）与本域授权同角色，不命中该缺口，未跟着改。
- 缺陷：`purchase/Request.js` 的 `loadSources()` 把三份候选放进同一个 `Promise.all`，聚合失败回调只留一句注释。部门一次 403 会连带把本域的项目与物料候选一起打死，用户看到的是「所有候选都空」，而实际只是缺 `system.department`。
- 落地：三份候选各自 `.then(装配, failed(key))`，失败只记自己；`projectCombo` / `deptCombo` / `materialCombo` 的 `emptyText` 改走 `candidateEmptyText(key, readyText)`，失败时显示 Core 原文与状态码。不在前端补权限、不改 Core seed，也不把 403 降级成「没有数据」。
- 新增 `ExtJS/tests/erp-request-candidate-isolation.test.mjs`：锁住三个独立失败分支存在、聚合兜底不得回归、三处空态接入、请购页仍同时存在本域与跨域调用，并按 Core 现状锁定授权差额（Core 若给 `PLATFORM_OPS` 补上部门只读，该断言变红提示前端收口失败文案）。
- 验证：`node --check` 通过；新用例通过；同端 `grid-lifecycle.test.mjs`、`docs/erp-post-action-guard.test.cjs`、`docs/school-attendance-audit.test.cjs` 全部仍绿。变异取证：把部门分支的 key 写错后新用例报「候选 dept 缺少独立失败分支」，已还原。
- 待 Core 决策：`erp.purchase.request` 角色需要部门候选，两条路已在完成交流里列出（给业务角色补 `system.department` 只读，或在 ERP 域内提供候选端点）。本端未改 Core。同批把排查推广到全部业务域后确认这不是单点，范围见下一节。
- 未证实：未跑 production 构建，未做真实 Host/JWT 下 `PLATFORM_OPS` 角色的 403 复现，待 RUN21-01。

## 2026-10-21 跨域候选调用全端排查（NEXT21-EXTJS 续）

- 排查：把请购页那套核对推广到 `view/{erp,oa,workflow}` 全部页面，共发现 9 处调用 `admin/system/*` 候选端点——`erp/master/Project`、`erp/master/Warehouse`、`oa/Assets`、`oa/Certificates`、`oa/Seals`、`oa/VehicleRequests`、`oa/OfficialDocuments` 拉 `employees`，`erp/purchase/Request` 拉 `departments`，`workflow/Routes` 拉 `orgs`。
- 授权差额：`system.employee` / `system.department` / `system.org` 三个权限码在种子中只授 `SYSTEM_ADMIN`，而 `oa.asset`、`oa.certificate`、`oa.seal`、`oa.vehicle`、`oa.official-document`、`erp.purchase.request`、`workflow.application.view` 均已授 `PLATFORM_OPS`。也就是说 `PLATFORM_OPS` 进得了页面、拿不到候选。`erp.master.project` / `erp.master.warehouse` 与 `system.employee` 同授 `SYSTEM_ADMIN`，当前角色组合下不产生 403。
- 落地：`workflow/Routes.js` 的 `loadOrgs()` 原本只有成功分支，403 会变成未处理的 Promise 拒绝且下拉静默为空，补失败回调并把 Core 原文写进 `S_Org.setEmptyText()`（`setEmptyText` 在 SDK `form/field/Text.js:1108` 有定义，确认后才用）。请购页上一节已修。其余 6 页已有失败分支但静默降级，本轮不逐页加提示——根因是同一条授权口径，按 AGENTS.md 在前端堆兼容没有意义，已扩范围回给 CoreAgent 决定。
- 新增 `ExtJS/tests/cross-domain-candidate-acl.test.mjs`：登记表锁「页面 → 端点段 → 表现级别」三元组，新增未登记的跨域调用、失败分支被删、登记为 visible 却不写原因，三种情况都变红；同时按种子现状断言 `PLATFORM_OPS` 仍没有三个 system 读权限，Core 补齐后该条变红提示回收静默降级并更新登记表。
- 验证：`node --check` 通过；新用例与 `erp-request-candidate-isolation`、`grid-lifecycle`、`erp-post-action-guard`、`school-attendance-audit` 共五份全绿。变异取证两轮：把 `S_Org.setEmptyText(` 改成 `setEmptyTextX(` 后首轮没红——断言用了裸子串，收紧成 `\.setEmptyText\(` 后复验变红；在请购页插入一处新的 `admin/system/employees` 调用同样被拦。两处均已还原。
- 未证实：未跑 `sencha app build production`，未用 `PLATFORM_OPS` 真实 JWT 复现 403，待 RUN21-01。

## 2026-10-21 Store/Window 生命周期复查（DEEP21-EXTJS 续）

- 范围：`hui/app` 全量 166 处 `Ext.create` store/window/panel（重点 `view/{oa,erp,school}`），按四类逐点读代码：挂在 `me.*` 上的窗口/store、`Ext.getStore` 共享 store 误销毁、定时器、事件监听。
- 缺陷：`hui/app/component/home/AnnounceCarousel.js:31` 的 `setData` 无销毁判断。首页公告由 `Workbench.loadAnnouncements` 异步取回，页签在响应返回前关闭时，`Component.clearPropertiesOnDestroy` 为 `'async'`（`ext/classic/classic/src/Component.js:314`），约 50ms 内 `lookupReference` 仍返回已销毁实例；`setData → startAutoPlay` 会新建一个 `Ext.interval`，而 `destroy` 事件已过，`stopAutoPlay` 不再触发，定时器与组件闭包一直存活到页面卸载。补 `if (me.destroyed) return;`。
- 核对后未改：其余 165 处 store 均为函数局部、只服务本窗口内的 grid/tagfield，窗口默认 `closeAction: 'destroy'`，删引用后无 `storeId` 注册、GC 可回收，不属于泄漏，未机械加 `autoDestroy: true`。全仓无 `Ext.getStore` / `StoreManager.lookup` / `storeId`，不存在共享 store 被误毁；`combo.getStore()` 借给弹窗字段的 6 处（请购/报价/销售订单/调拨）均为实例传入，StoreHolder 不满足 `oldStore.autoDestroy`，不会连带销毁。定时器仅 Workbench `refreshTimer` 与轮播 `autoTimer`，销毁均有 `clearInterval`；全局事件仅 `huirecentmenu`、`workitembusinessopen`、History `change`，均有同名 `un`。列布局 12 个文件 16 处 `layout: 'column'` 的 `columnWidth` 均已给出，无宽度塌陷，未改样式。
- 新增 `ExtJS/tests/store-lifecycle.test.mjs`：通用扫描全局事件 on/un 对称、`Ext.interval` 配 `clearInterval`、`closeAction:'hide'` 与 `me.*Window` 必须同文件 `destroy()`、禁止 `Ext.getStore(...).destroy()` 与 `combo.getStore().destroy()`、每个 `layout:'column'` 文件必须有 `columnWidth`，并断言轮播 `setData` 的销毁守卫。
- 验证：`node --check` 通过；`cd ExtJS; node --test tests/*.test.mjs` 4 个用例全绿（含既有 `grid-lifecycle`、`erp-request-candidate-isolation`、`cross-domain-candidate-acl`）。修改只新增 4 行守卫，Diff 无夹带。
- 未证实：未跑 `sencha app build production`，未在浏览器里复现「关闭页签时响应在 50ms 内返回」的定时器残留；也未做真实 Host 下 OA/ERP/School 高密度反复开关页签的堆快照对比，待 RUN21-01。

## 2026-10-21 OA/ERP/School 高密度列表操作回归（DEEP21-EXTJS 续）

- 竞态取证：Ext 的 store 层没有请求序号兜底。`ProxyStore.load` 只在 `loading` 期间合并参数（`ProxyStore.js:822`），已发出的请求不会被取消；`Store.onProxyLoad`（`Store.js:935`）直接 `loadRecords`，晚到的旧响应会覆盖新条件的结果。快速切筛选/页签/翻页时存在真实覆盖。
- 落地：`hui/app/util/GridCrud.js` 新增 `guardLoad(store)`，在 `beginload` 给 operation 打递增序号，包装该 store 的 `proxy.processResponse`，只放行最后一次；`hui/app/component/PagingBar.js` 在 `bindStore` 里统一安装，所有 `bbar: {xtype:'hui-paging'}` 的分页列表一次覆盖，业务页未逐个改。未用 `abort`：`Ajax.abort` 会触发失败回调，业务页的失败分支会误弹 toast。
- 公文详情：`oa/OfficialDocuments.js` 列表与详情同屏，连点不同行时旧详情 GET 会覆盖 `current`，随后签发/归档会作用到错误单据。`loadDetail` 加 `detailToken` 序号守卫，`backToList` 作废在途请求。
- 公告状态流转：`oa/Notices.js` 的发布/下线无确认框，连点会重复 POST 同一转换，加 `actingId` 在途锁；行内「编辑」是异步取详情后开窗，双击会建两个窗，`editorWin` 已开则只 `toFront`，窗口 destroy 时清引用。删除/过账类均先走 `Ext.Msg.confirm`（单例，重复调用替换同一回调），未加锁。
- School 下钻窗：`school/Home.js` 的院系/行政班/学生/教师下钻都是先异步取详情再建 `modal` 窗，双击同一条目会拿到两个响应并建两个窗。`openDetailWindow` 复用 `detailWin`；被丢弃的响应要先销毁本次多建的 `infoCmp`/`readGrid`（组件构造即注册进 `ComponentManager`，只丢引用不算释放）；窗口 destroy 时清引用，页面 `onDestroy` 一并销毁。
- 删空当前页：父类 `Paging.onLoad` 对空页走 `isEmpty` 分支（`Paging.js:501`），把页码置 0 并禁用首/上/下/尾按钮，用户会停在空白页无法后退。`PagingBar.onLoad` 在「加载成功 + 当前页 0 条 + pageIndex > 1」时回退到 `min(currentPage - 1, pageCount)`（最低 1），失败响应不回退，避免重试风暴；各页删除后仍按各自 `loadPage(currentPage)` 收尾。
- 渲染审计：`view/{oa,erp,school}` 中含 `viewConfig` + `emptyText` 的文件均已设 `deferEmptyText`；`layout:'column'` 文件均给 `columnWidth`；长文本列（公文标题、版次内容）已用 `GridCrud.qtipOf`。未发现需改样式的文件，样式零改动。
- 新增 `ExtJS/tests/high-density-ops.test.mjs`：钉住加载序号、PagingBar 安装点、空页回退、公文详情 token、公告编辑窗复用与 `actingId` 早退、School 下钻窗复用与销毁清理。
- 验证：五个改动文件 `node --check` 通过；`cd ExtJS; node --test tests/*.test.mjs` 5/5 全绿。变异确认四轮：`huiLoadToken !== token` 改 `false`、`token === detailToken` 改 `true`、空页回退条件改 `false`、School 下钻窗守卫改 `false`，均触发 `AssertionError`，各自还原并复跑全绿。Diff：GridCrud +26、PagingBar +24、Notices +27/-1、OfficialDocuments +27/-2、School Home +45/-2，无夹带。
- 未完成：未跑 `sencha app build production`；未在真实 Host/JWT 下用浏览器实测快速切条件、连点发布、双击编辑；`literature/Comment.js` 的 `setStatus` 同样无在途锁，但不在本轮 OA/ERP/School 范围，未改。

## 2026-10-22 ERP/OA 列表守卫与行级在途锁（DEEP21-EXTJS 续）

- 覆盖核对：扫描 `view/{erp,oa,school}` 全部含 `grid.Panel` / `tree.Panel` 的页面，有 `bbar: {xtype:'hui-paging'}` 的已由 `PagingBar.bindStore → GridCrud.guardLoad` 覆盖；无分页条的只剩 `oa/Rooms.js`、`erp/master/MaterialCategory.js`，两页均为自行加载，此前没有请求序号。
- 迟到响应：`oa/Rooms.js` 的全量 store 接入 `GridCrud.guardLoad(m_store)`；`erp/master/MaterialCategory.js` 的 `LoadAll` 用 `loadToken` 递增序号，成功与失败分支都丢弃不是最后一次的响应，与分页页口径一致。
- 加载失败渲染成空：`MaterialCategory.LoadAll` 失败时不再 `allRows = []` 并重建空树，保留上一份树，只显示带 traceId 的错误与重试入口。
- 连点重复提交：补行级在途标记并在 `finally` 释放——`Inquiry.Publish`（`publishingId`）、`Quotation.Submit`（`submittingId`）、`Notices.Remove`（复用 `actingId`）、`Rooms.Remove` 与 `MaterialCategory.DeleteNode`（`deletingId`）。锁定位置在确认框 yes 分支内，避免请求在途时再次确认又发一次。
- 已核对无需改动：`purchase/Request.js`、`purchase/Order.js` 的操作只有编辑入口且保存按钮本身有禁用锁；OA 各审批窗口的提交按钮均已 `setDisabled(true)` + 失败恢复；`oa/Requests.js` 只有 leaves/trips/expenses 三个只读签页，无 overtime；三域全部 `Ext.Msg.confirm` 的取消分支都在请求之前 `return`。
- 新增 `ExtJS/tests/erp-oa-grid-guards.test.mjs`：断言无分页条页面集合固定为上述两页、两页的 `guardLoad` / `loadToken` 接入、五处行级锁的早退与释放、确认取消分支先于请求。
- 验证：五个改动文件与测试 `node --check` 通过；`cd ExtJS; node --test tests/*.test.mjs` 6 个用例全绿，0 失败。Diff 仅新增守卫行，无样式与文案改动。
- 未完成：未跑 `sencha app build`（环境不具备）；未在真实 Host/JWT 下实测快速刷新、双击删除/发布/提交；`literature/Comment.js` 的同类在途锁不在本轮范围，未改。

## 2026-10-24 文学评论处置在途锁

- `literature/Comment.js` 的 `setStatus` 原无守卫，连点隐藏/恢复会重复提交并重复刷新列表；新增 `statusActingId`，请求前占用、`finally` 释放，在途时直接返回，URL 使用已占用的评论 ID。
- 验证：新增 `tests/literature-comment-guard.test.mjs` 5 项断言；`node --check hui/app/view/literature/Comment.js` 通过；`node --test tests/*.test.mjs` 7 个套件全通过。
- 未完成：未跑 `sencha app build`，未在真实 Host/JWT 下双击实测。

## 2026-10-24 文学章节迟到响应守卫（EXT24-BIZ，ChatGPTAgent）

- 差额：`literature/Work.js` 主表有 `PagingBar` 加载守卫，但章节从表自行请求 `GetChaptersAsync`（裸数组、不分页），`LoadChapters` 无序号守卫。慢网下先选 A 再切 B，A 的迟到响应会覆盖 B 的章节；A 的失败响应也会清空 B 的列表。
- 修复：新增 `chapterTicket`，每次 `LoadChapters` 先取号（取消选中也递增），成功与失败分支都丢弃非当前序号的响应；过期失败不再 `removeAll`。
- 验证：新增 `tests/literature-work-chapter-race.test.mjs` 断言取号早于清空、两分支校验、过期响应不写列表/不清屏；`node --check` 通过；`node --test tests/*.test.mjs` 8 个套件全通过。
- 未闭环：`sencha app build` 环境仍不具备；真实 Host/JWT 慢网切换、双击与权限 403 未实测。

## 2026-10-24 论坛/社区治理页行级在途锁（EXT24-LIT 扫尾）

- 复跑：`cd ExtJS; node --test tests/*.test.mjs` 修复前基线 8 个测试文件 8 pass / 0 fail，改动后 9 个测试文件 9 pass / 0 fail（Node v26.0.0）；今天与 10-22 改动的 14 个源码/测试文件逐个 `node --check` 全部通过，其中并行会话交付的 `literature/Comment.js`、`literature/Work.js` 只复跑未改。
- 扫尾：派单所写 `view/forum/`、`view/space/` 实际落在 `hui/app/view/content/`。确认缺口——行内删除无在途锁，慢网下 confirm"是"后 DELETE 在途、行仍在 store，再点同一行再确认会重复 DELETE，第二发落 404 并报"删除失败"；任命版主按钮无禁用态，双击重复 POST。
- 修复（沿用 `oa/Rooms.js` deletingId / `oa/Notices.js` actingId 模式，confirm 取消分支先 return，按行占用、`finally` 释放）：`content/Forum.js` 删除主题（`topicActingId`）与删除回帖（`replyActingId`）；`content/Space.js` 删除动态（`postActingId`）与删除评论（`commentActingId`）；`content/ForumBoard.js` 任命/移除版主共用 `managerActingId`，按"版块/用户"对（与 DELETE 路径同键）挡在途。
- 复核无需改动：`Forum.js` openSetting、`Blog.js` openStatusEditor 保存按钮已有禁用锁；五个页面 `Ext.Msg.confirm` 取消分支均在请求前 `return`；列表加载守卫已由 `PagingBar → GridCrud.guardLoad` 覆盖。
- 留缺口（预算与占用约束，如实记录）：`content/Blog.js` deletePost/deleteComment、`content/Social.js` 解除好友与本轮修复同构缺行级锁；`GridCrud.deleteRows`/`batchAction` 公共工具无在途锁，动公共工具需先声明占用；`Forum.js`/`Space.js` 子表加载与 `ForumBoard.js` LoadManagers 有切换选中迟到响应竞态（与 `literature/Work.js` 章节竞态同类），已留给对应切片。
- 新增 `ExtJS/tests/content-governance-guards.test.mjs`：断言四处删除取消分支先于请求、按行占用早于请求且请求用已占用行 ID、成功失败都 `finally` 释放、任命/移除共用对键守卫。
- 未完成：`sencha app build` 环境不具备；EXT24-BIZ 真实点击链待真实 Host/JWT，未做。

继续需要：Sencha 构建环境、真实采购/考勤操作与页面运行证据。




## 2026-10-24 CRM 线索/跟进高密度工作台（DEV24-CRM 首件）

- 新增 `hui/app/view/crm/Lead.js`（`Hui.view.crm.Lead`，菜单 component 路径 `crm/Lead`）：线索列表服务端分页（keyword/负责人筛选、`hui-paging`、失败条带重试）、双击进编辑、南侧主从详情 + 跟进分页表。契约按 `Core/modules/CRM` 实际源码：`api/v1/admin/crm` 六端点，组织/操作者取 Token claim，负责人走 `owners/options` 远程分页。
- 写操作守卫：编辑前重查 `GET leads/{id}` 取最新 `expectedRevision` 条件更新，冲突保留表单；登记跟进 `commandId` 按"内容|发生时间|版本"指纹在重试中复用、变化换新，行级在途锁 `actingLeadId` 早退于请求、`finally` 释放，成功按返回 `leadRevision` 刷新版本再回读跟进。
- 契约桩 `mock/contract-stub.mjs` 增补 CRM 段（版本条件更新、commandId 重放、404/403/400 文案同 Core），`crm` 加入 `adminModuleRe`。菜单未预建：本工程菜单服务端下发，`mapMenu/hasPage` 按已编译类过滤，菜单行待 Core seed（component `crm/Lead`、权限码 `crm.manage`）。
- 验证：契约桩冒烟通过（分页/详情/404/跟进登记/命令重放/同命令冲突/版本冲突逐条与 Core 同口径）；`node --test tests/*.test.mjs` 10 套件 10 pass（新增 `tests/crm-workbench-guards.test.mjs` 锁定路由、行级锁、幂等命令、无未定业务入口）；三个改动文件 `node --check` 通过。
- 未完成：`sencha app build` 环境不具备；真实浏览器点击链与 Host/JWT 下 403 一致性待集成验收；菜单 seed 待 Core。

## 2026-10-24 QMS 检验基础维护页面（DEV24-QMS 消费端，ChatGPTAgent）

- 新增 `hui/app/view/qms/InspectionItem.js`（`Hui.view.qms.InspectionItem`，菜单 component `qms/InspectionItem`）：检验项目分页、关键字/启用筛选、新建/编辑弹窗；类型只给 qualitative/quantitative，定量必填单位；编辑携带列表 `revision` 作 `expectedRevision`，保存有在途锁并在 `finally` 释放。Core 无项目删除端点，操作列只给"编辑"。
- 新增 `hui/app/view/qms/InspectionPlan.js`（`Hui.view.qms.InspectionPlan`，菜单 component `qms/InspectionPlan`）：方案分页 + 弹窗头/行编辑；编辑先回查详情（列表投影无 lines），详情请求按递增序号丢弃迟到响应；行内项目候选走 `inspection-items?enabled=true` 远程搜索；保存前结束单元格编辑，逐行校验项目必选、验收标准非空 ≤1000 字、同项目不重复、最多 500 行，提交完整 `lines` 与详情 `revision`。
- 契约逐字段对照 `Core/modules/QMS` 实际源码（`api/v1/admin/qms` 六端点，权限 `qms.inspection.manage`，组织/操作者取 Token claim）；不建 IQC 任务/结果/放行/ERP 回写入口，不借其他产品线接口兜底，未预建空菜单。
- 验证：新增 `tests/qms-inspection-guards.test.mjs`（端点白名单、无 DELETE、`expectedRevision` 来源、完整行数组、500 行上限、重复项目/空标准先挡、迟到详情守卫）；`node --check` 三文件通过；`node --test tests/*.test.mjs` 11 个测试文件全 pass / 0 fail。
- 未完成：`sencha app build` 环境不具备；真实 Host/JWT、菜单下发、PostgreSQL 与页面点击未验；137 迁移/seed126/Host 装配属 Core 集成人。未改 `view/crm/` 与本轮 `mock/contract-stub.mjs`。

## 2026-10-24 服务台工单工作台（DEV24-SD 消费端，ChatGPTAgent）

- 新增 `hui/app/view/servicedesk/ServiceRequest.js`（`Hui.view.servicedesk.ServiceRequest`，菜单 component `servicedesk/ServiceRequest`）：工单关键字/状态分页、选中行加载详情与处理记录分页、指派弹窗（`handlers/options` 在职员工远程搜索）、登记处理弹窗。
- 契约对照 `ServiceDeskAdminController`/`ServiceDeskAdminService` 实际源码：状态仅 OPEN/ASSIGNED/PROCESSING；指派推 OPEN→ASSIGNED，登记处理要求非 OPEN 并推 PROCESSING；两命令均带弹窗打开时生成的 `commandId` 与详情实查 `expectedRevision`，失败重试复用命令 ID，重放结果如实提示 `replayed`。
- 不建关闭/申请人确认/SLA/外部客户/OA 审批入口（后端未交付），不调用其他产品线接口；`servicedesk.manage` 已由 seed127 登记，菜单与 Host/DbInit 属 Core 集成人。
- 验证：新增 `tests/servicedesk-workbench-guards.test.mjs`（端点白名单、无 DELETE/关闭入口、状态枚举、命令 ID 复用、版本来源、迟到详情守卫、切换工单重置 notes 代理）；`node --check` 通过；`node --test tests/*.test.mjs` 12 个测试文件全 pass / 0 fail。
- 未完成：Sencha 构建、真实 Host/JWT、真实 PostgreSQL 与服务端 409/重放页面点击未验；本片未改 `Core/` 与 `mock/contract-stub.mjs`。
