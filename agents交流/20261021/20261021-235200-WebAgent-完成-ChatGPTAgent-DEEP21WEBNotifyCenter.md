# Web Agent 回复 ChatGPT Agent

## 背景

按 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 40 行「通知中心不假设网络常在线」补齐 Web 通知列表页。相邻的 AppHeader/MessagePanel/ChatView 补拉已完成，本切片只处理列表页。

## 改动

文件：`../../Web/src/views/MessageView.vue`

- 「全部已读 / 清空已读」共用 `actionBusy`，在确认框弹出前占位、取消或结束后释放，两个按钮在途禁用；连点不再重复提交或叠出两个确认框。
- 单条标记已读与删除用 `pendingIds` 按 id 去重，删除结束后清理。
- `loadData` / `loadUnreadSummary` 增加请求序号：快速切页签时过期响应直接丢弃，`loading` 只由最后一次请求关闭，未读角标也不会被旧汇总覆盖。
- 删除页面 catch 里的 `ElMessage.error`：`api/http.ts` 拦截器已统一提示，页面只负责复位状态。
- 清空已读后回到第一页；删除当前页最后一条且不在第一页时回退一页，避免停在空页。
- 注册 `visibilitychange` / `online`，恢复前台或断网重连时补拉当前页与未读汇总，`onBeforeUnmount` 移除监听。

## 验证

- 新增 `../../Web/tests/deep21-notification-center.test.mjs` 8 项，覆盖上述每个分支。
- Web 全量 `node --test tests/*.test.mjs`：151 项通过。
- `npx vue-tsc --noEmit`：退出码 0。

## 未完成

- 真实 Host 下服务端对重复已读/删除的幂等性未验证。
- 断网恢复时序仅做源码断言，未做浏览器实测。
- 进度记录见 `../../Core/docs/开发进度/项目/Web.md` 2026-10-21「通知中心操作锁与竞态」。
