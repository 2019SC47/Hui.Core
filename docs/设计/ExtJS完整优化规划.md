# ExtJS 完整优化规划

> 状态：已完成最新文档、AdminWeb 当前实现、ExtJS 当前源码与 Core 最新契约审计，待实施。
>
> 范围：`PEMS/ExtJS`。
>
> 本轮只确定优化方向和实施顺序，不修改 ExtJS 源码。

## 1. 规划结论

ExtJS 不需要推倒重写。

当前项目已经不是“验证 ExtJS 能不能做后台”的实验壳。System、内容治理、视频、播客、Chat、Storage、完整 GridLayout 等能力已经形成一套可继续扩展的企业后台基础。

当前真正需要处理的是四类问题：

1. **契约桩验证很多，但真实 Core Host 联调还没有形成完整生产基线。**
2. **多业务系统契约已经升级，但首页、组织切换和菜单可用性仍有旧实现残留。**
3. **Core 已经种了 School / ERP 等 ExtJS 菜单，但 ExtJS 端对应页面还不存在。**
4. **开发期 Mock、契约桩、动态页、iconfont 和生产构建的边界还没有正式收口。**

本轮采用：

```text
先修运行基线与契约
  ↓
再收口主框架与体验
  ↓
再真实联调现有页面
  ↓
最后扩 ERP / Workflow / OA / School / MES
```

不重新造一套前端框架。

不把 ExtJS 改成 Vue 风格。

不为了代码文件变短去拆稳定的 GridLayout。

不为了“现代化”破坏 Grid / Form / 主从表效率。

---

## 2. 本规划采用的最新口径

发生冲突时按以下顺序判断：

1. 当前 Core 实际 Controller / DTO / Service。
2. `docs/设计/多业务系统与多客户端架构.md`。
3. Workflow V2 最新设计文档和 2026-09-27 Agent 契约通知。
4. `docs/UI设计规范.md`。
5. AdminWeb 当前实现只作为同一契约的参考实现。
6. `ExtJS/README.md`、`ExtJS/docs/开发路线.md` 中旧结论只作历史参考。

已经确认的公共规则：

- ExtJS 固定 `systemCode=extjs`。
- ERP / OA / MES / School 是 `businessSystemCode`，不是新的 `systemCode`。
- AdminWeb 与 ExtJS 使用同一逻辑菜单编码、业务权限码、Core API 和业务状态。
- `route / component` 可以按技术栈不同。
- 每个业务系统由 `homeMenuCode` 指定逻辑首页。
- GridLayout 正式范围是：

```text
systemCode
+ businessSystemCode
+ menuCode
+ gridKey
+ sceneKey
```

- 普通 CRUD 默认继续使用页面级权限。
- 只有确实需要独立授权的高风险动作才使用 Action Permission。
- 前端不能自行猜 `xxx.save / xxx.delete` 权限码。
- Workflow V2 的设计数据必须经过 Core Validator / Compiler，Core 不执行设计器原始 JSON。
- ExtJS 可以实现 Workflow FormRenderer，但第一版不要求再造一套 LogicFlow 设计器。

### 2.1 ExtJS 特有的业务系统交互口径

当前 ExtJS 已明确采用：

```text
登录时选择业务系统
运行期不在顶栏切业务系统
顶栏只允许切组织
```

本规划保留这个交互，不照搬 AdminWeb 的顶栏业务系统 Select。

二维上下文仍然有效。

即使运行期不切业务系统，菜单、首页、GridLayout、路由和本地工作区仍必须知道当前 `businessSystemCode`。

---

## 3. 当前项目真实状态

### 3.1 技术底座

当前工程：

```text
Ext JS 7.0.0 Classic
Sencha Cmd 7.0.0.40
theme-neptune
Hash Router
Ext.data.Store / Ajax Proxy
Ext.Ajax
FontAwesome 5
```

当前已经有：

- 内部员工两步组织登录。
- 登录后业务系统选择。
- Access Token / Refresh Token。
- 动态菜单树。
- Hash 路由恢复。
- 多 Tab 工作区。
- 页面级权限缓存。
- GridLayout 多方案。
- Grid 列权限。
- 运行期动态页 `dyn:<Name>`。
- 统一 API 错误解析。
- TraceId。
- 契约桩。

基础方向正确。

### 3.2 当前已有正式页面

System：

- User。
- Role。
- Org。
- Department。
- Employee。
- Dict。
- Config。
- ApiAction。
- Blacklist。
- I18n。
- LoginLog。
- OperationLog。
- Job。
- Report。
- Member。
- Notification。
- Storage。
- SysMenu 动态页。

Community / Content：

- Blog。
- BlogTag。
- Forum。
- ForumBoard。
- Space。
- Social。
- Chat。

Video / Podcast：

- Video Category。
- Video。
- Video Comment。
- Podcast Category。
- Podcast。

### 3.3 尚不存在的业务页面目录

当前 `ExtJS/hui/app/view` 没有：

```text
erp/
school/
workflow/
oa/
mall/
mes/
```

但是 Core 已经开始给 ExtJS 写 ERP / School 菜单。

这是当前最明显的“后端菜单已向前走，客户端实现没跟上”。

### 3.4 GridLayout 当前状态

`pLayout` 已接入约 37 个 Grid。

覆盖：

- System。
- Content。
- Video。
- Podcast。
- Chat。
- Storage。
- 主从表两个 Grid。
- 菜单动态页。

`GridLayoutManager` 已经支持：

