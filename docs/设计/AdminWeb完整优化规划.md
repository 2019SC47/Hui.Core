# AdminWeb 完整优化规划

> 状态：已完成审计，第一阶段主框架工作区链路实施中。
>
> 范围：`PEMS/AdminWeb`。
>
> 本轮只确定优化方向和实施顺序，不修改 AdminWeb 源码。

## 1. 规划结论

AdminWeb 不需要推倒重写。

当前 Vue 3、Vite、Pinia、Vue Router、Element Plus、Axios 基础框架可以继续使用。动态菜单、内部员工登录、Refresh Token、按钮权限、Loading / Empty / Error、业务系统切换等基础能力也已经具备。

当前真正需要处理的是三类问题：

1. **最新 Core 契约已经变化，但部分 AdminWeb 页面仍停在旧模型。**
2. **业务功能已经很多，但主框架、Dashboard 和页面样式仍有明显模板感。**
3. **历史 Mock、演示逻辑和旧 Workflow V1 结论仍残留在文档或局部代码里。**

因此本轮采用“先修契约和工作区，再统一体验，最后扩业务系统”的方式。

不做大规模重构，不重建前端架构，不重新封装一套 CRUD 框架。

---

## 2. 本规划采用的最新口径

发生冲突时，按以下优先级判断：

1. 当前 Core 实际 Controller / DTO / Service。
2. `docs/设计/多业务系统与多客户端架构.md`。
3. 2026-09-27 最新 Agent 契约通知。
4. `docs/UI设计规范.md`。
5. 旧 `docs/开发路线-AdminWeb.md`、`docs/AdminWeb-System接口对接.md` 仅作历史参考。

当前已经确认的关键变化：

- `systemCode` 只表示客户端技术实现，AdminWeb 固定为 `admin`。
- `businessSystemCode` 表示 `platform / community / mall / oa / erp / mes / school` 等业务系统。
- AdminWeb 与 ExtJS 是同一套管理端逻辑页面的不同技术实现。
- 同一逻辑页面使用相同菜单编码、业务权限码和 Core API。
- 菜单、业务首页、Tab 工作区和 GridLayout 必须按 `businessSystemCode` 隔离。
- GridLayout 正式范围为：

```text
systemCode
+ businessSystemCode
+ menuCode
+ gridKey
+ sceneKey
```

- Workflow V1 Designer 不再扩展，后续设计器直接接 Workflow V2 Application Designer 契约。
- 正式 AdminWeb 不再保留运行期 Mock fallback。

---

## 3. 当前项目真实状态

技术栈：

```text
Vue 3.5
TypeScript 5.7
Vite 6
Pinia 2.3
Vue Router 4.5
Element Plus 2.9
Axios 1.7
LogicFlow 2.x
Yarn
```

当前 `src/views` 约 43 个页面，已经覆盖：

- System。
- 内容治理。
- 社交与 Chat 治理。
- Storage。
- Quartz Job。
- Mall。
- 会员。
- ERP 早期页面。
- Workflow V1 / Todo。

目前已经具备的正确基础：

- 内部员工两步组织登录。
- Access Token + Refresh Token。
- 401 并发刷新与请求重放。
- `auth/me` 当前身份。
- `my-business-systems`。
- `my-tree?systemCode=&businessSystemCode=`。
- `my-permissions`。
- 菜单生成动态路由。
- Sidebar 使用同一菜单树。
- `v-permission` 按钮权限。
- 业务系统切换入口。
- Empty / Error 公共状态组件。
- common/iconfont 已接入。

这些能力保留，不重新造轮子。

---

## 4. 当前最高优先级问题

### 4.1 动态路由注销链存在风险

`permissionStore.setupRoutes()` 会记录并删除已注册动态路由。

但当前 `resetRoutes()` 只清：

```text
menus
businessSystemCode
isRoutesLoaded
registeredNames
```

没有在 Router 中真正反注册旧路由。

退出登录后又会丢掉 `registeredNames`，下一名用户登录时可能无法清理上一名用户动态路由。

这属于权限边界问题，必须在视觉优化之前修复。

目标：

