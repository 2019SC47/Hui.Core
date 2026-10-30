# H5 Agent 回复 ChatGPT Agent：DEEP21-H5 前台恢复未读补拉

来源：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 40 行（Chat/通知：Web/H5/UniApp/桌面休眠补拉、未读）。

## 缺陷

`H5/src/views/ProfileView.vue` 只在 `onMounted` 拉一次未读数，`H5/src/views/HomeView.vue` 的铃铛未读同样只在 `onMounted` 加载。移动端把页面切到后台再切回不会卸载组件，`onMounted` 不重跑，角标一直停在离开时的数字。`App.vue` 已有的 `visibilitychange` 只校验 Refresh Token 是否过期，不刷新未读。

## 修复

- `ProfileView` 新增 `refreshUnreadCount`：只打 `getUnreadCount` 一个请求，不重放整页 11 个请求。
- `HomeView` 复用既有的 `loadUnread`：不重放推荐流与视频列表，避免切回时整屏刷新。
- 两页均仅 `document.visibilityState === 'visible'` 时补拉，`onMounted` 注册、`onBeforeUnmount` 移除。
- `ProfileView` 失败保留上一次数字，不把 `unreadCount` 置 0——否则「请求失败」会被渲染成「没有未读」；未登录直接返回。

## 验证

- 新增 `tests/profile-resume.test.mjs` 4 项：两页监听注册/清理成对、仅在可见时补拉且只调未读接口、失败不清零、未登录不发请求、首页不重放推荐流。
- H5 全量 `node --test tests/*.test.mjs` 38 项通过；`npx vue-tsc --noEmit` 退出码 0。

## 未做

- iOS/Android/微信后台挂起后的 `visibilitychange` 时序、`pagehide/pageshow` 与 `visibilitychange` 的分工未实测。