- 多布局方案。
- 个人默认。
- 管理员默认。
- 列顺序。
- 宽度。
- 隐藏。
- 锁定。
- 多级表头父子关系。
- 列权限。
- `systemCode + businessSystemCode`。

这部分是当前 ExtJS 最成熟的公共能力之一。

本轮**不重写**。

---

## 4. 与最新 AdminWeb 的关系

AdminWeb 正在按同一套公共契约继续收口。

可以参考它的契约行为，但不能复制 UI。

### 4.1 可以对齐的行为

AdminWeb 最新实现已经开始处理：

- 菜单组件不存在时不向用户暴露死入口。
- `homeMenuCode` 定位真实业务首页。
- 当前业务系统的 Tab 单独维护。
- 菜单、权限和动态路由一起刷新。
- 页面入口使用 `menuCode / permissionCode / businessSystemCode`。

这些属于产品契约，不属于 Vue 特性。

ExtJS 应实现同样的结果。

### 4.2 不应该照搬的东西

不复制：

- Vue Router 架构。
- Element Plus Card / Drawer 页面模板。
- AdminWeb 主题色系统。
- 暗黑模式。
- Vue 的组件拆分粒度。
- AdminWeb 的顶栏业务系统切换交互。

ExtJS 保持：

- Neptune。
- Grid / Form 高密度。
- Border / VBox / 主从布局。
- TabPanel 工作区。
- 行编辑和批量数据操作优势。

---

## 5. 当前最高优先级问题

## 5.1 🔴 默认配置仍指向开发契约桩

当前 `appconfig.js`：

```text
mode = api
baseUrl = http://localhost:5001/api/v1/
```

5001 是 ExtJS 契约桩。

这意味着“api 模式”并不等于“真实 Core”。

开发阶段没有问题，但这个默认值不能成为正式环境基线。

目标：

```text
开发契约测试 → 5001，可显式选择
本地真实 Core → 5000
部署环境 → 相对 /api/v1/ 或部署配置
```

正式产物不得默认连契约桩。

契约桩继续保留，只用于：

- 前后端独立开发。
- DTO 契约回归。
- 错误分支验证。
- Core Host 暂不可用时的页面开发。

它不是生产 fallback。

## 5.2 🔴 真实 Host 联调覆盖不足

当前很多页面的结论是：

```text
契约桩全绿
浏览器实测通过
真实 Host 待联调
```

契约桩不能替代真实 Host。

原因包括：

- ABP 实际异常响应。
- CORS。
- Token Claim。
- 数据库真实约束。
- 菜单真实种子。
- 权限中间件。
- GridLayout 真实数据。
- 真实组织隔离。

因此优化第一阶段不是继续做更多页面，而是先形成一条真实 Host 基线。

至少真实跑通：

```text
内部登录
→ 选择组织
→ 选择业务系统
→ 菜单
→ 权限
→ User
→ SysMenu
→ GridLayout
→ Blog / Forum
→ Chat / Storage
```

## 5.3 🔴 组织切换仍使用旧的二次口令链路

当前顶栏切组织：

```text
选择组织
→ 再输入密码
→ internal/auth/prepare
→ internal/auth/login
→ 换 Token
```

最新正式口径已经确定：

```text
GET  /api/v1/admin/system/orgs/mine
POST /api/v1/admin/system/orgs/switch
```

目标：

```text
已登录
→ 展开组织菜单拉 mine
→ 选择组织
→ POST switch
→ 替换 Access / Refresh Token
→ 重建当前工作上下文
```

目前 Core 源码仍未看到这两个端点，因此 ExtJS 暂时不能提前伪造。

Core 落地后一次性切换。

## 5.4 🔴 当前换组织没有完整重算上下文

当前 `reloadAfterOrgSwitch()` 主要做：

- 清 GridLayout cache。
- 关闭业务页签。
- 重载菜单。

但最新契约要求：

```text
切组织
→ 替换 Token
→ 重新拉本人可进入业务系统
→ 验证当前 businessSystemCode
→ 重新拉 my-permissions
→ 重新拉 my-tree
→ 重置 GridLayout context
→ 恢复仍然合法的当前路由，否则进业务首页
```

当前缺两项关键动作：

- 重新加载权限。
- 重新计算可进入业务系统。

如果新组织没有当前业务系统权限，不能继续保留旧工作域。

正确处理：

```text
当前业务系统仍合法 → 保持
当前业务系统已不可用：
    只有一个可用系统 → 自动切过去
    多个可用系统 → 弹一个业务系统选择窗口
    一个都没有 → 显示无可进入系统状态
```

不需要让用户重新登录。

## 5.5 🔴 首页仍是框架占位页

当前固定 `homeTab` 内容是：

- 登录账号。
- 所属组织。
- 接口模式。
- systemCode。
- “从左侧菜单打开业务页面”。

这不是业务首页。

最新架构已经有：

```text
BusinessSystemDto.homeMenuCode
```

ExtJS 应按当前业务系统定位首页。

规则建议和 AdminWeb 保持一致：

```text
homeMenuCode 本身有页面组件
→ 打开该页面

homeMenuCode 是目录
→ 打开目录下第一个可访问叶子页

homeMenuCode 当前不存在
→ 打开当前业务系统第一个可访问叶子页

整个业务系统没有页面
→ 显示明确 Empty / No Access
```

不要继续固定一个“系统信息页”冒充所有业务系统首页。

## 5.6 🔴 Core 已有菜单，但 ExtJS 页面不存在

Core 已经给 ExtJS 种了大量 School 菜单：