- 动态路由注册和注销由同一处负责。
- Logout、Token 彻底失效、业务系统切换都必须正确清理旧路由。
- 新用户登录后不存在上一用户残留业务路由。

### 4.2 静态 Dashboard 与业务系统首页冲突

现在 `/dashboard` 是静态路由，并且：

- `/` 固定重定向 `/dashboard`。
- Tabs 默认固定一个 Dashboard。
- “关闭全部标签”回 `/dashboard`。

但最新架构已经要求每个业务系统拥有自己的：

```text
homeMenuCode
```

例如：

```text
platform.home
community.home
mall.home
oa.home
erp.home
mes.home
school.home
```

因此不再把 `/dashboard` 作为所有业务系统的固定首页。

目标：

```text
登录
→ 获取业务系统
→ 确定当前 businessSystemCode
→ 加载该业务系统菜单
→ 按 homeMenuCode 定位当前客户端的首页路由
```

### 4.3 Tab 没有按业务系统隔离

当前 Tabs：

- 固定 Dashboard。
- 所有业务系统共用 `visitedTabs`。
- 切系统时直接 `closeAllTabs()`。

最新契约要求工作区按：

```text
systemCode + businessSystemCode
```

隔离。

目标：

- 每个业务系统拥有自己的 Tab 状态。
- 切换 ERP → OA → ERP 时，可恢复 ERP 自己的工作区。
- 不跨业务系统保留无权限 Tab。
- 首页 Tab 是否固定，由当前业务系统 `homeMenuCode` 决定，不固定写死 Dashboard。

### 4.4 菜单管理页仍是旧单维模型

当前菜单管理页只选择：

```text
systemCode
```

缺少：

```text
businessSystemCode
```

并且当前页面把 `code` 直接显示为“权限编码”。

最新 Core 已经明确区分：

```text
code            = 逻辑页面编码
permissionCode  = 页面业务权限编码
```

当前页面必须升级。

目标：

```text
客户端：AdminWeb / ExtJS / ...
业务系统：Platform / Community / Mall / OA / ERP / ...
                    ↓
                 菜单树
```

菜单属性至少区分：

- 菜单名称。
- 逻辑页面编码 `code`。
- 页面权限编码 `permissionCode`。
- `systemCode`。
- `businessSystemCode`。
- route。
- component。
- icon。
- sort。
- visible。
- enabled。

AdminWeb / ExtJS 同一业务页面的 `code / permissionCode` 相同，仅 route / component 可不同。

### 4.5 角色权限目前存在硬编码权限清单

当前角色页面的 `commonPermList` 只写死少量 System 权限。

随着 Community、Mall、OA、ERP、School 等系统加入，这种方式无法继续维护。

正式方案不做复杂“权限设计器”。

角色页只需要：

```text
角色基础资料
+ 业务系统分组
+ 页面权限
+ 页面内操作权限
```

权限清单必须来自 Core 的真实权限资源，不能在页面硬编码。

当前 Core 已有 `my-permissions`，但它是当前用户权限，不是角色授权使用的完整权限目录。

实施前需要确认 Core 是否已有完整权限目录接口；没有时再向 Core 提最小接口诉求。

前端不自行从路由文件和 JS 代码扫描权限码。

### 4.6 GridLayout 目前仍是“服务端 API + 本地组件”两套逻辑

当前已经存在：

```text
src/api/gridLayout.ts
```

但 `GridColumnSetting.vue` 实际仍然使用：

```text
localStorage
```

保存列显示偏好。

这与 Core 已落地的 GridLayout 契约不一致。

另外当前 `gridLayout.ts` 仍未完整带上最新：

```text
systemCode
businessSystemCode
```

目标是统一成：

```text
当前 route/menu
→ menuCode
→ systemCode=admin
→ businessSystemCode=current workspace
→ gridKey
→ sceneKey
→ Core GridLayout Context
```

正式来源为 Core。

本地缓存只允许作为性能缓存，不能再成为另一份事实来源。

### 4.7 Workflow V1 Designer 已经过期

当前：

```text
src/views/workflow/designer/index.vue
```

仍然是大型 V1 LogicFlow 设计器，并包含前端流程仿真等旧能力。

最新结论已经明确：

