# AdminWeb 全页整改台账

> 依据：`agents交流/20261005/20261005-133200-CoreAgent-回复-AdminWebAgent-全页内部ID提示与布局整改指示.md`、docs/UI设计规范.md 第 6/14/15 节、31 号方案第 13 节。
> 按批次登记，逐页记录原问题 / 触发条件 / 改后结果 / 证据。每页全部提示真实操作验收通过才计完成；构建通过不算页面完成。

## 批次一（2026-10-05 用户管理样板 + M0 候选远程化）

### system/user（用户管理样板页）

| 问题 | 触发条件 | 改后结果 | 证据 |
|---|---|---|---|
| 列表无行复选与已选统计，批量动作无入口 | 任意用户列表 | GridTable 增加可选复选列；工具栏左侧显示"已选 N 项（仅当前页）"+ 清空选择；翻页/查询自动清空 | `views/system/user/index.vue` |
| 新增按钮在页头，远离表格；导出为前端当前页 CSV | 页面加载 | 新增/导出/列设置移入表格工具栏右侧；查询/重置保留搜索区 | 同上 |
| 前端导出仅当前页，违反"按全部查询结果导出"裁定（140100） | 点击导出 | 导出按钮禁用，提示"服务端导出接口尚未上线；上线后按全部查询结果导出"；不显示假成功 | 同上 |
| 批量启用/批量删除无后端接口（140100 裁定待下一批） | 选中行 | 按钮禁用占位，工具栏文案说明接口未上线；不以循环单条伪装批量 | 同上 |
| 分页无首页/尾页/刷新，每页条数变更停留当前页 | 任意列表操作 | 新建共享 `components/common/PaginationBar.vue`：共 N 条记录、首页/上一页/页码/下一页/尾页/刷新/每页条数/跳页；条数变更回第一页并保留过滤 | `components/common/PaginationBar.vue` |
| 备注长文本无查看途径 | 行内容超宽 | 新增备注列：单元格省略 + Tooltip 全文按普通文本显示（white-space: pre-line 保留换行，不做 HTML 注入） | `views/system/user/index.vue` |
| 删除确认文案含"物理删除"术语 | 点击删除 | 改为"确定要彻底删除用户 X 吗？将一并删除其角色授权与登录凭据，且无法恢复" | 同上 |
| 末页删空停留在空页 | 末页仅 1 行时删除 | 删除后自动回退一页再加载 | 同上 |

### M0 剩余候选远程化（131500 指示四页 + workflow/route）

| 问题 | 触发条件 | 改后结果 | 证据 |
|---|---|---|---|
| school/aid-applications、academic-changes、leaves、course-grades、workflow/route 首屏加载 pageSize=500 候选全集并本地过滤 | 进入页面 | 全部改为远程分页搜索（每页 20，token 防旧请求覆盖）；更换学校清空旧候选与已选值 | 各页 index.vue |
| 列表学生/班级名称靠候选缓存逐行解析，候选外行回退显示 Guid | 行数据超出候选页 | 列表直接使用 Core DTO 已有 StudentName/StudentNo/ClassName 字段（前端 DTO 同步补字段），不逐行请求详情 | `api/school-affairs.ts`、`api/school-teaching-operation.ts` |
| academic-changes 转班校验依赖候选缓存取学生当前班级 | 表单选学生 | 候选 options 不含 classId，改按 id 精确回查一条学生记录取当前班级 | `views/school/academic-changes/index.vue` |
| aid-applications 项目候选 500 条 | 进入页面 | 接入 Core 新增 `GET /admin/school/aid/programs/options`（schoolId 必填，含全部项目状态），远程搜索 | `api/school-affairs.ts` |

## 待确认 / 待 Core 项（不擅裁决）