- School Home。
- 学校 / 校区 / 学院系部。
- 专业 / 年级 / 行政班 / 学期 / 课程 / 教室。
- 教师 / 学生 / 账号绑定。
- 开课计划 / 教学班 / 排课 / 选课。
- 课次 / 考勤 / 考试 / 成绩。
- 宿舍分配 / 学生请假。

Core 也已经给 ExtJS 种了 ERP：

- 项目。
- 供应商。
- 客户。
- 单位。
- 币种。
- 物料分类。
- 物料。
- 仓库。
- 请购。
- 询价。
- 报价。
- 采购订单。

但 ExtJS 当前没有 `school/` 和 `erp/` 页面目录。

如果菜单种子生效，用户会点到 NotFound。

第一阶段必须先解决“死入口”：

优先顺序：

1. 对当前已启用业务系统做菜单与组件一致性检查。
2. 未完成页面在正式菜单中先不可见。
3. 页面完成后再开放菜单。
4. 前端保留 NotFound 作为最后防线，但不能把它当正常产品状态。

## 5.7 🔴 现有 ExtJS 菜单种子仍有身份分叉

`006_admin_roles_permissions.sql` 中仍能看到：

```text
content.video    -> content/Video
content.podcast  -> content/Podcast
member.manage    -> member/Manage
system.security  -> sys/Security
```

当前 ExtJS 实际页面却是：

```text
video/Video
podcast/Podcast
sys/Member
LoginLog / OperationLog / Blacklist 等独立页
```

这类分叉必须在真实 Host 联调前收口。

原则：

- Core 菜单种子是正式入口定义。
- ExtJS 页面身份必须和种子一致。
- 不在前端长期加“旧路径也能开”的兼容表。
- 不为一个逻辑页面保留两套菜单编码。

## 5.8 🔴 common/iconfont 尚未接入 ExtJS

最新 School / BusinessSystem 菜单种子已经使用：

```text
iconfont icon-zhuye
iconfont icon-zu
iconfont icon-yonghu
...
```

当前 ExtJS `hui` 中没有加载 `common/iconfont/iconfont.css`。

结果：

新业务菜单即使页面存在，业务图标也可能为空。

目标：

- `common/iconfont/` 继续作为唯一源。
- ExtJS 构建时把需要的 iconfont 资源带进产物。
- 后端菜单的 `icon` class 直接可用。
- Ext 结构性图标继续使用 `x-fa`。
- 不要求把所有已有 `x-fa` 强行换掉。

## 5.9 🔴 动态页没有正式进入生产资源清单

当前运行时动态页：

```text
hui/pages/<Name>/query.js
```

`app.json` 当前 `resources` 只复制 `resources/`。

`pages/` 没有明确写进生产资源复制配置。

开发服务器能加载，不代表 production build 一定有。

正式要求：

```text
sencha app build production
→ build 产物中存在 pages/SysMenu/query.js
→ 浏览器生产环境可打开 dyn:SysMenu
```

如果继续保留 `dyn:` 机制，这个必须先解决。

## 5.10 🔴 Production Build 还不稳定

历史记录里 production build 曾在图片 slicer 阶段出现：

```text
ArrayIndexOutOfBoundsException
Coordinate out of bounds
```

开发期 `app watch` 能跑不等于可发布。

最终必须形成稳定验证：

```text
app build development
app build production
```

production build 至少连续验证几次结果一致。

如果最后确认故障只来自当前项目不再需要的图片 slicer，再决定是否关闭 slicer。

不要未验证就直接关掉构建步骤。

---

## 6. 第二优先级问题

### 6.1 Token Refresh 仍有并发竞态

`Hui.util.Api.request()` 在 401 后会调用 refresh。

当前没有全局 single-flight。

多个请求同时 401 时，可能同时使用同一个 Refresh Token 刷新。

如果服务端轮换 Refresh Token，会产生竞态。

目标：

- 全局只允许一个 refresh 在途。
- 其他请求等待同一个 Promise。
- 成功后重放一次。
- 刷新失败统一退登录。

只在现有 `Hui.util.Api` 内实现。

不新增第二套网络层。

### 6.2 Store Proxy 与 `Hui.util.Api` 的 401 行为不一致

当前：

- `Hui.util.Api`：401 → 尝试 refresh → 重试。
- 原生 Store Ajax Proxy：401 → 直接会话过期 → 登录。

这会造成：

```text
点一个按钮接口可能自动续期
刷新 Grid 却直接掉登录
```

第一阶段先保证安全和可预测。

如果要给 Store Proxy 做无感重放，必须专门验证：

- Store callback。
- Page 参数。
- Loading 状态。
- 重复请求。
- Refresh Token 轮换。

不要为了“统一”直接在 `requestexception` 中粗暴重新发原请求。

### 6.3 内置 Mock 仍存在于生产代码路径

`Hui.util.Api` 仍包含：

- `mockRequest()`。
- 假账号。
- 假 Token。
- `mockMenus()`。
- Demo 菜单。

规划：

- 契约桩保留。
- 内置 Mock 不作为正式运行模式。
- Production 构建禁止启用 `auth.mode=mock`。
- 后续收益明确时再删除内置 Mock 分支。

重点不是“为了删代码而删”，而是避免生产运行期自动走假数据。

### 6.4 Demo 页面不应进入正式业务菜单

当前历史种子仍有：

- Demo。
- Grid 示例。

这些可以继续作为开发参考文件。

正式菜单不应该给业务用户展示。

### 6.5 产品品牌仍偏开发工程

当前 UI：

```text
appTitle = Hui
顶部 H Logo
首页显示接口模式 / systemCode
```