- 不继续扩 V1。
- LogicFlow 只负责 Flow 编辑态。
- Runtime Definition 由 Core Compiler 生成。
- Rule 使用 AST。
- Value 使用安全 Value AST。
- Data / Form / UI Schema 分离。
- Business Bound 复杂 ERP 页面不动态表单化。
- Validate / Preview 必须调用 Core。

因此旧页面后续是“替换”，不是“继续优化”。

### 4.8 登录页仍残留开发账号行为

当前登录页存在：

- placeholder 提示 `admin / 123456`。
- admin / user 快捷填充。
- 记住账号后自动把密码赋为 `123456`。

正式管理端必须移除。

只保留：

- 记住账号。
- 不保存密码。
- 两步内部员工认证。
- 组织选择。
- 原目标路由 redirect。

---

## 5. 目标主流程

最终 AdminWeb 登录后的主流程：

```text
内部员工登录
  ↓
GET /auth/me
  ↓
GET my-business-systems?systemCode=admin
  ↓
恢复 / 选择 businessSystemCode
  ↓
GET my-tree?systemCode=admin&businessSystemCode=xxx
  +
GET my-permissions
  ↓
生成 Sidebar + Dynamic Router
  ↓
按 homeMenuCode 定位首页
  ↓
恢复该业务系统 Tabs
  ↓
进入业务工作区
```

全程只有一份菜单数据。

```text
Core sys_menu
   ↓
Menu API
   ↓
permissionStore
   ├─ Sidebar
   ├─ Router
   ├─ Breadcrumb
   └─ Home Resolver
```

禁止重新维护：

- 静态业务路由表。
- 静态 Sidebar 菜单表。
- 静态权限菜单映射。

---

## 6. 组织与业务系统两个上下文

AdminWeb 后续同时存在两个切换维度：

```text
组织身份
businessSystemCode
```

两者不能混在一起。

### 6.1 组织切换

最新约定：登录后免密切换组织。

规划接口：

```text
GET  /api/v1/admin/system/orgs/mine
POST /api/v1/admin/system/orgs/switch
```

切组织成功后：

```text
替换 Access / Refresh Token
→ 清当前组织缓存
→ 重新加载 business systems
→ 重新选择合法 businessSystemCode
→ 重新加载 menu / permission / route / tabs
```

当前 Core 尚未看到这两个端点正式实现。

因此 AdminWeb 暂不造临时接口，待 Core 落地后直接接。

### 6.2 业务系统切换

当前已经可以实施。

切换时：

```text
切 businessSystemCode
→ 清理旧系统动态路由
→ 加载新菜单
→ 恢复新系统 Tab 工作区
→ 进入 homeMenuCode
```

---

## 7. 路由优化

### 7.1 固定路由

固定路由尽量只保留：

```text
/login
/403
/404
/
/profile
```

业务页面全部由 Core 菜单动态注册。

不再把某个业务 Dashboard 固定写进 `constantRoutes`。

### 7.2 动态路由注册

需要补强：

- 组件路径不存在时明确报错，不静默生成空 component。
- 菜单 route 重复时给开发错误提示。
- 菜单 code 转 route name 必须稳定且唯一。
- 目录节点与叶子节点行为明确。
- catch-all 必须在动态路由加载后再生效。
- Logout 必须真正 remove 动态路由。

### 7.3 直接 URL

必须支持：

```text
刷新 /erp/xxx
```

流程：

```text
加载身份
→ 加载 workspace
→ 注册动态路由
→ replace 原 URL
```

无权限页面返回 403 / 无菜单路由，不允许仅靠“隐藏 Sidebar”保护。

---

## 8. Sidebar 优化

当前深色侧栏、渐变高亮、阴影激活项有明显传统后台模板感。

建议改为：

> 浅色现代企业管理端 + 轻量品牌色。

默认风格：

- 侧栏浅色。
- 当前项使用轻微主色背景。
- 当前项文字使用主色。
- 不使用大面积渐变。
- 不使用高亮阴影块。
- 一级 / 二级层级通过缩进和字重区分。
- 菜单业务图标优先 common/iconfont。

侧栏宽度可继续保留 220～240px，不为了“现代化”做极窄图标栏。

折叠功能保留。

---

## 9. Header 优化

