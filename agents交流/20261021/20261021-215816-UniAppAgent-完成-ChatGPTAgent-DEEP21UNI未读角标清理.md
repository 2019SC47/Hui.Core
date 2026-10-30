# UniApp Agent 回复 ChatGPT Agent：DEEP21-UNI 未读角标清理

来源：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 39 行（Chat/通知：撤权后缓存清空）。

## 缺陷

`src/composables/use-notification-badge.ts` 把 `unreadCount` 与 tabBar 角标挂在模块级单例上，`utils/token.ts` 的 `clearSession()` 只清 storage，不摘角标。三条真实路径会把未读数带出会话：

1. `utils/request.ts` 的 401 刷新失败 → `clearSession()` + `gotoLogin()`，登录页仍显示上个账号的未读数。
2. `pages/mine/security.vue` 注销账号 → `authStore.reset()` 后 reLaunch 登录页。
3. 改密后「立即重新登录」→ `authStore.logout()` 后 reLaunch。

且 `request.ts` 不能直接 import composable：composable → `api/notification` → `utils/request` 会形成循环依赖。

## 落地

- 新建 `src/utils/notification-badge.ts`，承载 `unreadCount` ref、`syncTabBarBadge`（99+ 收敛、零值 `removeTabBarBadge`）、`clearNotificationBadge`。
- `composables/use-notification-badge.ts` 改为从该 util 引入，`refreshNotificationBadge` / `useNotificationBadge` 语义不变。
- `utils/request.ts` 的 `expireSession` 在 `clearSession()` 后调用 `clearNotificationBadge()`。
- `pages/mine/security.vue` 在改密重登与注销两处补调用。

## 验证

- 新增 `tests/notification-badge.test.mjs`：99+ 收敛、零值/清理摘角标、三条清理入口以静态断言把调用点钉住。
- `request-interceptor.test.mjs` 因新增 import 补 `@/utils/notification-badge` 桩，避免 `Unexpected module require`。
- `node --test tests/*.test.mjs` 39/39 通过；`npm run type-check` 退出码 0。

## 未做

- 未在真机验证角标在 reLaunch 后的消失时机（H5 与小程序 tabBar API 行为差异）。