内部命名空间继续使用 `Hui` 没问题。

用户可见品牌建议统一为 PEMS 或部署配置名称。

不要为了改品牌去重命名所有 JavaScript namespace。

### 6.6 Application Update 仍是英文

这是低优先级问题。

正式页面应统一中文。

---

## 7. 目标登录与工作区流程

目标主流程：

```text
输入账号密码
  ↓
internal/auth/prepare
  ↓
选择组织
  ↓
internal/auth/login
  ↓
my-business-systems?systemCode=extjs
  ↓
选择业务系统
  ↓
保存当前 businessSystemCode + 业务系统元数据
  ↓
my-permissions
  +
my-tree?systemCode=extjs&businessSystemCode=...
  ↓
解析 homeMenuCode
  ↓
进入真实业务首页 / 第一个合法叶子页
```

业务系统只有一个时继续自动跳过选择步骤。

### 7.1 Session 应保存什么

当前只保存业务系统 code。

后续建议至少保留：

```text
code
name
homeMenuCode
```

不用建立复杂 Workspace Store。

Session 只需要让 Main 能知道：

- 当前在哪个业务系统。
- 顶栏显示什么业务系统名称。
- 首页从哪个逻辑菜单定位。

---

## 8. 组织切换完整流程

Core 正式端点到位后：

```text
点击组织齿轮
  ↓
GET orgs/mine
  ↓
显示可切换组织
  ↓
POST orgs/switch
  ↓
保存新 Token
  ↓
重新拉 my-business-systems
  ↓
校验当前 businessSystemCode
  ↓
重新拉 my-permissions
  ↓
重新拉 my-tree
  ↓
GridLayoutManager.resetContextCache()
  ↓
关闭旧组织业务页签
  ↓
原路由仍合法则重开，否则进新业务首页
```

### 8.1 不做什么

不再：

- 要求用户再输入密码。
- 复用 loginTicket。
- 使用登录时缓存的组织清单作为永久真实数据。
- 沿用旧组织的权限缓存。
- 沿用旧组织不可进入的业务系统。

---

## 9. 菜单与路由优化

### 9.1 菜单模型

ExtJS 使用：

```text
code                 逻辑页面编码
permissionCode       业务权限
businessSystemCode   业务系统
route                ExtJS hash 路由
component            ExtJS 页面实现
```

这五个字段不要混。

### 9.2 无实现页面处理

目标是“用户看不到死入口”。

处理优先级：

1. Core 种子不要把未实现页面设为正式可见。
2. ExtJS 启动时对可见叶子菜单做实现能力检查。
3. 已实现动态页允许 `dyn:*`。
4. 仍然异常时才进入 NotFound。

不维护长期的 route alias 表。

### 9.3 Hash 路由继续保留

当前 Hash Router：

- 刷新可恢复当前路由。
- 不需要服务端 history fallback。
- 与传统 ExtJS 部署方式匹配。

不改成 SPA History Router。

### 9.4 面包屑改为完整菜单路径

当前只记录一层 `parentName`。

未来 ERP / School 菜单会继续变深。

建议 `mapMenu()` 递归时保存完整路径：

```text
ERP
/
采购
/
采购订单
```

不要只支持：

```text
首页 / 父级 / 当前页
```

---

## 10. 业务首页

ExtJS 主壳固定不变，首页内容跟业务系统变化。

### 10.1 首页解析规则

第一版不需要 Dashboard 引擎。

只需要确定“进入哪个真实页面”。

```text
找到 homeMenuCode 对应叶子页
→ 打开

homeMenuCode 对应目录
→ 打开目录第一个合法叶子页

homeMenuCode 未找到
→ 打开业务系统第一个合法叶子页
```

### 10.2 平台与社区首页

当前 `platform.home / community.home` 只有 BusinessSystem 定义，没有明显对应页面菜单。

第一阶段允许回退第一个合法页面。

后续如需要真正首页，再新增真实页面。

没有真实统计接口前：

- 不做假 KPI。
- 不做随机趋势。
- 不做“欢迎大屏”。

### 10.3 ERP 首页

未来可以展示：

- 待办。
- 请购状态。
- 订单状态。
- 库存预警。
- 项目状态。
- 合同 / 预算关键提示。

只展示真实接口数据。

### 10.4 School 首页

未来可以展示：

- 学期。
- 今日课程。
- 考勤异常。
- 待处理请假。
- 考试安排。
- 成绩录入进度。

仍然以真实接口为前提。

---

## 11. 主框架视觉优化

ExtJS 不追求“像现代 Vue 后台”。

目标是：

> 看起来像一套新的专业 ERP，而不是 2012 年默认 ExtJS Demo。

### 11.1 保留 Neptune

继续使用 Neptune。

不做：

- 暗黑模式。
- 六套主题色。
- 运行时换肤。
- 大面积 CSS 重写 Ext 组件。

用户已经明确主题不是当前方向。

### 11.2 顶栏

目标结构：

```text
PEMS / 部署名称
面包屑
                         当前业务系统
                         当前组织 [齿轮]
                         当前账号
                         退出
```

当前业务系统名称应明确显示。

不要再把接口模式、systemCode 等开发信息暴露给业务用户。

### 11.3 左侧菜单

保持当前约 185～220px 的高密度侧栏。

保留：

- 菜单过滤。
- 全部展开。
- 全部折叠。
- 刷新。

优化：

- 图标统一。
- 层级缩进一致。
- 选中态克制。
- 无菜单 / 加载失败状态明确。

不做树卡片化。

### 11.4 TabPanel

继续保留：