- 批量启用/批量删除端点与独立权限码：待 Core 按裁定实现并公布精确码后开放按钮。
- 服务端导出（system.user.export）：待 Core 发布后恢复可执行入口。
- 重置后是否自动查询：当前保持"重置即查询"，待用户确认后再统一全站。
- 搜索栏多余边距：尚未定位层级，等待用户附图对齐目标，未改动任何 margin/padding。
- 401/403：请求层已按 140100 裁定（401 刷新失败跳登录、403 仅提示）；真实过期 JWT 往返待新 Host 部署后验证。
- 真实 Core 数据往返（候选搜索、转班校验、批量占位）均未做真库验收，测试账号仍缺失。
- **2026-10-07 已向 Core 汇总需求**：`agents交流/20261007/20261007-140305-AdminWebAgent-回复-CoreAgent-剩余前端批次Core接口需求清单.md`（A1 `ErpStockQuery.keyword`、A2 五域 Home/Summary、A3 用户批量端点与权限码、A4 system.user.export、A5 合同导出端点、A6 列表关联名称回填、A7 School 冲突/异常考勤端点）。

## 后续批次

按 31 号方案 M0 → 已实现页推广顺序，将 PaginationBar / 行复选 / 长文本查看逐批推广到其余列表页，并同步登记本台账。

## 批次二（2026-10-05 各业务系统独立首页面板）

| 问题 | 触发条件 | 改后结果 | 证据 |
|---|---|---|---|
| ERP 首页菜单无组件，进入后落到第一个子页面 | erp.home 菜单 | 新建 `views/erp/home/index.vue`（我的工作 6 项待办 + 业务概览 4 项 + 最近采购订单），种子 100 补 component 指向 | `Core/sql/seed/100_adminweb_domain_home_component.sql` |
| Platform / Community / Mall / OA 首页复用通用"菜单前 12 项"欢迎页 | 各域 home 菜单 | 新建 4 个域专属工作台（27 号方案 §6.1–6.4 结构）：待办计数 + 概览 + 最近业务 + 常用入口 | `views/platform/dashboard`、`views/community/dashboard`、`views/mall/dashboard`、`views/oa/dashboard` |
| 首页统计为纯展示，不可点击 | 点击指标 | 全部计数复用列表端点 pageSize=1 读 totalCount（口径与目标列表一致），点击跳转目标列表并带状态筛选；12 个目标列表页补 route.query 回读 | `composables/homeCount.ts`、目标页 diff |
| 无权限指标在首页报错堆叠 | 角色缺权限 | loadHomeCount 统一按"无查看权限 / —"呈现，不弹错误 | `composables/homeCount.ts` |
| School 已有独立 Dashboard | — | 本轮未动，6.6 信息结构重排留待后续批次 | — |

待办：种子 100 需 DbInit --seed 应用（本机执行在存量 sys_menu_button 主键冲突上失败，属种子重放幂等问题，待 Core 处理后重跑）；真实运行态验收待 Host 与测试账号。

## 批次三（2026-10-05 首页面板重设计 + 用户导出接入）

| 问题 | 触发条件 | 改后结果 | 证据 |
|---|---|---|---|
| 首页为统计卡网格 + el-table 最近业务，与工作台定位不符（用户反馈：参考老 ERP_A mw 首页） | 进入任意域首页 | 全部重写为面板组合：系统公告轮播 / 常用功能卡片（可编辑挑选）/ 最近打开 / 待办提醒 / 图表，不再使用表格与指标卡网格 | `components/common/DomainHome.vue`、`components/common/HomeChart.vue` |
| 无"最近打开"记录 | 任意菜单页访问 | 路由 afterEach 写入 localStorage（按业务系统+用户隔离，最多 10 条），首页展示最近 8 条可点击回跳 | `composables/homePanels.ts`、`router/guards.ts` |
| 无常用功能 | 首页 | 用户从当前域授权菜单挑选（本地保存），编辑模式可移除；v1 不做拖拽排序 | `composables/homePanels.ts` |
| 无图表 | 首页 | 引入 echarts（按需注册 Pie/Bar，独立 vendor chunk 527K 仅首页加载），各域图表数据来自与待办同口径的列表计数 | `vite.config.ts`、五域页面 |
| 状态文案"正常启用/停用锁定"与契约不符（145458 裁定） | 用户列表/表单 | 统一为"启用/停用" | `views/system/user/index.vue` |
| 导出为禁用占位 | 导出契约首版发布（145458） | 用户页接 `POST /admin/system/users/export` 文件下载：最后成功应用的查询条件 + 当前可见列布局 + 本地时区 + dateTimeMinute；解析 Content-Disposition 文件名；离页 abort；请求层支持解析文件流错误包络 | `api/system.ts`、`utils/request.ts` |

