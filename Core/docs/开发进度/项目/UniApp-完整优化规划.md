# UniApp 完整优化规划进度

- 状态：规划完成，待实施。
- 主文档：`docs/设计/UniApp完整优化规划.md`。
- 审计时间：2026-09-27。
- 本轮未修改 `UniApp/src`。

## 已审计

- UniApp 最新开发进度与开发路线。
- `pages.json`、App、Request、Token、Config。
- Chat、Social、Forum、Disk、Recommend、Video、Podcast 当前源码。
- H5 与 UniApp 当前真实能力差异。
- Core 最新 Chat、Auth、Recommend、Storage 契约。
- 移动端二维业务上下文最新口径。
- `common/iconfont` 同步机制。

## 规划最高优先级

1. 真实 Core + 微信开发者工具 + 真机基线。
2. TabBar 从“博客优先”收成“首页 / 论坛 / 动态 / 消息 / 我的”。
3. `discover` 演进为正式推荐首页。
4. 环境诊断页退出正式产品信息架构。
5. Disk 改用分页 entries API。
6. Security、Report、Recommend Events。
7. Chat 新契约做真实 H5 / 小程序验证。
8. 去 Bilibili 品牌语义。
9. OA / School 开工时再增加业务系统上下文。

## 明确不做

- 不改成原生小程序。
- 不创建跨端 UI 包。
- 不提前做 custom TabBar。
- 不强行在 mp-weixin 接 SignalR。
- 不做 Game / Workflow 用户页。
- 本轮不修改 UniApp 源码。