- 标签滚动。
- 关闭当前。
- 关闭其他。
- 关闭全部。

首页 Tab 不再固定为“框架信息页”。

如果首页对应普通业务页面，可直接把该页面作为不可关闭首页 Tab。

### 11.5 内容区

页面继续优先：

```text
查询条
业务操作条
Grid / Tree / Form
分页
```

不要为了“高级感”加大量卡片。

---

## 12. common/iconfont 接入

### 12.1 规则

业务图标：

```text
common/iconfont
```

Ext 原生结构图标：

```text
x-fa
```

两者共存。

### 12.2 应处理的资源

至少要让 production build 带上：

- `iconfont.css`。
- woff2 / woff / ttf 等浏览器实际需要字体文件。

不手工维护第二套 icon 名称。

### 12.3 不做什么

- 不把 `common/iconfont` 源文件反向改成 ExtJS 专属版本。
- 不把 Ext 的窗口、树箭头、分页箭头全部换 iconfont。
- 不给每个按钮强行加业务图标。

---

## 13. GridLayout 规划

### 13.1 保留现有实现

`GridLayoutManager.js` 很大，但功能复杂是真实需求导致的。

本轮不因为文件大就拆。

只在出现以下情况时考虑局部拆分：

- 某一职责已形成稳定独立模块。
- 当前文件频繁产生冲突。
- 测试定位明显困难。

没有这些收益时保持现状。

### 13.2 第一阶段只做真实 Host 验收

真实验证：

- Context。
- 个人方案。
- 管理员方案。
- Preferred。
- Public Default。
- Column Permission。
- 五元组作用域。
- 换组织后的 cache 清理。
- 多业务系统不串布局。

### 13.3 新业务页面接入规则

新 Grid 默认：

```text
ptype: pLayout
layoutKey: 页面内稳定唯一值
```

只有真实需要列权限的主 Grid 才开：

```text
allowColumnPermission: true
```

不要所有从表都开放管理员列权限。

---

## 14. 权限体系优化

### 14.1 页面权限

继续使用：

```text
menu.permissionCode
```

控制页面入口。

### 14.2 高风险动作权限

只在 Core 明确提供 Action Code 时接。

例如 Workflow：

```text
workflow.application.publish
workflow.instance.terminate
workflow.task.reassign
workflow.runtime.correct
```

ExtJS 直接：

```text
AppPermissions.can(code)
```

即可。

不新增第二套权限接口。

### 14.3 普通 CRUD 不返工

现有 User / Dict / Config / Blog 等普通 CRUD 页面不要求全部新增：

```text
xxx.save
xxx.delete
```

只有业务确实要求独立授权时才拆。

### 14.4 Role 页面

当前 Role 权限候选主要来自 `api-actions.permissionCode`。

后续应保证至少能覆盖：

- 当前客户端菜单 permissionCode。
- Core 已明确的高风险 Action Permission。

先做去重和分组。

不要让前端自己枚举一份权限常量大全。

如果未来需要跨 AdminWeb / ExtJS 做全平台角色权限配置，再由 Core 提供正式权限目录，不在 ExtJS 拼全平台规则。

---

## 15. API、Token 与错误反馈

### 15.1 `Hui.util.Api` 保留

它当前已经承担：

- BaseUrl。
- Bearer。
- Refresh。
- ProblemDetails。
- TraceId。
- Session 失效。

不再加 `HttpClient / ServiceClient / Repository` 套娃。

### 15.2 Refresh Single Flight

补一个全局在途 Promise 即可。

目标：

```text
第一个 401 → 发 refresh
后续 401 → 等待同一 refresh
成功 → 各自重试一次
失败 → 全部失败并退登录
```

### 15.3 错误展示

继续使用 Core 原始业务消息。

建议统一：

```text
字段校验 → 字段下方
业务操作失败 → toast / message
列表加载失败 → 页面错误条 + 重试
401 → 登录
403 → 明确无权限 / 业务拒绝消息
```

TraceId 应能在错误详情中复制或看到。

### 15.4 不做全局 try-catch 包装

不要再为了“统一”给每个 Promise 外面包一层同名工具。

---

## 16. Mock、契约桩与真实数据

三者必须分开。

### 16.1 真实运行

生产只允许：

```text
ExtJS → Core
```

### 16.2 契约桩

允许：

```text
ExtJS → contract-stub:5001
```

用途只限开发和回归。

### 16.3 内置 Mock

不再继续扩。

最终可以删除或编译期关闭。

### 16.4 统一失败规则

真实接口失败：

```text
Error
```

真实接口空数据：

```text
Empty
```

禁止：

```text
真实接口失败
→ 自动切 Mock
```

---

## 17. 动态页机制

### 17.1 保留 `dyn:`

当前机制：

```text
component = dyn:SysMenu
→ pages/SysMenu/query.js
→ SysMenu_Query(tabConfig)
```

这是 ExtJS 的有效能力。

继续保留。

### 17.2 不把所有页面都改成动态页

普通稳定页面继续：

```text
app/view/...
```

`dyn:` 用在确实需要：

- 运行期独立发布。
- 旧 ERP 风格页面迁移。
- 页面脚本无需全量构建即可替换。

不为了统一迁移现有 30 多张页面。

### 17.3 生产构建必须包含 pages

这是保留动态页的前提。

---

## 18. 页面状态规范

当前很多 Grid 已有：

- `emptyText`。
- `hui-load-error`。
- Loading mask。

但覆盖方式还不完全一致。

统一口径：

### 首次未查询

```text
填写条件后点“查询”加载数据
```

