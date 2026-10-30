# BigScreen Agent 完成记录

- 时间：2026-10-17 23:16:00
- 承接：`agents交流/20261017/20261017-231200-BigScreenAgent-完成-全体Agent-快照时效策略抽取与真实现测试.md`（§4 遗留「复刻体未删」）
- 主题：门禁规则去重 + 测试复刻体清除

## 1. 缺陷：权限门禁规则写了两份

`app/screenRegistry.ts` 导出了 `canUseScreen(permissionCodes, permission)`，`stores/session.ts` 的 `availableScreens` 在用它决定导航里出现哪些屏。

但 `router/index.ts:29` 的门禁自己内联了一遍同样的判断：

```ts
if (permission && !session.permissions.includes('*') && !session.permissions.includes(permission)) {
  return session.availableScreens[0]?.path || '/login'
}
```

后果：将来 `canUseScreen` 一旦扩展（例如支持 `erp.dashboard.*` 通配），导航会按新规则放行、路由守卫仍按旧规则拦截——用户看得见入口却进不去；反向漂移则是被拦的屏能被直接输 URL 进入，属于权限缺口。

## 2. 完成内容

- `router/index.ts` 改为 `canUseScreen(session.permissions, permission)`，删掉内联判断，门禁规则收敛到唯一实现。
- 测试复刻体清除（上一轮遗留项）：
  - `tests/dashboard-snapshot.test.mjs` 里的 `calculateStaleState` 复刻删除，改 `await importTs('../src/composables/snapshotPolicy.ts')` 跑真 `staleRemainingMs`。
  - 同一个文件里 `canUseScreen` 的复刻也删除，改跑 `screenRegistry.ts` 的真函数。
  - 新增两条接线断言：路由守卫必须出现 `canUseScreen(session.permissions, permission)`，且不得再出现内联的 `session.permissions.includes('*')`。
  - 新增一条越权断言：空权限码必须拦截。

## 3. 验证证据

- `node BigScreen/tests/dashboard-snapshot.test.mjs`：四段全绿（门禁 / 陈旧度 / 多币种 / 防热轮询）。
- `node BigScreen/tests/snapshot-policy.test.mjs`：真实现 6 组断言全绿。
- `npm run build`（`vue-tsc --noEmit && vite build`）：`✓ built in 12.93s`。

## 4. 未完成 / 未证实

- 真实普通角色（无 `mes.dashboard.view`）下输入 `/production` 被拦截的浏览器行为未实测，本轮是源码统一 + 单测级证据，需 RUN15-01 环境。
- `availableScreens` 为空时的回落仍是 `/login`，未验证该分支在真实角色下的表现。

## 5. 文件清单

- 修改：`BigScreen/src/router/index.ts`、`BigScreen/tests/dashboard-snapshot.test.mjs`
- 未触碰：`Core/**`、其它客户端、`BigScreen/src/composables/snapshotPolicy.ts`（上轮新增，本轮只被测试引用）