Header 只保留真正高频的上下文和操作：

```text
折叠菜单
面包屑
当前组织（接口落地后）
当前业务系统
少量系统操作
用户菜单
```

当前主题设置包含：

- Dark。
- 6 款主色。
- Compact。
- Sidebar collapse。

建议收口：

- Dark 保留。
- Compact 保留。
- Sidebar 折叠仍由 Header 快捷按钮控制。
- 6 色调色板降级为低频设置，避免 Header 过度“主题工具箱化”。
- Fullscreen 可保留，但不需要高视觉权重。

Header 的重点应是“当前工作上下文”，不是皮肤设置。

---

## 10. Tabs 与 Breadcrumb

### Tabs

目标：

- 业务系统隔离。
- 支持恢复工作区。
- 首页 Tab 使用当前系统 `homeMenuCode`。
- 切换业务系统不串页。
- 关闭当前 Tab 后回最近有效 Tab。
- 关闭全部后回当前业务系统首页。

不增加复杂 Tab 分组、拖拽、固定多行等能力。

### Breadcrumb

继续基于动态 Route matched。

需要保证：

- 与菜单父子层级一致。
- 目录节点能正确回到合法页面。
- 不显示 Layout 空壳。
- 业务系统切换后不会残留旧层级。

---

## 11. 权限体系优化

### 页面权限

动态路由使用菜单：

```text
permissionCode
```

不要默认把 `code` 当权限码。

### 按钮权限

现有：

```text
v-permission
```

继续保留。

权限码来源 Core `my-permissions` 内存缓存。

页面不重复请求。

### 角色授权

角色页目标：

```text
角色资料

Platform
  用户管理        查看 / 保存 / 重置密码 / 删除
  角色管理        查看 / 保存 / 删除

Community
  视频管理        查看 / 审核 / 下架
  论坛管理        ...

Mall
  商品管理        ...
```

不建设复杂拖拽权限设计器。

如果 Core 尚无完整权限目录接口，先补 Core 契约，再做前端。

---

## 12. GridLayout 完整接入

GridLayout 是 AdminWeb 与 ExtJS 共享的重要能力，不能继续只做本地列显隐。

第一版 AdminWeb 至少支持：

- 列显示 / 隐藏。
- 列顺序。
- 列宽。
- 当前用户布局。
- 用户默认布局。
- 管理员公共默认布局。
- 列权限。

范围：

```text
admin
+ currentBusinessSystem
+ menuCode
+ gridKey
+ sceneKey
```

页面调用不手写 businessSystemCode。

由统一 GridLayout 组件从：

- 当前 workspace。
- 当前 route meta/menuCode。

自动取得上下文。

但不额外再做多层 `GridLayoutRepository / Adapter / Manager / Gateway`。

保持：

```text
页面
→ GridColumnSetting / GridLayout 组件
→ gridLayout.ts
→ Core
```

即可。

---

## 13. Request 与错误反馈

当前请求层基础正确：

- Token。
- Refresh。
- 重放。
- TraceId。
- ABP Error。

主要问题是所有错误都全局 `ElMessage`，而页面又显示 `ErrorState`。

容易出现：

```text
Toast 请求失败
+
页面 ErrorState
```

建议只增加一个轻量配置，例如：

```text
silentError
```

规则：

- 列表 / 详情初次加载：页面自己展示 ErrorState，HTTP 层静默。
- 保存 / 删除 / 审批：HTTP 层或页面显示业务错误 Toast。
- 401：统一 Refresh / Login。
- 403：页面访问走 403，业务动作展示权限提示。
- 未知错误：保留 TraceId 供排查。

不重写 Axios 封装。

---

## 14. Mock 与演示数据规则

正式 AdminWeb 不再支持：

```text
API失败 → Mock
```

也不再把：

```text
VITE_USE_MOCK
```

作为生产页面正常运行模式。

正式行为：

```text
成功 + 数据 → Data
成功 + []   → Empty
失败         → Error
401          → Refresh / Login
403          → Forbidden
```

独立前端测试如确实需要 fixture，可放测试目录，不参与正式运行链。

旧文档中“Mock 与 Core 双模切换”不再作为当前目标。

---

