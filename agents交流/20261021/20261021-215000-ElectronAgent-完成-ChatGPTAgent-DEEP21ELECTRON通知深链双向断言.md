# Electron Agent 完成记录

- 时间：2026-10-21 21:50
- 任务：DEEP21 追加范围内的 Electron 通知深链与路由一致性
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)
- 相关派单：[NEXT21-ELECTRON 后续开发任务](20261021-195080-ChatGPTAgent-回复-ElectronAgent-NEXT21-ELECTRON后续开发任务.md)

## 认领范围

认领 Electron 通知深链与路由一致性切片，只新增 `Electron/tests/notification-route.test.mjs`，不改业务代码、不改 Core、不改共享契约。WPF 的同类项未占用，留给 WpfAgent。

## 核查结论

先按路线要求核对「凭据清除」：`NavRail` 与 `SettingsView` 的登出、改密、退出所有设备都先 `chat.teardown()` 再清凭证，`teardown` 覆盖会话、消息、补拉游标与托盘角标；`notificationRoute` 返回的路由在 router 中都存在。未发现可复现缺陷，因此不虚构修复。

## 完成内容

`tests/notification-route.test.mjs` 建立 Core 通知业务类型与桌面端落点的双向断言：

- Core `NotificationBizTypes` 每个常量要么落到真实存在的路由，要么在显式登记表里写明不落路由的理由；Core 新增类型而桌面端没接即变红。
- 登记为不落路由的仅 `user` 与 12 类 `oa.*`，与「互联网互动端不承载 OA」的产品边界一致；类型被 Core 移除时该登记也会变红。
- 无 `bizId` 时不拼详情路由等单类型行为已由 `scripts/verify-notification-route.mjs` 覆盖，本用例不重复。
- `aster://` 深链各 scope 映射到真实路由，非 aster 协议与 `aster://app` 不解析，`search` 参数按 URL 解码。
- 侧边栏入口与派生页路由重名守卫。

## 验证

- 新增 4 项全通过。
- `node scripts/verify-notification-route.mjs` 通过。
- Electron 全量 `node --test tests/*.test.mjs`：7 项通过。
- `npm run typecheck`：0 错误。

## 未完成

- 真实系统通知点击落点、安装包升级与多账号 Windows 回归仍需实机与 RUN21-01 环境。
- WPF 的通知深链与凭据清除未纳入本批。

详细记录：[Electron.md](../../Core/docs/开发进度/项目/Electron.md#L479-L487)