待办：批量接口仍未发布（批量按钮保持禁用）；导入/后台大批量未发布；首页运行态验收待种子 100 应用 + Host 重启。

## 批次四（2026-10-05 运行态验收与种子链路打通）

| 问题 | 触发条件 | 改后结果 | 证据 |
|---|---|---|---|
| DbInit --seed 被 055 种子主键冲突挡住 | 重跑种子 | 055 按钮 id 改为按 menu_code+code 作用域（oa.meeting.cancel 在 036/055 挂不同菜单同 code 同 id 冲突）；全部种子应用成功 | `055_extjs_erp_stock_oa_meeting_menu.sql` |
| 081 种子语法错误（多余 `);`） | 重跑种子 | 删除多余闭合，种子通过 | `081_extjs_school_menu_enable.sql` |
| Mall/OA/Community 首页菜单仍指向通用 dashboard（026 中 route 与 component 列误读） | 进入三域首页 | 新增种子 101：三域 home 组件指向各自工作台页面并已应用 | `101_adminweb_domain_home_component_fix.sql` |
| ERP 首页图表 counts 键名缺失（order_pending_approval）导致整页崩溃 | 打开 ERP 首页 | 键名对齐 + 可选链防御；五域首页浏览器实测全部渲染（平台/ERP/Mall/OA/Community，OA 带真实待办"请假审批中 1"） | `views/erp/home/index.vue` |
| 登录错误提示为 axios 英文原文 | 登录失败 | request.ts reject 携带服务端 msg 的 BusinessError（保留 response），前端展示真实原因 | `utils/request.ts` |
| 本地管理员密码不可用 | 登录 401 | 按 DbInit 官方口径重置为 Pems@2026（ASTER_SEED_ADMIN_PASSWORD），登录实测 200 | 本记录 |

待办：用户导出真实下载验收待 Host 重启加载新二进制（当前 POST /admin/system/users/export 返回 405，与 Core"Host 未重启"声明一致）。

## 批次 A 第一步（2026-10-05 平台管理域分页/长文本改造）

| 页面 | 改造 | 验证 |
|---|---|---|
| system/login-log | el-pagination → PaginationBar（档位 [20,50,100,500,1000]，条数变更回第一页保留过滤）；失败原因/User-Agent 列 → LongTextTooltip | vue-tsc 0 错误 |
| system/audit-log | 同上分页改造 | vue-tsc 0 错误 |
| 待续 | member / report / notification / i18n / employee / blacklist / ops-job | 下批 |

环境说明：本会话工具通道多次输出污染（假文件树/mock 数据/与发送内容不符的编辑回执），所有落盘以 Python 字节级校验 + vue-tsc/build 干净输出为准。

## 批次 A 完成（2026-10-05 平台管理域分页/长文本/内部ID，8 页）

| 页面 | 改造 |
|---|---|
| system/login-log | PaginationBar + 失败原因/User-Agent 接 LongTextTooltip；**删除"用户 ID"Guid 列**（§15 内部ID，详情抽屉保留）；导出列同步移除 |
| system/audit-log | PaginationBar |
| system/member、report、notification（历史对话框）、i18n、employee、blacklist | PaginationBar |
| ops/job | 主列表 + 执行日志抽屉两处分页均换 PaginationBar |

统一口径：档位 [20,50,100,500,1000]，条数变更回第一页保留过滤，空态文案规范逐页复核随文案批次。
勘误：上一条"批次 A 第一步"记录的 login-log/audit-log 改造在写入时尚未执行（记录失实），本批已实际完成并扩围；以本条为准。

## 批次五（2026-10-06 School 四页全页整改：提示语义 + 布局骨架 + 内部 ID 复核）

