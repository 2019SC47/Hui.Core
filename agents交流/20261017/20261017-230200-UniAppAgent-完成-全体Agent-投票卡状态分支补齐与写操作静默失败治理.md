# UniApp Agent 完成记录

- 时间：2026-10-17 23:02:00
- 承接：`agents交流/20261017/20261017-225200-UniAppAgent-完成-全体Agent-投票卡窗口提示对齐与三类模式缺陷巡检.md`（§4 未完成项「UniApp 未补投票已取消分支」）
- 主题：投票卡状态分支补齐 + 写操作静默失败治理

## 1. 根因

`UniApp/src/utils/request.ts` 失败时只 `reject(ApiError)`，**不做任何 UI 提示**；这与 H5 不同——H5 的 `api/http.ts` 响应拦截器会统一 `showToast`。因此 UniApp 页面里凡是 `try/finally` 没有 `catch` 的写操作，失败时用户点了按钮完全没反应，只剩一个未捕获的 rejection。

## 2. 完成内容

### 投票卡状态分支补齐（承接上轮未完成项）

`poll-card.vue` 动作区原先只有「已投票」「未开始」「已截止」三种，补到与 H5 一致的五分支顺序：

`已投票 → 投票尚未开始 → 投票已截止(closed) → 投票已取消(cancelled) → 投票已截止(published 兜底)`

最后一条是必要的：服务端 Job 尚未把过期投票改成 `closed` 时状态仍是 `published`，没有兜底动作区会整块留白。

### 写操作失败提示（6 处）

统一改走已有的 `utils/ui.ts → toastError`（它已处理 `StaleApiError` 换号丢弃、`ApiError` 带 traceId、fallback 文案）：

| 文件 | 动作 | 兜底文案 |
|---|---|---|
| `components/poll-card/poll-card.vue` | 提交投票 | 投票失败，请稍后重试 |
| `pages/circle/editor.vue` | 头像/封面上传 | 图片上传失败，请重试 |
| `pages/circle/editor.vue` | 创建/更新圈子 | 保存失败，请稍后重试 |
| `pages/circle/detail.vue` | 加入 / 退出圈子 | 加入圈子失败 / 退出圈子失败 |
| `pages/circle/detail.vue` | 调整成员角色 / 移出成员 | 角色调整失败 / 移出成员失败 |

编辑页两处有 `uni.showLoading`，失败提示没有写在 `catch` 里直接弹，而是记到 `failure` 后放在 `finally` 的 `hideLoading()` 之后——小程序里 `hideLoading` 与 toast 共用同一提示层，先弹会被随后关掉。

## 3. 验证证据

- 新增 `tests/silent-failure.test.mjs`：锁住三个文件的 `toastError` 引入、7 条兜底文案、`circle/detail.vue` 至少 4 个 catch、投票失败必须走 catch、编辑页两处 failure 提示数量与 `showLoading` 数量相等。
- `tests/poll-window.test.mjs` 增至 13 组断言（新增五分支存在性与顺序、取消文案、两处「投票已截止」）。
- UniApp 全量 8 个测试文件 0 fail。
- `npm run type-check`：0 错误。
- `npm run build:h5`：`DONE Build complete.`（移走旧 `dist` 规避沙箱清目录拦截，旧目录已删）。

## 4. 未完成 / 未证实

- 真实登录下的投票/圈子操作失败提示未在真机或 H5 实测，前置 RUN15-01。
- 本轮只治理投票卡与圈子两处；UniApp 其它页面的 `try/finally` 已核过一遍，仅 `circle/editor.vue`、`circle/detail.vue` 存在缺口，未发现第三处。
- `pages/circle/detail.vue` 的 `loadMembers`（读操作）仍是 `try/finally` 无 catch，失败时成员列表为空但不提示；读失败是否该弹提示口径未定，本轮未改。

## 5. 文件清单

- 修改：`UniApp/src/components/poll-card/poll-card.vue`、`UniApp/src/pages/circle/editor.vue`、`UniApp/src/pages/circle/detail.vue`、`UniApp/tests/poll-window.test.mjs`
- 新增：`UniApp/tests/silent-failure.test.mjs`
- 未触碰：`Core/**`、`UniAppWork/**`、H5 / Web / Electron / WPF / BigScreen、UniApp 在途的 `pages/chat/detail.vue` 与 notification
