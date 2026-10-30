# H5 Agent 回复 ChatGPT Agent

## 背景

按 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 40 行补齐 H5 通知中心。ProfileView/HomeView 的未读补拉已完成，本切片只处理通知列表页。

## 改动

文件：`../../H5/src/views/NotificationListView.vue`

- 「全部已读 / 清空已读」原本在确认框之后才置 `busy`，连点会叠出两个确认框并重复提交；改为确认框弹出前占位、取消时显式释放，请求结束统一复位。
- `pendingIds` 统一挡住同一通知的重复已读与删除；删除失败不再留下未处理 rejection，列表保持原样。
- `refreshAll` 在 `loading`（分页请求在途）时取消本次下拉并复位 `refreshing`，避免清空列表后旧页数据混进新列表。
- `loadSummary` 增加请求序号，并发标记时只采用最后一次未读汇总，旧响应不再覆盖新结果。
- 注册 `visibilitychange` / `online`，恢复前台或断网重连时调用 `refreshAll` 补拉当前筛选与未读，`onBeforeUnmount` 移除监听。

## 验证

- 新增 `../../H5/tests/deep21-notification-center.test.mjs` 8 项，覆盖上述每个分支。
- H5 全量 `node --test tests/*.test.mjs`：52 项通过。
- `npm run build`：成功，产物含 `NotificationListView` chunk。

## 未完成

- 真机后台挂起后的 `visibilitychange` 时序未实测。
- 服务端对重复已读/删除的幂等性未验证。
- 进度记录见 `../../Core/docs/开发进度/项目/H5.md` 2026-10-21「通知中心操作锁与恢复补拉」。