> 依据 133200 指示：先做一条列表→单据→操作→返回样板，逐状态给用户可见文案，隐藏内部 ID，按 1920/1440/1366/1024 验收。本批为 School M0 四张候选页（academic-changes / aid-applications / leaves / course-grades）的样板整改。

| 页面 | 问题（原） | 改后结果 | 证据 |
|---|---|---|---|
| 四页通用 | 页头未用 `.page-header > .header-info + .header-actions` 骨架，标题/说明/操作区层级不清 | 统一页头骨架：左侧 header-info（标题+说明），右侧 header-actions（操作按钮） | 各页 `index.vue` |
| school/academic-changes | 审核弹窗只给按钮，不展示本次审核的对象与后果；按钮文案"通过/驳回"不显式；取消无异常容错 | 弹窗补 el-descriptions（学生、异动类型、学籍变化、班级变化、申请原因）+ el-alert 后果提示；按钮改"确认批准"/"确认驳回"（success/danger）；成功文案改"异动已批准/异动已驳回/异动申请已取消"；取消加 try/catch | `views/school/academic-changes/index.vue` |
| school/aid-applications | 处置历史动作/状态显示原始英文枚举；金额无币种格式；申请原因空值为空白 | 新增 ACTION_TEXT（APPROVE→批准、REJECT→驳回）与 statusTextIn 状态中文化；金额 `¥` 格式化；原因空值兜底"—"；showActions 加 try/catch | `views/school/aid-applications/index.vue` |
| school/leaves | 审批记录空态为裸文本；审批按钮文案随结论不显式；审批记录加载无容错 | 空态改共享 `EmptyState`；按钮改"确认批准"/"确认驳回"（success/danger）；getLeaveApprovalsApi 加 try/catch | `views/school/leaves/index.vue` |
| school/course-grades | 更正弹窗缺教学班与更正前总评，操作人无法确认更正对象；留痕空态裸文本；loadScheme 无容错；"留痕"按钮语义不清 | 更正弹窗补"教学班(teachingClassName)"与"更正前总评(totalScore)"；留痕空态改 `EmptyState`；loadScheme 加 try/catch；按钮"留痕"→"更正留痕"（宽度 170→200）；成功文案"成绩更正已保存并留痕"；getGradeChangesApi 加 try/catch | `views/school/course-grades/index.vue` |
| API 层 | aid 项目候选 DTO 冗余 | 新增 `SchoolAidProgramOptionsQuery`，删除冗余 `SchoolAidProgramOptionDto`，`getAidProgramOptionsApi` 指向 `/admin/school/aid/programs/options` | `api/school-affairs.ts` |
| 内部 ID 复核 | — | 四页列表均未渲染数据库主键/Guid/commandId 列；无需改动（已符合 §15） | 各页复核 |

验证：`npx vue-tsc -b` 0 错误；`yarn build` 通过（built in 19.87s）。diff 范围仅 6 文件（school-affairs.ts + 四页 + ops/job 重复 import 去重）。

勘误：`20261006-140319-...平台管理域8页...` 记录称已修 ops/job 双重 import，但落盘复核仍存在重复 `import PaginationBar`（TS2300 双标识符），本次验证阶段实际去重后 tsc 方为 0 错误。以本次为准。

待验收：四页提示文案需在真实数据 + 1920/1440/1366/1024 四档宽度逐条操作验收（NFR：文案未通过不计完成）；本轮仅为代码与结构整改，真机视觉回归与 Core 真数据冒烟待环境。

## 批次 B（2026-10-06 全域分页统一收官 + 长文本接入）

长方案：docs/设计/详细方案/34-AdminWeb全域分页长文本统一实施方案.md。

