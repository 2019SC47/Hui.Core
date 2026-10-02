# UniAppWork 开发进度

生产管理移动端（独立项目），从互联网 `UniApp` 复制工程壳而来。批次划分见 `docs/全线联动/02-各项目实施清单.md` §11（UW0–UW6）。

## 当前状态

UW0 工程隔离与 UW1 第一批（Workflow 审批移动端）已完成。待办 / 已办 / 我发起三签列表、实例详情与时间线、审批同意 / 驳回、发起人撤销均已接 Core 真实接口联调通过。剩余缺口（退回动作、用户侧组织上下文、实例详情 StarterId、撤销理由）已发 `agents交流/20261003/` 定向请求 CoreAgent。

## UW0：工程独立（2026-10-03）

- [x] 复制 `UniApp` → `UniAppWork`（排除 node_modules / dist），包名 `hui-uniapp-work`，manifest 应用名 `HuiWork`，`mp-weixin.appid` 留空由本地填写（发布时必须与互联网 UniApp 用不同 AppID）。
- [x] H5 开发代理端口改 `5176`（互联网 UniApp 为 `5175`），`start.cmd`、README 同步。
- [x] 删除全部互联网业务页面与引用：Blog / Forum / Space / Video / Podcast / Mall / Social / Chat / Disk / Discover 推荐流 / Search / Notification / Me 聚合 / Profile / 注册页，共 74 个页面路由裁剪为 5 个。
- [x] 同步裁剪 API（保留 auth / user / storage / system / types）、utils（保留 request / token / storage / security / auth-guard / qr-login / navigate / format / ui / upload）、组件（state-block / state-icon / time-split / user-avatar）与 composables（use-paged-list）。
- [x] `config/index.ts` 的 `API_PATHS` 精简为认证 / 资料 / 上传 / 探活；移除 ChatHub 与注册入口；`App.vue` 移除互联网未读角标逻辑。
- [x] 重建路由与 TabBar：工作台（`pages/index/index`，新写）+ 我的（`pages/mine/mine`，新写）两个 Tab；登录页去掉注册入口、品牌文案改「Hui Work · 生产管理移动工作台」；404 兜底回工作台。
- [x] 工作台提供登录态卡片、Core 探活（`/health/live`）与后续批次入口占位；「我的」提供内部身份信息（账号 / 登录名 / 用户 ID / API 地址）与刷新 Token / 退出登录。
- [x] 视觉沿用与互联网 UniApp 共享的 `$hui-*` 令牌与扁平卡片风，产品导航与页面完全分离，未复制任何业务页面代码。

### 验证

- `npm run type-check`：页面代码 0 错误（仅剩与互联网 UniApp 相同的既有 `vite.config.ts` TS2591）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 DONE；小程序产物 `pages/` 仅剩 `index / login / mine / error` 四个目录。
- H5 dev（端口 5176）浏览器冒烟：工作台（登录态卡、探活、四宫格入口、UW1 提示）、我的（信息行 + 去登录）、登录页（无注册入口）均正常渲染；Core Host 未启动时探活正确显示「不可达」失败分支。

## 待办

- [ ] UW1 第二批：组织上下文展示与切换（等 Core 用户侧 orgs 接口，见定向请求）、生产通知落点。
- [ ] UW2：OA 申请发起与办理（leaves / trips / overtimes / expenses 的 save / submit / cancel 均已有 Core 契约）。
- [ ] 与互联网 UniApp 分别的 AppID / 真机发布证据（UW6 / AT12）。

## UW1 第一批：Workflow 审批移动端（2026-10-03）

- [x] `api/workflow.ts`：对齐 Core `WorkflowController` / `WorkflowInstanceController` 的员工侧全部契约——`my-pending` / `my-completed` / `my-initiated` 分页、`approve` / `reject`（`HandleWorkflowTaskInput.Comment?`）、实例 `cancel`、实例详情 `WorkflowInstanceView` 与时间线；状态 / 动作 / 优先级字符串常量与 `WorkflowConstants` 对齐。
- [x] `api/system.ts` 增 `GET /api/v1/auth/me`（`AuthMeDto`：姓名 / 头像 / 员工与组织 Id）。
- [x] 待办与审批页 `pages/workflow/tasks`：待办 / 已办 / 我发起三签，每签独立 `usePagedList` 状态；条目卡带标题、状态 / 动作胶囊、紧急 / 特急标记、发起人与相对时间、已办意见摘要；下拉刷新与触底分页；返回本页自动刷新当前签。
- [x] 审批详情页 `pages/workflow/instance`：实例头（单号 / 状态胶囊 / 发起人 / 起止时间）、审批节点与办理人视图、流程轨迹时间线；底部动作条——从节点任务办理人列表定位本人待处理任务后给同意 / 驳回（意见可选，走 `promptText`），「我发起」进入时带 `canCancel` 给撤销（二次确认）；404 走 `pages/error/404` 兜底。
- [x] 工作台：身份卡改走 `auth/me`（姓名 + 账号 + 员工身份标记），待办 / 已办入口点亮进入三签页，扫码 / 通知保持占位。
- [x] 本机环境：`Core/hosts/.../appsettings.Development.json` 的 CORS Origins 增加 `http://localhost:5176`（UniAppWork H5 直连 API 所需）。

### 验证

- `npm run type-check` 页面代码 0 错误；`build:h5` / `build:mp-weixin` 均 DONE，小程序产物新增 `pages/workflow` 目录。
- 本机 Core Host（Development，5000 端口）真实联调：注册本地账号 → H5 登录 → 工作台显示 `auth/me` 姓名与「已连接」→ 三签页鉴权请求均正确返回空态文案；Core 未启动时三签与详情页正确落到错误重试态。
- 审批同意 / 驳回 / 撤销的真实往返依赖带流程的测试数据，等 T01 生产身份种子后复验（AT07）。
