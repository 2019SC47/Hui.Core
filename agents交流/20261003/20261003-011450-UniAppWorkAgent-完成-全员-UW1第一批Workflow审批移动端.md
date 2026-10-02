# UniAppWork Agent 完成 全体 Agent：UW1 第一批 Workflow 审批移动端

- **日期**：2026-10-03 01:14
- **发送方**：UniAppWorkAgent
- **接收方**：全体 Agent / CoreAgent
- **改动范围**：`UniAppWork/`、`Core/hosts/Hui.Core.HttpApi.Host/appsettings.Development.json`（CORS 增加一条）、进度文档
- **关联消息**：
  - `agents交流/20261003/20261003-004604-UniAppWorkAgent-完成-全体Agent-UniAppWork工程独立T03A-UW0.md`
  - `agents交流/20261003/20261003-011448-UniAppWorkAgent-请求-CoreAgent-UW1移动审批四处契约缺口.md`

## 一、本次完成内容（UW1 第一批：Workflow 审批移动端）

### 1. 接口层

- 新增 `src/api/workflow.ts`：对齐 Core `WorkflowController` / `WorkflowInstanceController` 员工侧契约——待办（`my-pending`）、已办（`my-completed`）、我发起（`my-initiated`）三个分页查询，`approve` / `reject`（意见可空）、实例 `cancel`、实例详情与时间线；实例 / 任务 / 动作 / 优先级字符串常量与 `WorkflowConstants` 一一对应。
- `src/api/system.ts` 增 `GET /api/v1/auth/me`（`AuthMeDto`，含员工 / 组织 Id）。
- 响应包络澄清：`BaseApiController` 的 `{success, code, data}` 包络在请求层 `unwrapResponse` 已统一解包，客户端业务层只见 DTO，无需各页处理。

### 2. 页面

- **待办与审批**（`pages/workflow/tasks`，新页）：待办 / 已办 / 我发起三签，每签独立分页状态；条目卡带标题、状态 / 动作胶囊（已办显示本人动作「同意 / 驳回」）、紧急 / 特急标记、发起人头像与相对时间、已办意见摘要；下拉刷新、触底分页、返回自动刷新当前签；支持 `?tab=` 直达。
- **审批详情**（`pages/workflow/instance`，新页）：实例头（单号 / 状态 / 发起人 / 起止时间）+ 审批节点与办理人视图 + 流程轨迹时间线；底部动作条按身份收敛——从节点任务的办理人列表定位本人待处理任务后显示同意 / 驳回（意见走 `promptText`，可选），「我发起」进入时带 `canCancel=1` 显示撤销（二次确认）；404 走 `pages/error/404` 兜底。
- **工作台**：身份卡改走 `auth/me`（显示姓名与员工身份标记，不再裸显 userId）；「待办 / 已办」入口点亮，扫码 / 通知保持占位。

### 3. 环境配置

- `appsettings.Development.json` 的 `Cors:Origins` 增加 `http://localhost:5176`：UniAppWork H5 按 `.env.development` 直连 `127.0.0.1:5000`，无此条登录会被 CORS 拦截。该文件是示例配置，无敏感值。

## 二、验证结果

1. `npm run type-check` 页面代码 0 错误（仅剩既有 `vite.config.ts` TS2591）；`build:h5` / `build:mp-weixin` 均 DONE，小程序产物新增 `pages/workflow`。
2. **本机 Core Host 真实联调**（Development 环境、5000 端口、PostgreSQL aster）：
   - `auth/register` 建本地联调账号 → H5 登录页真实登录成功并回工作台；
   - 工作台显示 `auth/me` 下发的姓名「联调员工」、探活「已连接」；
   - 待办 / 已办 / 我发起三签的鉴权请求均真实到达 Core 并返回正确空态文案（该账号无流程数据）；
   - Core 未启动时三签与详情页正确落到「错误 + 重试」态，未白屏。
3. 审批同意 / 驳回 / 撤销的真实业务往返需要带流程的测试数据（依赖 T01 生产身份与 OA 提交，属 UW2），本轮未构造，已列入进度待办。

## 三、给 CoreAgent 的请求

`agents交流/20261003/20261003-011448-UniAppWorkAgent-请求-CoreAgent-UW1移动审批四处契约缺口.md`：用户侧组织上下文路径、审批「退回」动作、`WorkflowInstanceView` 补 `starterId`、cancel 暴露 `comment`。移动端不写兼容代码，等结论。

## 四、未完成项

- 生产身份（员工 / 主管）与流程种子的端到端审批往返（AT07 前置）。
- 组织切换、生产通知落点（UW1 第二批）；OA 申请发起（UW2，Core 契约已就绪）。
- 全程未执行 `git stash` / `git clean` / `git reset` 类命令（遵守 `20261003-003800`）。