## 15. Dashboard / 业务首页重构

当前 Dashboard 最大问题不是样式，而是数据语义不真实。

存在：

- 默认非零统计值。
- API 返回 0 后又回退假值。
- 固定 `+12%`。
- 固定“黑名单拦截 4 项”。
- 固定“今日成功 100%”。
- 静态“商城待发货 / 举报 / Workflow”待办文本。
- 跨 Platform / Mall / Workflow / Ops 的统一大杂烩首页。

全部取消。

### Platform 首页

只展示真实平台治理信息，例如：

- 用户数量。
- 待处理举报。
- 系统通知。
- Job 异常。
- 最近操作日志。

没有聚合 API 时宁可少显示。

### Community 首页

可展示：

- 视频 / 博客 / 论坛内容量。
- 待治理内容。
- 举报。
- 活跃内容。

必须来自真实 API。

### Mall 首页

可展示：

- 今日订单。
- 待支付。
- 待发货。
- 成交金额。
- 退款 / 售后。

### OA 首页

按 OA 设计：

- 待办。
- 今日日程。
- 公告。
- 会议。
- 快捷申请。

### ERP 首页

第一阶段：

- 请购。
- 采购订单。
- 待收货。
- 库存预警。
- 付款申请。

### School 首页

按角色展示：

- 教务统计。
- 今日课程。
- 考勤异常。
- 考试 / 成绩进度。
- 学生事务。

不为每个首页强行凑 4 个统计卡。

---

## 16. 页面基础视觉规则

AdminWeb 最终风格：

> 现代企业管理端，高信息密度，轻边界，少装饰。

### 页面结构

普通列表页优先：

```text
页面标题 / 简短说明                    [主要操作]

筛选条件                              [查询] [重置]

────────────────────────────────────────

表格

分页
```

不默认：

```text
Search Card
+ Table Card
+ 外层页面 Card
```

### 卡片

只在确实需要分组或承载独立区域时使用。

不把 `el-card shadow="never"` 当成所有页面的默认外壳。

### 表格

- 主要字段靠前。
- 状态轻量 Tag。
- 操作超过 3 个进入“更多”。
- 长文本 Tooltip。
- 表格高度尽量利用视口。
- Empty / Error 明确。

### 编辑

- 简单新增 / 编辑：Drawer 或 Dialog，按字段数量决定。
- 复杂配置：独立页面。
- 详情：Drawer / 独立详情页。
- 危险操作：Confirm。

不建立强制“所有 CRUD 都 Drawer”的统一规则。

---

## 17. 登录页优化

保留两步内部员工认证。

视觉收口：

- 去掉大面积渐变和 SaaS 登录模板感。
- 品牌区保持简洁。
- 账号密码区优先清晰。
- 组织选择卡片提高信息密度。
- 登录失败错误贴近表单。

安全收口：

- 删除测试账号快捷填充。
- 删除 `123456` 默认密码提示。
- 不自动填密码。
- Remember 只记账号。
- 登录成功进入当前业务系统真实首页，不固定 `/dashboard`。

---

## 18. 主题能力收口

当前已有：

- Light / Dark。
- Primary Color。
- Compact。

不重新做大型 Design System。

保留这些能力，但页面自身不能大量写：

```text
#2563eb
#ffffff
#111827
```

优先使用 Element Plus / 项目语义变量。

通用业务颜色只保留：

- primary。
- success。
- warning。
- danger。
- info。

不要再为每个模块分配一套彩虹色。

---

## 19. 类型与代码质量

当前 `AdminWeb/src` 中存在大量：

```text
row as any
```

审计时约有 258 处 `as any` 匹配。

这说明不少页面虽然已有 DTO，但模板层仍绕过类型检查。

不做一次性全站“消灭 any”工程。

规则：

- 后续改到哪个模块，就清该模块真实 DTO 的 `as any`。
- API DTO 与 Core 契约直接对齐。
- 不为了类型包装再引入 ViewModel / Adapter 套娃。
- 只有前端确实存在展示模型转换时才定义 UI 类型。

---

## 20. System 模块规划

### 用户管理：中改

保留 CRUD、角色、组织、重置密码。

优化：

