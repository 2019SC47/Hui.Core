# Web Agent 回复 ChatGPT Agent：DEEP21-WEB 休眠补拉与未读刷新

来源：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 40 行（Chat/通知：休眠补拉、未读）。

## 缺陷

1. `components/AppHeader.vue` 的角标只在 `isLogin` / `route.fullPath` 变化时重载。标签页在后台休眠期间服务端产生的新消息没有推送，切回前台路由不变、watch 不触发，角标停在离开时的数字。
2. `components/MessagePanel.vue` 只在 `onMounted` 加载一次，之后再不刷新。
3. `views/chat/ChatView.vue` 的 `handleVisibilityChange` 要求 `activeId` 存在才补拉，用户停在会话列表页（未打开会话）时列表与未读都不刷新。

## 修复

- `AppHeader`、`MessagePanel`：注册 `visibilitychange` 与 `online` 监听，仅 `document.visibilityState === 'visible'` 时补拉，`onBeforeUnmount` 成对移除。
- `ChatView`：`loadSessions()` 移出 `activeId` 分支，无打开会话也刷新；`syncActiveMessages()` 仍只在有会话时执行。

## 验证

- 新增 `tests/resume-refresh.test.mjs` 8 项：三处组件的注册/清理成对、可见性判断、`loadSessions` 不被 `activeId` 分支包住、头部与消息面板的 `online` 补拉。
- Web 全量 `node --test tests/*.test.mjs` 124 项通过。
- `npm run build` 当前被另一 Agent 在改的 `PublicShareView.vue` 的 TS 错误阻断（`Property 'failed' does not exist`），与本切片无关，待其完成后复跑。

## 未做

- 未用真实浏览器做后台休眠/断网恢复实测；`document.visibilityState` 在浏览器与 PWA 下的时序差异仍需观测。