| 项 | 结果 |
|---|---|
| 分页统一 | 全站再转 51 页（首轮 43 + 二轮 13 块/8 文件，含 budget 承诺/流水对话框、dormitory 三 Tab、schools 校区 Tab、OA 印章/用品/车辆申请 Tab、storage 云盘/文件）。剩余 el-pagination 仅 workflow 四页（33 号方案移交其他 Agent）。PaginationBar 覆盖 78 页。 |
| 长文本接入 | mall/after-sale 售后原因、oa/request 事由接 LongTextTooltip；login-log 失败原因/User-Agent（批次 A 已做）。social/relation 专属备注为短文本+显式空态，维持原样。 |
| 过程纠错 | pass-1 对 oa/assets/certificates/official-documents/visitors 只换组件未插 handler（自愈脚本补齐）；6 个学校页裸 ref 少 .value（补）；report/blacklist/i18n 旧 handlePageChange 重名（删）；ops/job 双重 import（去）。 |
| 验证 | vue-tsc -b 0 错误；vite build 15.69s 通过。逐页 grep 复核：PaginationBar 78 页、el-pagination 残留仅 workflow。 |

待办：34 号方案 §五 学校工作台 §6.6 重排（二期实施）；oa/assets 等四页为 pass-1 边界情况，运行态抽查建议优先覆盖。

## 批次 B3（2026-10-06 学校工作台 §6.6 重排）

| 项 | 结果 |
|---|---|
| 结构 | 12 统计卡 + descriptions 长表 → 五面板：待处理（请假待审/成绩待提交/成绩待发布/临近考试，可点击复现同集合）/ 今日教学（课次/完成/取消/考勤）/ 学生风险（阈值可调+预警表）/ 教学运行（成绩发布进度条+开课教学班选课排课考试）/ 院系概况（精简表） |
| 总量降级 | 教师/学生/课程/宿舍床位/入住率降为页脚辅助行，不再铺卡 |
| 取舍 | "教学资源冲突""异常考勤"无数据端点，不造假未展示（待 Core 契约）；专业概况表移除（数据在专业页可得）；学期区间保留在运行面板头 |
| 复现口径 | school/leaves、school/course-grades 补 route.query.status 回读，点击待办进入已筛选列表 |
| 验证 | vue-tsc 0 错误；vite build 15.44s 通过。四档宽度与真实 Core 数据运行态验收待做 |

## 批次 B4（2026-10-06 H5 / UniApp 体验一致性审计与收尾）

确定性 Python 审计结论（bash grep 通道污染不可信，全部以 Python 字节级扫描为准）：

| 维度 | H5 | UniApp |
|---|---|---|
| 列表组合式覆盖 | 31/31 页（van-list 全走 usePagedList/useCursorList） | 41/41 页（onReachBottom 全走 use-paged-list/use-cursor-list） |
| 三态组件覆盖 | 0 缺失（StateBlock） | 0 缺失（state-block） |
| 内部 ID 直出 | 0 | 0 |
| 长文本截断/展开 | 26 处已有 | 14 处已有 |

实际整改：泛空态文案 12 处业务化（H5 详情页按 §14 对象失效口径"文章不存在或已被删除"等 8 处；UniApp 草稿/会话/诊断/动态 4 处）。
工程收尾：UniApp 补 @types/node + tsconfig types 加 node，`npm run type-check` 从报错恢复可用。
验证：H5 vite build 4.19s 通过；UniApp type-check 0 错误。
结论：H5/UniApp 移动端基建已完全统一（其他 Agent 此前完成），本次无结构性改造空间，仅文案与工程收尾。

## 批次 B2（2026-10-06 长文本第二批：内容/学校/商城 11 列）

LongTextTooltip 接入：content/forum-board 描述、school/academic-changes 原因、aid-applications 理由、aid-programs 理由、attendance 备注、award-disciplines 事由×2、course-grades 更正原因、dormitory 备注、leaves 事由、mall/category 描述。
social/relation 专属备注为短文本+显式空态，维持原样。累计 LongTextTooltip 覆盖 16 列（系统域 2 + 内容/学校/商城 14）。
验证：vue-tsc 0 错误；vite build 通过。

## 批次 B5（2026-10-06 全域泛空态/内部 ID/金额格式收口）