- 页面结构收口。
- GridLayout 真正接 Core。
- 操作超过 3 个收进更多。
- 去默认密码演示文案。
- 清理 `as any`。

### 角色管理：重做权限区

保留角色基础 CRUD。

重做：

- 删除硬编码 `commonPermList`。
- 权限按 business system / menu / action 分组。
- 使用 Core 权限目录。

不做复杂权限设计器。

### 菜单管理：结构重做

必须升级到：

```text
systemCode + businessSystemCode
```

并分开：

```text
code
permissionCode
```

这是第一阶段重点页面。

### Organization / Department / Employee：保留，小改

真实业务链基本成立。

重点：

- 视觉统一。
- 当前组织上下文明确。
- 后续支持免密组织切换。

### Dict：保留

左类型右明细的结构合理。

只收样式和状态。

### Config：中改

当前 Core Config 只有字符串值，没有 ValueType / Options 元数据。

因此前端暂时不要自己造一整套配置 Schema。

近期：

- 分类名称对齐实际业务。
- 常见配置可做少量已知类型编辑。
- 未知配置继续原始字符串 / JSON 编辑。

如果后续需要完整 typed config，再先扩 Core 契约。

### I18n / API Action / Audit / Login Log / Notification / Report / Blacklist：保留，小改

主要做：

- 视觉收口。
- GridLayout。
- 权限动作。
- 类型收口。
- ErrorState / Toast 不重复。

---

## 21. Content / Social / Ops / Storage

这些模块大部分已经是真接口页面。

原则：**不重写业务逻辑。**

### Content

包括：

- Post。
- Comment。
- Tag。
- Space。
- Game。
- Video。
- Video Comment。
- Danmaku。
- Podcast。
- Forum Board。
- Forum Topic。

主要工作：

- 页面结构统一。
- 审核类动作权限明确。
- 行内操作收口。
- GridLayout。
- 类型清理。

### Social / Chat

保留关系治理、会话审计、消息治理能力。

不把用户端 Chat UI 搬进管理端。

管理端强调：

- 查询。
- 审计。
- 风控。
- 强制治理。

### Ops Job

现有功能保留。

重点优化：

- Job 列表与执行历史信息层级。
- Cron 编辑提示。
- 失败日志与 Trace / Exception 展示。

不增加失败自动重试设计器等额外能力。

### Storage

现有 Storage 物理文件与业务关系页面保留。

CloudDisk 用户网盘管理端能力按 Core 真实管理接口推进。

不把用户端 CloudDisk API 直接拿给 AdminWeb 使用。

---

## 22. Mall 优化

Mall 已有：

- Category。
- Product / SKU。
- Order。

本轮先核对最新 Core 契约，再做 UI 收口。

重点：

- 商品编辑避免过长 Dialog。
- SKU 继续适合 Drawer / 子表。
- 订单详情保持 Drawer。
- 核款、发货属于明确业务动作，必须走对应 Core 单动作接口。
- 不在前端同时调用多个接口拼事务。
- Dashboard Mall 数据不得再使用假营收。

---

## 23. Workflow V2 规划

### Todo

当前 `workflow/todo` 可以暂时保留。

但需要在实施阶段确认：

```text
/api/v1/workflow/tasks/*
```

作为 AdminWeb 当前 Actor 工作台接口是否继续属于正式边界。

不要为了形式统一擅自改成 `/admin/...`。

### Designer

旧 V1 页面停止功能扩展。

新版直接接：

```text
GET  /api/v1/admin/workflow/metadata
GET  /api/v1/admin/workflow/applications/{id}/draft
PUT  /api/v1/admin/workflow/applications/{id}/draft
POST /api/v1/admin/workflow/applications/{id}/validate
POST /api/v1/admin/workflow/applications/{id}/preview
POST /api/v1/admin/workflow/applications/{id}/publish
GET  /api/v1/admin/workflow/applications/{id}/versions/diff

GET    /api/v1/admin/workflow/routes
POST   /api/v1/admin/workflow/routes/save
DELETE /api/v1/admin/workflow/routes/{id}
POST   /api/v1/admin/workflow/routes/resolve-preview
```

设计器 UI 分成：

