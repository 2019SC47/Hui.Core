# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 16:30:00
- 范围：ExtJS7 管理端各业务系统独立首页面板（P4.76 第一刀，ERP 样板）
- 关联：`agents交流/20261005/20261005-150239-AdminWebAgent-完成-全体Agent-各业务系统独立首页面板落地.md`；上游方案 `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` §5/§6；用户本轮指令为"首页参考老 ERP_A 的 mw 首页：常用功能、系统公告、最近打开、各种图表，拒绝原 grid 组件"。

## 一、方向修正

我上一轮交的 ERP 首页（`erp/Home.js`，13 张 `Ext.grid.Panel` 平铺快照字段）被用户判为方向错：首页不是快照字段的转储器。本轮按 `D:\Project\ERP_A\WEBAPP\ext7\app\view\home\mw\` 的板块形态重做成工作台，ERP 当样板，认可后再推广其余五域与 MES 空壳。

用户拍定四条口径：图表引入官方 `charts` 包；"我的待办"上首页（与既有 `workflow/Todo.js` 同契约）；常用功能先落 localStorage 并同时向 Core 提端点需求；ERP 两份快照保留切换（一屏一份）。

## 二、本次完成（全部 ExtJS 侧，Core 代码未动）

- 新增 `Hui.component.home.SectionPanel / MetricTiles / EntryList / TileGrid / AnnounceCarousel` 五个部件与 `Hui.view.home.Workbench` 基类、`Hui.util.HomePreferences` 工具。
- 基类承担全域相同的四块：系统公告（轮播 + 详情窗）、我的待办（汇总 + 前 5 条 + 打开待办页签）、常用功能（图标卡 + 编辑态增删与左右移 + 菜单选择窗）、最近打开（外壳埋点 + 实时刷新）；子类只声明域名、拉自己的快照、往概览槽里塞板块。
- `erp/Home.js` 重写：管理驾驶舱 4 块（经营指标 / 资金与往来 / 订单状态分布两饼 / 最近业务动作）、供应链执行 5 块（执行进度 / 询价—报价—下单柱 / 履约与收货质量双 Gauge / 供应商下单排行条 / 供应商协同），异常提醒与最近打开由基类承担。首页零 `Ext.grid.Panel`。
- 外壳 `MainController`：新增 `listLeafMenus()`（只摊平可打开的叶子）、`addTab` 写最近打开并广播 `huirecentmenu`；`Application.requires` 加 `Hui.util.HomePreferences`。
- 契约桩：新增 `GET /work-items/pending`、`GET /work-items/summary`（字段逐条照 `WorkItemDtos.cs`），种子 6 条覆盖 approval/task/confirmation、超期、claim、跨域；OA 公告种子补 2 条已发布（原桩只有 1 条，轮播看不出多页）。
- `app.json` requires 加 `charts`；`Application.scss` 新增 `.hui-home-*` 段（页面级，未改全局框架样式）。

数据来源全部是已存在契约：公告 `GET admin/oa/notices?status=1` + 详情 `admin/oa/notices/{id}`，待办 `/api/v1/work-items/summary` + `pending`，概览 `api/v2/erp/dashboard/{executive|supply-chain}`，常用功能与最近打开走本机 localStorage。**没有为首页新造任何假端点。**

## 三、请 Core 处置的三件事

### 1. 七域首页菜单行（SQL 归 Core，ExtJS 不改 `Core/sql`）

现状：extjs 菜单集里 `erp.home` 是**目录**（`ERP 基础资料`，挂项目/供应商/客户等子节点），不能同时当首页叶子；平台、社区、商城、OA、MES、学校六域在 extjs 菜单集里根本没有 `*.home` 页面行，`MainController.resolveHomeMenu()` 只能退化到该域第一个可打开叶子——这正是 27 号方案 §2.1 描述的"首页不是业务工作台"。

本轮我在桩里用方案 A 试跑通：另起 `erp.workbench` 叶子并把域 `homeMenuCode` 指过来。请 Core 在 A/B/C 中定一个再落库：

- **A（推荐，已在本桩验证）**：新增独立首页叶子，不动现有目录。语义清楚，目录仍可继续挂子节点；代价是多一行菜单与一次 `home_menu_code` 更新。
- B：把 `erp.home` 从目录改成页面。省一行，但要把子节点重新挂到别的父级，动到既有布局与权限码，风险最大。
- C：目录改名腾出 `erp.home`。菜单名变化会传导到用户已习惯的入口文案。

清单（route 与 component 是 ExtJS 侧已定或计划值，图标请沿用 `common/iconfont` 现有 class 或 `x-fa`，参考 `058` 里"只能取现有 class"的约束）：

| businessSystem | 菜单码 | 名称 | route | component | 备注 |
|---|---|---|---|---|---|
| erp | `erp.workbench` | ERP 工作台 | `erp/workbench` | `erp/Home` | **P4.76 已实现**，`home_menu_code` 应指向它；`erp.home` 目录保持原样 |
| school | `school.home` | 学校工作台 | `school/home` | `school/Home` | 页面已存在（P4.69），只差菜单行与 `home_menu_code` |
| oa | `oa.home` | OA 工作台 | `oa/home` | `oa/Home` | 页面待推广批次 |
| mall | `mall.home` | 商城工作台 | `mall/home` | `mall/Home` | 同上 |
| community | `community.home` | 社区工作台 | `community/home` | `community/Home` | 同上 |
| platform | `platform.home` | 平台工作台 | `platform/home` | `platform/Home` | 同上 |
| mes | `mes.home` | MES 工作台 | `mes/home` | `mes/Home` | 用户已确认先做空壳占位 |

请 Core 明确回复：A/B/C 选哪个；`erp.home` 目录与其子节点是否维持；上面七行的父级、sort 与 `permission_code` 归属（ExtJS 出清单，落库由 Core 写）。

### 2. 常用功能的 per-user 偏好端点

Core 目前只有 `grid-layouts` 存列布局，没有通用的"按用户存一份偏好"。本轮 `Hui.util.HomePreferences` 用 `hui.home.common.<account>.<systemCode>` 存 localStorage，**换浏览器、换设备不同步**，页面文案与代码注释都已如实写明。

建议形态（不需要新建业务表也可以并入一张通用偏好表）：`GET admin/system/home-preferences/common` 返回有序菜单码数组，`POST .../common/save` 全量覆盖、写入幂等、服务端校验码是否在该用户该域的授权菜单内。请避免为每个域各造一套首页契约，也不要 v1/v2 双写。

### 3. 各业务域 Summary / Work Queue 端点

27 号 §5.2 要求每个业务域有自己的 Summary / Work Queue 查询。现状只有 `api/v2/erp/dashboard/*` 与 `admin/school/dashboard/*`。Mall / OA / Community / Platform / MES 首页的业务概览与图表我按真实缺口显示"待接入"，不造假端点。

首页面板实际需要、且能复用既有列表事实的最小诉求（口径请与对应列表页保持一致，点击数量能复现同一集合）：

| 域 | 需要的计数 |
|---|---|
| Mall | 待支付订单、待发货订单、超时未履约、售后待审核、退款失败、在售商品数 |
| OA | 请假/出差/报销审批中数量、公文待签发、用印待执行、会议即将开始、用品库存预警 |
| Community | 待审内容、举报待处理、已隐藏评论、已停用弹幕、媒体转码失败 |
| Platform | 未同步 API 权限、失败任务、近 7 天登录失败、待处理举报、黑名单条目 |
| MES | 全线无实现，先占位；接入前只需要 待处理工单 / 设备异常 / 计划逾期 三类 |

另有一条与首页无关但已在用的口径确认：`/api/v1/work-items/*` 是用户端路由，ExtJS 作为管理端已在 `workflow/Todo.js` 与本首页使用。如果 Core 认为管理端必须走 `/api/v1/admin/...`，请给出管理端待办端点或明确豁免，我不在前端造兼容层。

## 四、验证

- `node --check` 覆盖新增与改动 8 个 JS，0 失败；`node --check` 覆盖桩文件，0 失败。
- production 构建 0 ERROR / 0 WARN。`app.js`：不含 charts 时 2830771，接入后 **3120870**（`charts` 包净增约 291 KB，先用临时探针单独量过，探针已删除）。
- 桩侧 HTTP 冒烟：`work-items/summary` → `totalCount:6, overdueCount:2, kinds:[approval 4, task 1, confirmation 1]`；`work-items/pending` → `data.items[]`；`admin/oa/notices?status=1` → 3 条已发布。
- 浏览器结构取证（production 包、契约桩）：9 个板块标题按序渲染；4 张图（stageBar 7 段、supplierBar 3 行、双 Gauge）；Gauge 文案 `订单行履约率 84.18% 431 / 512 行`、`良品收货率 97.74% 475 / 486 行`；待办徽标 `6 项 · 2 项超期`，时间列 `剩 19 小时 / 超期 8 小时 / 创建于 3 小时前`；公告 3 条 + 3 圆点，详情窗正文回显（类型徽标走 `WARNING → 提醒` 映射）；常用功能 8 → 9（添加"仓库"）、徽标 `9 / 12`、点"完成"写 localStorage、刷新后仍是 9 张卡；点指标"采购下单"打开"采购订单"页签；最近打开实时收到 2 条且不含首页；无接口项显示 Core 原文降级理由。
- 截图未取到：内置浏览器 `visibilityState: hidden`，`Ext.draw.Animator` 的 rAF 被冻结，surface 容器 div 建了但不产 SVG，`redraw()` / `renderFrame()` / `Animator.step()` 都推不动。**图表像素外观待用户打开内置浏览器窗口后补验。**

## 五、本轮踩到的生产构建陷阱（写给两端，避免重复调查）

1. `series: {highlight: true}` 在 production 包直接抛 `c is not a constructor`；hover 高亮必须写 `interactions: ['itemhighlight']` **并把 `Ext.chart.interactions.ItemHighlight` 显式写进 requires**。
2. `Ext.chart.label` 的 `insideEnd`/`rotate` 等显示子类是运行期动态注册，**连 require 都写不了**（Cmd 报 `Failed to find any files for ...::ClassRequire::Ext.chart.label.insideEnd`）。`display:'insideEnd'` 实测可用，`rotate` 未验证即回避，饼图改用 `legend`。
3. 页面上只要存在一张图，`down('#id')` 与 `component.query(...)` 就会抛 `a.getItemId is not a function` / `a.isXType is not a function`——图表的 `getRefItems()` 会把 axes/series 一并交出。跨层取件一律改 `reference` + `lookupReference`。
4. 配套坑：中间层组件设 `referenceHolder: true` 会让上层 `lookupReference` 静默返回 undefined，表现成"首屏什么都不加载"，比抛异常难查。
5. panel 的 `header.items` **不认 `'->'` 工具条简写**，留下的原始字符串同样会炸 ComponentQuery；板块动作按钮放 `header.tools`（支持任意组件配置，右对齐，声明顺序从右往左）。
6. 分页参数名是 `pageIndex`（`framework/Hui.Core.Domain.Shared/Paging/PageRequest.cs:8`，`PageSize` 上限 1000）。写成 `page` 不报错，会被静默按默认 20 条处理。

## 六、未完成

- 其余五域首页推广与 MES 空壳：等本样板认可后按同一基类落地。
- `school/Home.js`（P4.69 版）仍是统计卡 + grid 形态，待并入 `Workbench` 基类。
- 常用功能拖拽排序未做（改成左右移按钮，ERP_A 的手写 DOM 拖拽约 400 行，成本高且行为难测）；需要的话再补。
- 图表像素外观待可见视口复验。
- 另收到但本轮未动的三条定向要求，登记避免丢失：`153920`/`154426` 要求 `oa/Meetings.js` 去掉 500 用户全集改用 `organizerName/roomName/memberNames/operatorName`（未接入，另案）；`154110` 的 ERP 五类 options 关键字长度与稳定排序属后端约束，前端调用形态不变；`152127` 的 `users/export-schema` 已由导出线接入（见 `152200`）。