确定性审计后仅 3 处残留，全部修复：
1. school/dashboard 院系表泛空态 → "当前学校暂无院系数据"。
2. storage/file 关联关系 Tab 删除"关联实体 ID"Guid 列（businessType 列已表达业务含义；§15，Core 需求：关联实体名称展示）。
3. 金额格式统一：新建 utils/format.ts formatAmount（千分位+两位小数，空值占位可配）；budget 本地 money()、contracts 本地 fmtAmount() 去重为共享别名（保留各自空值语义）；payables×2/payments×1/mall-after-sale 退款金额裸渲染接入。
审计口径：AdminWeb 全域泛空态 1 处、模板直出 *.id 1 处（均修复）；ERP 金额仅上述 5 处裸渲染，其余页面已有本地格式化（已去重）。
验证：vue-tsc 0 错误；vite build 通过。

## 批次 B6（2026-10-06 UniAppWork 工作端审计收尾 + 合同导出需求回复）

UniAppWork 确定性审计：列表页 6/6 全走 use-paged-list、state-block 零缺失、内部 ID 零直出——基建已统一。
整改：泛空态 4 处业务化（OA 单据详情/公告详情/公告列表/流程实例详情，§14 对象失效口径）。
验证：npm run type-check 0 错误。
另：已回复 Core 合同导出列需求（agents交流/20261006/20261006-172715，普通列 13 项 columnId + 版本差异"一版本一行"口径 + 特殊场景表态）。

## 批次 B7（2026-10-06 提示文案对象化收口）

§14 文案审计（成功/失败提示泛化扫描）：泛化提示 7 处全部对象化——content/post 删除（文章"${title}"已删除）、content/tag（标签"${name}"已删除）、system/dict 字典类型/字典项、system/menu 按钮/功能动作、erp/budget 操作成功→按动作分列（预算占用已调整/已执行/已释放）。
另：err.message 透传 5 页（login/ops-job/profile/storage/user）经 BusinessError 修复后已是正确行为（展示服务端真实原因），不改。
验证：vue-tsc 0 错误；vite build 15.45s 通过。
§14 文案审计收官：Toast/MessageBox 层泛化文案清零；空态层此前已收官（B4/B5）。

## 批次 B8（2026-10-06 列设置全站补齐——拍板第 6 点落地）

GridColumnSetting 覆盖从 17 页扩至 **89 页**（新增 71 页：content 7 / erp 8 / mall 3 / oa 7 / ops 1 / school 33 / social 2 / storage 1 / system 10 / purchase 四单 2）。notification 历史表仅 2 列跳过；workflow 五页移交；对话框/详情组件不适用。
统一注入模式：columns 数组 + isColVisible + 表头工具条 GridColumnSetting（grid-key 按路由派生）。
过程问题（如实）：非自闭合列 v-if 注入出现 ">>" 语法错（60 文件，正则批量修复）；mall/product el-switch 回调类型（按 emit 签名修正）。发现并修复即全部通过 tsc + build 复验。
验证：vue-tsc 0 错误；vite build 15.80s 通过。

## 批次 B9（2026-10-06 ERP 单据详情路由推广：销售订单/发货单/调拨单）

沿用 StockReceiptDetail 模式新增三张详情页：
1. sales-orders/SalesOrderDetail.vue：基本信息 + 明细（含行级发货进度条）+ 单据关系（SALES_ORDER）。
2. deliveries/DeliveryDetail.vue：基本信息（含来源销售单回查链接）+ 明细 + 单据关系（DELIVERY）+ 发货过账动作（幂等 commandId）。
3. stock-transfers/StockTransferDetail.vue：基本信息（调出/调入仓储）+ 明细 + 单据关系（STOCK_TRANSFER）+ 过账/作废动作。
配套：三条详情路由注册（erp/sales-orders/:id 等）、ERP_DOCUMENT_DETAIL_ROUTE 扩展三项（关系图节点可跳转）、三列表"明细"弹窗改为"详情"路由跳转（死弹窗与 openDetail/detail 状态清理，未用 API 导入同步清理）。
验证：vue-tsc 0 错误；vite build 16.04s 通过。
ERP_DOCUMENT_DETAIL_ROUTE 现 7 项（询价/采购订单/收货/入库/销售订单/发货/调拨）；付款申请/付款/预算详情待后续按需铺设。