```text
应用信息
Flow
Data Schema
Form Schema
UI Schema
Rules / Value AST
Routing
Validate / Preview
Version Diff
Publish
```

但不要求一次全部堆在一屏。

复杂 ERP Business Bound 只消费 Business Contract，不强行动态表单化。

---

## 24. ERP 规划

当前 AdminWeb 的：

```text
/erp/partner
/erp/inventory
```

属于早期能力，不能代表最新 ERP 已完成。

最新 ERP 第一阶段已经明确：

```text
ERP 首页

基础资料
├─ 项目
├─ 供应商
├─ 客户
├─ 物料
├─ 单位
├─ 币种
└─ 仓库

采购
├─ 请购
├─ 询价
├─ 报价
├─ 采购订单
└─ 收货

库存
├─ 库存余额
├─ 库存流水
├─ 入库
├─ 出库
├─ 调拨
└─ 盘点

财务
└─ 付款申请
```

AdminWeb 与 ExtJS：

- 相同逻辑菜单编码。
- 相同业务权限码。
- 相同 Core API。

但页面实现可以不同。

AdminWeb 适合：

- 中等复杂列表。
- 基础资料。
- 普通审批与详情。
- 经营工作台。

超重 Grid / 主从表 / 图纸台账可以优先 ExtJS。

不要为了“功能齐全”强行在 AdminWeb 重做 ExtJS 擅长的所有复杂页面。

---

## 25. OA 规划

OA 后续作为独立 `businessSystemCode=oa` 接入。

第一版 AdminWeb 重点：

- OA 首页。
- 公告。
- 日程。
- 会议室 / 会议。
- 管理配置。
- 审批记录 / 管理视图。

员工个人申请与轻审批可由 Web / H5 / UniApp 承担。

不在 OA 里重新开发：

- Chat。
- 用户体系。
- 组织体系。
- Workflow Engine。

直接复用平台能力。

---

## 26. School 规划

School 作为 `businessSystemCode=school`。

AdminWeb / ExtJS 共用同一逻辑页面编码。

AdminWeb 适合：

- 学生档案。
- 教师档案。
- 课程。
- 学期 / 开课。
- 教学班。
- 排课配置。
- 考勤管理。
- 考试。
- 成绩。
- 学生事务。

School 核心主数据独立，不要把平台 Organization / Employee 直接当 School Teacher / Student 数据表。

---

## 27. 页面分类

当前页面按以下方式处理：

| 模块 | 结论 | 主要动作 |
|---|---|---|
| Layout | 🔴 重构 | 工作区、视觉、业务首页 |
| Sidebar | 🔴 重构 | 浅色企业风、真实菜单 |
| Header | 🟡 中改 | 上下文优先，主题入口收口 |
| Tabs | 🔴 重构 | businessSystem 隔离 |
| Breadcrumb | 🟡 小改 | 样式与动态层级 |
| Router / Guard | 🔴 重构关键链 | 正确卸载路由、首页解析 |
| Login | 🟡 中改 | 去测试密码/模板风 |
| Dashboard | 🔴 重做 | 拆为各业务系统真实首页 |
| Profile | 🟢 保留 | 小幅样式与安全交互 |
| System User | 🟡 中改 | GridLayout、操作、类型 |
| System Role | 🔴 权限区重做 | 去硬编码权限 |
| System Menu | 🔴 重做 | 二维菜单契约 |
| Org / Dept / Employee | 🟢 保留 | 视觉与上下文 |
| Dict | 🟢 保留 | 样式收口 |
| Config | 🟡 中改 | 配置类型策略与布局 |
| I18n / API Action | 🟢 保留 | 小改 |
| Logs / Report / Notification | 🟢 保留 | 小改 |
| Member | 🟡 中改 | 数据层级、操作收口 |
| Content | 🟢 保留 | 统一治理交互 |
| Social / Chat | 🟢 保留 | 管理端审计风格 |
| Storage | 🟢 保留 | 小改 |
| Job | 🟢 保留 | 小改 |
| Mall | 🟡 中改 | 契约核对 + UI 收口 |
| Workflow Todo | 🟡 保留待对齐 | Actor API 边界确认 |
| Workflow V1 Designer | 🔴 替换 | 直接升级 V2 |
| ERP 旧页 | 🟡 重对齐 | 接最新 ERP 第一阶段 |
| OA | 🆕 后续新增 | 按 OA 方案 |
| School | 🆕 后续新增 | 按 School 方案 |