### 已查询为空

```text
暂无符合条件的数据
```

### 加载失败

```text
加载失败：<Core message>
[重试]
```

### 主从从表未选主行

```text
先在上方选中一条记录
```

不要新增一个复杂的全局状态框架。

已有模式够用，统一文案和重试行为即可。

---

## 19. 页面基础视觉规则

### 19.1 简单 CRUD

推荐：

```text
查询 Toolbar
操作 Toolbar
Grid
PagingBar
```

不要：

- 再包大 Card。
- 顶部加无意义欢迎语。
- 每个功能都做大图标按钮。

### 19.2 页面标题

Tab 本身已经有页面名称。

简单 CRUD 不需要再重复一个 60px 高页面标题区。

只有页面确实需要：

- 说明。
- 状态提示。
- 主操作。

才保留 `.hui-page-head`。

### 19.3 主从表

当前已经统一为上下结构。

继续使用：

```text
center 主表
south 从表
split:true
```

特别适合：

- 订单 + 明细。
- 主数据 + 子项。
- 任务 + 日志。
- 主题 + 回复。

### 19.4 编辑方式

行内编辑适合：

- 字典。
- 分类。
- 配置项。
- 简单基础资料。

弹窗 Form 适合：

- 多字段业务资料。
- 需要校验上下文的编辑。

复杂单据适合：

- 独立业务 Tab。
- 主表 Form + 明细 Grid。

不要把采购订单做成 420px Dialog。

### 19.5 行操作

不超过 3 个常用动作直接显示。

更多动作放菜单。

危险动作必须明确对象。

---

## 20. 登录页优化

现有三步登录逻辑保留。

优化点：

- 用户可见品牌从 Hui 收口到 PEMS / 部署名称。
- 错误继续优先字段下回显。
- 业务系统列表显示名称和说明即可。
- 一个业务系统自动进入。
- 没有业务系统显示明确原因。
- 不提供正式环境测试账号快捷填充。

组织免密切换落地后，登录页逻辑本身不需要变复杂。

---

## 21. System 模块规划

System 大部分逻辑保留。

### 21.1 User

保留当前：

- 服务端分页。
- 查询条件。
- 新增编辑。
- 删除。
- GridLayout。

重点做真实 Host 验收。

### 21.2 Role

需要重点收口权限来源。

目标：

- 固定角色继续只选不增。
- 菜单权限与高风险 Action Permission 可识别。
- 不由前端手写权限码。

### 21.3 Org / Department / Employee

保留现有树 + Grid 结构。

如果 Core 后续继续返回扁平列表，前端组树没有问题。

数据量真的上来再讨论树接口。

不要提前改接口。

### 21.4 SysMenu

当前动态页已经支持：

- businessSystemCode。
- permissionCode。
- 同业务域父级过滤。
- 环检查。
- GridLayout。

这部分方向正确。

后续重点：

- 真实 Core 菜单种子核对。
- common/iconfont 图标支持。
- component 可用性提示。
- 业务系统与菜单权限语义保持清楚。

### 21.5 Dict / Config / I18n

保留行编辑模式。

不要改成一行一个弹窗。

### 21.6 Log / ApiAction / Job

保留只读审计 + 少量管理动作。

不要为了统一 CRUD 增加后端不存在的新增 / 删除入口。

### 21.7 Member / Notification / Report

保留当前业务动作。

重点真实 Host 验证错误码和权限。

---

## 22. Content / Social / Video / Podcast / Chat / Storage

这批页面已经较完整。

不重做。

### 22.1 第一目标

统一做真实 Host 冒烟：

- 查询。
- 分页。
- Empty。
- Error。
- 写操作。
- 业务异常。
- 403。
- 401。

### 22.2 保留现有主从模式

Blog / Forum / Space / Chat / Video / Storage 等当前上下主从结构适合 ExtJS。

继续使用。

### 22.3 不补后端没有的功能

例如：

- Storage 没有按文件反查全部业务关系端点，就不造假入口。
- Podcast 没有分集管理端点，就不在页面硬造分集维护。
- Social 管理端好友申请只读，就不加管理员代处理按钮。

---

## 23. ERP 规划

ERP 是 ExtJS 后续最适合重点承接的业务系统。

原因：

- Grid 密度高。
- 主从表多。
- 单据字段多。
- 行编辑需求多。
- 多级查询和批量操作多。
- 与用户现有 ERP_A 使用习惯接近。

### 23.1 第一批基础资料

Core 当前已经有菜单和后端基础：

```text
项目
供应商
客户
计量单位
币种
物料分类
物料
仓库
```

实现方式：

- 项目 / 供应商 / 客户：标准查询 Grid + 编辑窗。
- 单位 / 币种：轻量行编辑。
- 物料分类：Tree / Grid。
- 物料：高密度分页 Grid。
- 仓库：Grid + 状态。

不要为了 8 张页面做一个万能 BaseCrud。

### 23.2 第二批采购草稿链

Core 当前已有：

```text
请购
询价
供应商报价
采购订单
```

这些页面要按真实单据设计。

建议：

```text
列表页
→ 双击 / 编辑打开独立 Tab
→ 上部主单 Form
→ 下部明细 Grid
→ 状态与操作 Toolbar
```

不要用普通 CRUD 弹窗硬套。

### 23.3 Workflow 接入

采购单据是 Business Bound。

页面继续由 ERP 原生实现。

Workflow 只负责：

- 提交审批。
- 状态。
- 待办。
- 轨迹。
- 审批动作。

不要把采购订单强行变成动态表单。

### 23.4 后续 ERP