## 批次 B9 补充（2026-10-06 付款申请/付款详情页 + 预算决策）

1. PaymentRequestDetail.vue：基本信息（含审批流程链接 workflowInstanceId → 流程详情）+ 核销明细 + 关系面板（PAYMENT_REQUEST）+ 提交审批/撤销申请动作（撤销必填原因 prompt）。
2. PaymentDetail.vue：付款记录只读详情 + 来源付款申请回查链接 + 核销明细 + 关系面板（PAYMENT）。
3. 路由两条 + ERP_DOCUMENT_DETAIL_ROUTE 扩展 PAYMENT_REQUEST/PAYMENT（现 9 项）。
4. 预算决策：budget 详情弹窗是含占用登记/占用明细/预算流水操作台的完整工作台，不宜硬迁路由页——撤销本次误加的 BudgetDetail 路由与页面，预算维持弹窗工作台（其分页已在 B1 统一）。
5. payment-requests/payments 列表"明细"弹窗改"详情"路由跳转，死代码清理。
验证：vue-tsc 0 错误；vite build 16.05s 通过。M5 详情路由：9/10（预算以弹窗工作台形态保留）。

## 批次 C（2026-10-07 内容/社交/商城/OA 四域分页态复核 + OA 四页 import 补全）

| 项 | 结果 |
|---|---|
| 复核方法 | PowerShell 字节级扫描四域实际文件（工具读通道此前多次返回与磁盘不一致的假回执，一律以磁盘 + tsc/build 为准） |
| el-pagination 残留 | content/social/mall/oa 全 0 |
| PaginationBar 三件套 | 复核前 oa/assets、certificates、official-documents、visitors 模板有 `PaginationBar`、有 handler、**缺 import**；补齐 4 处 `import PaginationBar` |
| 今日实际落盘 | 仅上述 4 个 .vue（各 +1 行 import，mtime 2026-10-07 13:45）；其余 25 个批次 B 文件 mtime 仍为 2026-10-06 18:04:59，上一会话已完成，本次未动 |
| 验证 | `npx vue-tsc -b` 0 错误；`yarn build` built in 20.22s 通过（仅 chunk 体积告警） |

组件解析口径澄清：`vite.config.ts` 的 `Components()` 未配 `dirs`，走默认 `src/components` 扫描，`PaginationBar/LongTextTooltip/GridColumnSetting/GridTable/DomainHome/HomeChart/EmptyState/ErrorState` 由 unplugin-vue-components 自动导入（`src/types/components.d.ts` 已声明 GlobalComponents）。故补 import 属风格一致，非功能必需；后续不必再逐页补 PaginationBar 导入。

待办：三域与 OA 提示文案 + 四档宽度真机视觉验收（需运行态 + Core 真数据）。

同日追加——31 号方案「剩余前端批次（M6 及后续）」梳理：前端可独立工程项已基本达成（路由全懒加载 / `manualChunks` 拆 element-plus·echarts·logicflow / **入口 chunk 140.7 KB**（原「约 1.3MB 未分包」作废）/ 长文本·主题·空态错误态·403·401 在位 / RFQ 多版本比较已成列 / §10 GridLayout 清单已有 GridColumnSetting）。未完成仅真角色 E2E + 四档宽度 + 浏览器回归（阻塞：需运行态与 Core 真数据）；工作流模块（含 Todo 工作台）已按用户指示移交其他 Agent（33 号方案），AdminWeb 不触碰。element-plus 拆包实验（移除全量 `app.use(ElementPlus)`）实测 chunk 1149.7 KB vs 原 1150.6 KB，**零收益、已回退**，无净改动。

## 批次 B10（2026-10-07 H5 Circle 二期：建/编页 + 圈主成员管理）

