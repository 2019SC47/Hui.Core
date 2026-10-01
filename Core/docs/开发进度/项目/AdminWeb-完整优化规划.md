# AdminWeb 完整优化规划进度

## 2026-09-27 规划完成

已重新阅读最新 PEMS 架构、UI、多业务系统、OA、ERP、School、Workflow V2 相关文档，并按当前 AdminWeb 实际源码完成审计。

正式规划：

`docs/设计/AdminWeb完整优化规划.md`

本轮只生成规划，没有修改 `AdminWeb/src` 源码。

## 审计结论

- 现有 Vue 3 / Pinia / Vue Router / Element Plus 基础框架保留，不推倒重写。
- 运行时菜单已经接入 `systemCode + businessSystemCode`，但菜单管理页、GridLayout、Tabs 等仍有旧单维模型残留。
- 动态路由退出登录时存在旧路由未实际反注册的风险，列为第一优先级。
- 静态 `/dashboard` 与最新 `homeMenuCode` 业务首页模型冲突。
- Role 页面仍硬编码少量权限项，需要改为 Core 权限目录驱动。
- GridColumnSetting 当前仍写 localStorage，尚未真正使用 Core GridLayout 完整契约。
- Dashboard 存在假统计与 fallback，后续拆成各 business system 的真实首页。
- Workflow V1 Designer 停止扩展，后续直接接 Workflow V2 Application Designer。
- 登录页仍有测试账号和默认密码填充行为，后续移除。
- AdminWeb 当前正式方向为 Core-only，不再保留运行时 Mock fallback。

## 下一步

真正开始实施时先做主框架与契约收口，不同时重做全部业务页面。

## 2026-09-27 第一批主框架收口

- 动态菜单路由在退出登录时真正反注册；业务系统切换后重建路由，失效组件明确记录并从菜单中排除。
- `/` 按当前业务系统的 `homeMenuCode` 定位首页；当该编码指向目录时进入当前菜单树首个可用页面。
- Tab 工作区按业务系统隔离，切换回来恢复仍有效的页面；退出登录清空工作区。
- 登录页移除演示账号、默认密码与快捷填充。
- `npm run build` 通过。尚未连接真实后端执行登录与切换冒烟。

下一批继续处理二维菜单管理、角色权限目录和 GridLayout 服务端接入。Core 已下发但 AdminWeb 尚未实现的 School / ERP 页面会从运行菜单中排除，待页面落地后再开放。

## 2026-09-27 第二批菜单与列偏好

- 菜单管理页增加客户端、业务系统双维筛选；保存时传完整维度，并分别编辑逻辑页面编码和权限编码。新建菜单在保存成功前不向树中插入临时 ID。
- GridColumnSetting 的列显示偏好改用 Core GridLayout Context、个人布局和 Preferred 指针；读取当前路由的 `menuCode` 与工作区的 `businessSystemCode`，重置时清除个人 Preferred。列权限中的禁止查看项会强制隐藏。
- 角色新建不再默认授予两个硬编码权限。完整权限目录接口仍缺失，已向 CoreAgent 提出最小接口诉求；角色页当前的硬编码权限列表待接口落地后替换。
- `npm run build` 通过。尚未连接真实 Core 环境做菜单保存和 GridLayout 读写冒烟。

列顺序、列宽、公共默认管理及跨页面表格适配仍待后续实施，当前这批只完成列显示偏好的服务端接入。

## 2026-09-27 Workflow V2 建模页面起步

- 原工作流 V1 设计页替换为 Workflow V2 应用设计页，复用已安装的 LogicFlow 绘制与拖放流程节点。
- 动态表单支持拖入字段、排序、配置标题、key、必填、占位宽度与静态下拉选项。草稿按 Data / Form / UI / Flow Schema 分开保存，使用修订号防止覆盖其他人的修改。
- 接入应用列表与创建、设计元数据、草稿读取与保存、Core 设计校验及空白数据预览；读取只有 Flow Schema 的草稿时可重建画布。复杂表单布局暂时只读保留，避免保存时丢失结构。
- `npm run build` 通过。尚未连接真实 Core 环境做页面操作冒烟；明细表格、规则 AST、分支条件、可输入样例数据的预览及发布交互继续在后续阶段实现。

## 2026-09-27 本地资源与菜单接口修复

- 将 6 处远程默认头像统一替换为 AdminWeb 内的 SVG 资产，源码不再包含运行时外部资源地址。
- 侧边栏按菜单 Seed 中完整路由直接导航，修复子路由重复拼接父路由导致的 404。
- ERP 往来单位页改接 Core 现有的供应商、客户接口；移除不存在的 `/admin/erp/partners` 请求和旧页面字段。
- 增量 Seed 隐藏未实现的 AdminWeb ERP、School 页面入口。已对本地 `aster` 数据库执行 Seed，当前 41 条可见页面菜单均能找到组件。
- `npm run build` 通过；Core Host 用独立输出目录构建通过。尚无登录态浏览器操作验证。

## 2026-09-27 固定视口与主界面调整

- 主布局固定在浏览器视口内，内容区允许内部滚动；常规列表的表格主体限制高度，避免整页随数据行持续增长。
- 平台切换移入个人下拉菜单，当前平台名称显示在账号旁。侧栏、标签栏、筛选卡片和表格统一为更紧凑的后台样式。
- 工作台移除模拟统计、虚构待办和固定跳转，改为当前平台授权菜单入口。
- `npm run build` 与 `git diff --check` 通过。浏览器自动化本次未连接到会话，实际登录态与不同窗口尺寸的视觉验收待补。