Core 继续成熟后再扩：

- 收货。
- 入库。
- 库存余额。
- 库存流水。
- 出库。
- 调拨。
- 盘点。
- 付款申请。
- 合同。
- 预算。

每次按真实业务链推进。

---

## 24. Workflow V2 规划

ExtJS 不再建设 Workflow V1。

### 24.1 第一阶段不是画设计器

Workflow V2 第一版设计器由 AdminWeb + LogicFlow 先实现更合理。

ExtJS 优先做：

- 待办。
- 已办。
- 我发起的。
- 流程轨迹。
- Business Bound 单据审批入口。
- Dynamic Form Renderer。

### 24.2 ExtJS FormRenderer

这是少数值得做公共抽象的场景。

因为 Core 已经正式定义：

```text
Data Schema
Form Schema
UI Schema
```

ExtJS Renderer 只负责：

- Schema → Ext Form 控件。
- 值绑定。
- 基础客户端校验。
- 动态显隐。
- 节点字段权限。
- `detailGrid`。

最终校验仍走 Core。

### 24.3 不生成 ExtJS 页面文件

纯动态流程应用：

```text
列表
新增
编辑
详情
我的申请
流程轨迹
```

由 Renderer 运行时生成。

不要给每个动态应用生成一个 `query.js`。

### 24.4 Designer 后置

如果以后明确需要 ExtJS 也能设计流程，再实现 Designer Adapter。

不复制 AdminWeb 的 LogicFlow 源码。

不在 ExtJS 自己解释 Runtime Rule。

---

## 25. OA 规划

OA 是 ExtJS 可承接的管理端业务。

第一阶段可做：

- 公告管理。
- 日程管理。
- 会议管理。
- 会议室。
- 请假 / 加班 / 出差 / 费用申请管理。
- Workflow 待办。

页面保持企业后台密度。

轻审批移动端仍交给 H5 / UniApp。

OA 不在 ExtJS 重建 IM、邮件服务器、视频会议。

---

## 26. School 规划

School 当前 Core 后端和菜单已经走得很快。

ExtJS 页面却完全没有跟上。

### 26.1 第一阶段页面

按已有菜单顺序：

```text
学校 / 校区 / 院系
专业 / 年级 / 行政班
学期 / 课程 / 教室
教师 / 学生 / 账号绑定
开课计划 / 教学班
排课 / 选课
宿舍分配
```

### 26.2 第二阶段

```text
实际课次
考勤
考试
成绩
学生请假
```

### 26.3 页面形态

ExtJS 在 School 的优势：

- 树形组织。
- 教务大表格。
- 批量成绩录入。
- 排课表。
- 学生批量分配。
- 宿舍分配。

这些页面不要照 AdminWeb 做成大量 Drawer。

### 26.4 上线前规则

某个 ExtJS School 菜单对应页面没完成时，不应保持正式可见。

先消灭死入口，再逐步开放。

---

## 27. Mall 与 MES

### Mall

AdminWeb 已经有较完整商城管理。

ExtJS 不需要为了“多端都有”马上复制一遍。

只有运营人员明确需要 ExtJS 高密度商城后台时再做。

### MES

MES 与 ERP 制造主数据、工单稳定后再进入 ExtJS。

ExtJS 会是 MES 很合适的操作端，但现在不提前搭空页面。

---

## 28. 代码质量原则

### 28.1 不拆稳定大文件只为“好看”

例如：

```text
GridLayoutManager.js
```

大，但职责复杂且已经稳定。

没有真实收益时不拆。

### 28.2 MainController 暂不分层

当前主要职责：

- 组织上下文。
- 菜单。
- 权限。
- Tab。
- 路由。

第一阶段先修正确性。

如果后续业务系统工作区继续膨胀，再考虑把“组织切换”独立为一个小 util。

不要提前建 WorkspaceService / NavigationManager / ContextFacade 三层。

### 28.3 GridCrud 保留

`GridCrud` 目前只解决真实重复问题。

继续使用。

不要升级成万能 Repository。

### 28.4 UserNames 保留但不扩大

只用于 Core DTO 没 join 人名的场景。

服务端已经有 `authorName / userName` 时直接用服务端字段。

---

## 29. 构建与发布规划

正式可发布必须满足：

### 开发构建

```text
sencha app build development
```

### 正式构建

```text
sencha app build production
```

### 产物检查

确认：

- `appconfig.js` 使用部署环境配置。
- `pages/**` 存在。
- iconfont 存在。
- 动态页能打开。
- FontAwesome 正常。
- 登录页资源存在。
- 不引用本机绝对路径。
- 不默认连接 5001。
- 不包含真实口令 / Token。

### SCSS 开发注意

继续保留 README 当前结论：

`Application.scss` 修改后需要重启 `app watch` 才能可靠重新编译样式。

不要把这个问题误判成 CSS 没生效。

---

## 30. 页面分类

### 🔴 第一阶段必须改

```text
hui/appconfig.js
hui/app/Application.js
hui/app/util/Api.js
hui/app/util/Session.js
hui/app/view/login/LoginController.js
hui/app/view/main/Main.js
hui/app/view/main/MainController.js
hui/app.json
Core ↔ ExtJS 菜单种子契约
```

关注点：

- 环境配置。
- 业务首页。
- 组织切换。
- 权限重载。
- 业务系统重算。
- 死菜单。
- iconfont。
- 动态页打包。
- production build。

### 🟡 需要收口

```text
pages/SysMenu/query.js
sys/Role.js
login/Login.scss
Application.scss
现有各业务页 Loading / Empty / Error
```