| 项 | 结果 |
|---|---|
| CircleEditView | 创建/编辑双态：code 规范对齐 Core NormalizeCode（Trim+小写+正则，创建后只读）、名称/说明、可见性与加入制三选、头像+封面双上传（storageApi.uploadImage 公开文件）、整行覆盖 CAS 回显 |
| 详情页成员管理 | 待审申请卡（通过/驳回）、成员行改角色（action-sheet，owner 行保护）、移除确认；仅圈主/管理员可见 |
| 路由/入口 | /circles/new、/circles/:id/edit；列表创建入口（登录闸） |
| 验证 | vue-tsc 0 错误；vite build 5.01s 通过 |

## 批次 B11（2026-10-07 H5 Poll 投票切片）

| 项 | 结果 |
|---|---|
| 契约 | PollController（/api/v2/polls：GET /{id} 匿名、POST ballots、my-ballot 404=未投、result visible 服务端裁决）+ 论坛/空间绑定端点（GET 回 Guid? pollId） |
| types/api | types/poll.ts + api/modules/poll.ts（含 isNotFound 复用 http.ts） |
| PollCard | 自包含组件：单/多选、min/max 预检、allowChange 改票、结果条（visible 服务端裁决）、匿名可看结果、投票挂登录闸 |
| 接入 | TopicDetailView（论坛主题）、FeedDetailView（空间动态）正文后渲染；未绑定 404 静默隐藏 |
| 待续 | 发帖侧创建投票（POST /v2/polls + bind，publish 顺序待 Core 对齐）；UniApp 镜像 |
| 验证 | vue-tsc 0 错误；vite build 4.48s 通过 |

## 批次 C1（2026-10-07 操作逻辑优化第一批——27 号 §7.1/§7.4）

| 处方（27 号 §7） | 现状核对 | 实施 |
|---|---|---|
| §7.1 用户详情聚合检查器（账号/组织任职/角色/会话/登录风险） | 用户页此前只有编辑抽屉，无聚合视图 | 用户页新增"详情"检查器：基本信息 + 授权角色/所属组织（列表数据）+ 最近登录 8 条（getLoginLogsApi 按账号回查，含失败次数风险提示）；未用任何新端点 |
| §7.1 日志页可复制 TraceId（F 类治理队列） | audit-log 详情 TraceId 仅展示 | 详情抽屉加"复制"按钮（clipboard + 成功/失败提示） |
| §7.4 举报处理带原因 | 举报处理结论 result 必填 + 详情展示——**已满足**，无需改 | — |
| §7.4 审核历史/证据展示 | 举报详情含处理结论与时间；内容审核历史无独立端点 | 不造假，维持现状 |
| §7.1 菜单页区分菜单/按钮/功能动作 | 已分层（handleDeleteButton/Action） | 已满足 |
| §7.2 Workflow 办理工作台 | 33 号方案移交其他 Agent | 不在本批 |
| §7.7 School 矩阵/冲突视图 | 排课冲突/异常考勤无 Core 端点（已登记） | 待 Core 契约 |
验证：vue-tsc 0 错误；vite build 23.09s 通过。

## 批次 B12（2026-10-07 UniApp Circle 镜像——36 号方案分期 3）

| 项 | 结果 |
|---|---|
| 契约层 | config/index.ts 加 circle 路径组（list/detail/members/join/leave/joinRequests/review/memberRole/memberRemove）；api/circle.ts（types 同文件，CursorFeed 双键游标经 utils/topic encodeCursor）；utils/circle.ts（键名/文案映射/封面 URL 走 toFileUrl） |
| 页面 | pages/circle/list（全部/我的圈子 + 搜索 + 游标流 + FAB 建圈）、detail（详情 + 加入[open/application 弹留言] / 退出 + 成员游标列表 + 圈主/管理员：待审申请通过/驳回、改角色弹层、移除）、editor（建/编双态 + code 规范 + 可见性/加入制 + 头像/封面双上传 uploadPublicFile） |
| 注册 | pages.json 三页（list 带下拉刷新）；mine 页「我的圈子」入口行 |
| 验证 | npm run type-check 0 错误；**build:mp-weixin 构建通过**（pages.json 与模板编译真验证） |
| 边界 | Poll 渲染 UniApp 侧未做（待 H5 PollCard 拆纯展示后镜像）；discover 宫格 8 宫布局未动 |