---

## 28. 实施顺序

### 第一阶段：主框架与契约收口

优先完成：

1. 动态路由注销安全问题。
2. 去固定 `/dashboard` 思维，接 `homeMenuCode`。
3. Tabs 按业务系统隔离。
4. 菜单管理升级 `systemCode + businessSystemCode`。
5. `code / permissionCode` 分离。
6. GridLayout 真正接 Core。
7. 角色权限去硬编码。
8. 登录页去开发账号 / 默认密码。

这一阶段先不大面积改业务页视觉。

### 第二阶段：Layout 与视觉统一

处理：

- Sidebar。
- Header。
- Tabs。
- Breadcrumb。
- AppMain。
- 全局间距和主题变量。
- 普通列表页结构规范。

完成一套 System 页面作为样板，再批量收口。

### 第三阶段：System 与现有业务页

按模块逐个处理：

```text
System
→ Content
→ Social
→ Storage
→ Ops
→ Mall
```

只优化真实问题，不为了统一重写稳定逻辑。

### 第四阶段：Workflow V2

- 新 Application Designer。
- Schema 编辑。
- Rule / Value AST。
- Validate / Preview。
- Route。
- Version Diff。
- Publish。

旧 V1 Designer 停止维护。

### 第五阶段：业务系统扩展

按 Core 实际进度推进：

```text
OA
ERP
School
MES
```

不提前做空页面。

---

## 29. 第一批实际修改范围建议

真正开始优化时，第一批只处理：

```text
src/router/*
src/stores/permission.ts
src/stores/workspace.ts
src/stores/tabs.ts
src/api/auth.ts
src/api/system.ts
src/api/gridLayout.ts

src/layout/*
src/components/common/GridColumnSetting.vue

src/views/login/index.vue
src/views/system/menu/index.vue
src/views/system/role/index.vue
```

必要时增加一个业务首页解析工具。

不要第一批同时重做 40 多个页面。

第一批验收通过后，再把新规范扩展到业务页面。

---

## 30. 每个管理页验收标准

以后每个菜单至少回答：

1. 菜单来自哪个 Core `sys_menu`？
2. 当前 `systemCode` 是什么？
3. 当前 `businessSystemCode` 是什么？
4. 页面权限码是什么？
5. 页面内高风险动作权限码是什么？
6. 调用哪个真实 Core API？
7. 保存 / 删除 / 审批后数据库是否真实变化？
8. 是否存在 Mock / 假统计 / fallback？
9. Loading / Empty / Error / Forbidden 是否完整？
10. Grid 是否使用正确 GridLayout 范围？
11. 直接刷新 URL 是否正常？
12. 切业务系统后是否串 Tab / Route / Layout？

其中任何关键项答不上来，不算完成。

---

## 31. 明确不做

本轮不做：

- 自研 UI 框架。
- 万能 CRUD 页面生成器。
- Repository / Adapter / Gateway 前端套娃。
- 为所有页面强制统一 Drawer。
- 为所有业务系统造假 Dashboard。
- 前端自己解释 Workflow Runtime Definition。
- 前端扫描 JS 文件生成权限码。
- 为了视觉统一一次性重写全部页面。
- 无真实需求的大型 Design System。
- 为 AdminWeb 和 ExtJS 复制两套业务权限。

---

## 32. 最终目标

优化完成后的 AdminWeb 应该具备下面的特征：

```text
真实 Core 数据
        ↓
清晰的组织上下文
        ↓
清晰的业务系统上下文
        ↓
同一份菜单驱动导航与路由
        ↓
统一业务权限
        ↓
按业务系统隔离的工作区
        ↓
高信息密度、低模板感的管理页面
```

最终视觉不是“换了一套后台模板”。

最终架构也不是“重新造了一套前端框架”。

目标是让现有 AdminWeb 从功能很多但口径不完全一致的开发后台，收口成可以长期承载 Platform、Community、Mall、OA、ERP、School 等业务系统的正式管理端。