### 🟢 逻辑优先保留

```text
GridLayoutManager.js
GridLayout.js
GridCrud.js
UserNames.js
User / Org / Department / Employee
Blog / Forum / Space / Social
Video / Podcast
Chat / Storage
Job / Report / Member / Notification
```

这些以真实 Host 联调和小修为主。

### 🆕 新业务页

```text
ERP
Workflow V2 Renderer / Todo
OA
School
MES（后续）
Mall（按需要）
```

---

## 31. 实施顺序

## 阶段 0：生产基线与契约校准

目标：先让 ExtJS 的“真实系统”路径可信。

任务：

1. 默认配置不再指向 5001 契约桩。
2. 真实 Core 内部登录跑通。
3. 真实菜单 / 权限跑通。
4. 核对 extjs 菜单种子 route/component。
5. 未实现页面不对用户暴露。
6. `common/iconfont` 接入构建。
7. `pages/**` 进入 production 产物。
8. production build 稳定。

这是最高优先级。

## 阶段 1：主壳与上下文收口

1. 业务系统元数据进入 Session。
2. 首页按 `homeMenuCode` 定位。
3. 顶栏显示业务系统名称。
4. 组织切换正式接 `mine / switch`。
5. 切组织后重算 business systems。
6. 重载 my-permissions。
7. 重载 my-tree。
8. GridLayout cache 清理。
9. 完整面包屑。
10. 品牌与开发信息清理。

## 阶段 2：现有页面真实 Host 验收

分批：

```text
System
→ Content / Social
→ Video / Podcast
→ Chat / Storage
```

每批只处理真实问题。

不要趁联调顺手重构所有代码。

## 阶段 3：ERP 第一阶段

1. 基础资料。
2. 请购。
3. 询价。
4. 报价。
5. 采购订单。
6. Workflow 审批接线。

## 阶段 4：Workflow V2 + OA

1. ExtJS FormRenderer。
2. 待办 / 已办 / 我发起。
3. 流程轨迹。
4. OA 管理页面。

Designer 后置。

## 阶段 5：School

按当前 Core 已完成度逐批开放菜单和页面。

## 阶段 6：ERP 后续 / MES

在后端长业务链稳定后推进。

Mall 是否做 ExtJS 版按真实运营需求决定。

---

## 32. 第一批实际修改范围建议

第一批不要碰几十张业务页面。

只处理：

```text
appconfig.js
Application.js
Api.js
Session.js
LoginController.js
Main.js
MainController.js
app.json
Application.scss（仅 iconfont / 壳层必要样式）
Core ExtJS 菜单种子对齐项
```

目标验收：

1. 正式配置不默认连契约桩。
2. 真实 Host 可登录。
3. 当前业务系统名称可见。
4. 首页不再是框架信息占位页。
5. 当前业务系统没有对应组件的菜单不会成为正常死入口。
6. common/iconfont 能渲染 School 等新菜单图标。
7. dyn:SysMenu 在 production build 中可打开。
8. production build 可重复完成。
9. 组织切换端点到位后，不再要求二次密码。
10. 切组织会重新加载业务系统、权限、菜单和 GridLayout 上下文。

完成这批后，再进入现有页面真实 Host 联调。

---

## 33. 每个 ExtJS 管理页验收标准

一个页面至少检查：

- 菜单编码正确。
- businessSystemCode 正确。
- route / component 正确。
- Core API 真实可用。
- 页面权限正确。
- 高风险动作权限正确（如果存在）。
- Loading 正常。
- Empty 明确。
- Error 可重试。
- 401 行为明确。
- 403 业务消息不被吞。
- 分页正确。
- 查询条件稳定。
- 重置行为一致。
- 列宽合理。
- 长文本 Tooltip。
- 操作列不过宽。
- GridLayout 不串业务系统。
- 组织切换后旧数据不残留。
- 页面没有假数据 fallback。

复杂页面再加：

- 主从关系。
- 明细事务边界。
- 状态流转。
- Workflow 轨迹。
- 重复提交防护。

---

## 34. 明确不做

本轮不做：

- ExtJS 8 升级。
- 暗黑模式。
- 运行时主题引擎。
- 全站 Vue 化。
- 全站卡片化。
- 万能 BaseCrud。
- Repository / Service / Facade 前端分层套娃。
- 把所有页面迁成 `dyn:`。
- 为所有 CRUD 创建 Action Permission。
- 在 ExtJS 自己实现 Workflow Runtime Engine。
- 为复杂 ERP 单据强行动态表单化。
- 为了页面“丰富”造假 KPI。
- API 失败回退 Mock。
- 一次性复制 AdminWeb 所有业务页。

---

## 35. 最终目标

ExtJS 最终定位不是 AdminWeb 的旧版替代品。

它应成为 PEMS 的**重数据企业后台**：

```text
Platform
  系统管理 / 权限 / GridLayout / 审计

Community
  内容治理 / 社交治理 / 媒体治理

ERP
  采购 / 库存 / 合同 / 预算 / 制造前置

OA
  后台管理 / 重表格办公数据

School
  教务 / 排课 / 成绩 / 学生事务

MES
  工单 / 设备 / 质量 / 现场数据

Workflow V2
  待办 + Dynamic Form Renderer + Business Bound 审批
```

产品体验保持 ExtJS Classic 的效率优势，同时完成三件事：

1. **所有入口都是真实契约。**
2. **所有数据都来自真实 Core。**
3. **所有业务系统在同一套二维上下文下工作。**

这比重新换一套皮肤重要得多。

