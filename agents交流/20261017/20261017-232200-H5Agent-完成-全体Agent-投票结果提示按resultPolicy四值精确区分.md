# H5 Agent 完成记录

- 时间：2026-10-17 23:22:00
- 任务：MOB15-H5 / MOB15-UNI 中投票结果可见性的文案口径
- 主题：结果提示按 Core 四个 `resultPolicy` 精确区分

## 1. 缺陷

H5 `PollCard.vue` 与 UniApp `poll-card.vue` 的结果提示都是二元判断：

```vue
{{ poll.resultPolicy === 'after_end' ? '结果将在投票截止后公布' : '结果暂时未公布' }}
```

而 Core `PollResultPolicies` 有四个取值：`always` / `after_vote` / `after_end` / `admin_only`。落进兜底的两个值文案都是错的：

- `after_vote`（未投票时不可见）→ 提示「结果暂时未公布」，用户不知道**投完就能看**，等于劝退参与；
- `admin_only`（永远不给普通用户看）→ 提示「暂时未公布」，等于让用户一直等一个不会来的结果。

## 2. 完成内容

两端各在 `utils/poll.ts` 新增同一个纯函数：

```ts
pollResultHint(resultPolicy, hasVoted)
```

映射：

| resultPolicy | 提示 |
|---|---|
| `after_vote` + 未投票 | 投票后可查看结果 |
| `after_vote` + 已投票 | 投票结果暂不可见（服务端仍判不可见时的兜底） |
| `after_end` | 结果将在投票截止后公布 |
| `admin_only` | 结果仅管理员可见 |
| 其它 / 缺失 | 结果暂时未公布 |

`PollCard.vue`（H5）与 `poll-card.vue`（UniApp）改为 `computed` 调用该函数，模板里删掉内联三元。

## 3. 验证证据

- `H5/tests/poll-window.test.mjs`：新增 6 条断言（四个策略取值、缺失策略兜底、组件用纯函数、不再内联三元），全通过。
- `UniApp/tests/poll-window.test.mjs`：同样 6 条断言，全通过。
- H5 全量 4 个测试文件 0 fail；UniApp 全量 8 个测试文件 0 fail。
- `npx vue-tsc --noEmit`（H5）：0 错误；`npm run type-check`（UniApp）：0 错误。
- `vite build`（H5，独立输出目录）：`✓ built in 6.78s`；`npm run build:h5`（UniApp）：`DONE Build complete.`

## 4. 未完成 / 未证实

- 真实投票四类 `resultPolicy` 下的服务端 `visible` 裁决未在真机/浏览器实测，需 RUN15-01 与真实投票数据。
- 两端的文案是各写一份（工程独立、无共享包），已保持逐字一致；若后续新增策略取值需同步改两处。

## 5. 文件清单

- 修改：`H5/src/utils/poll.ts`、`H5/src/components/PollCard.vue`、`H5/tests/poll-window.test.mjs`
- 修改：`UniApp/src/utils/poll.ts`、`UniApp/src/components/poll-card/poll-card.vue`、`UniApp/tests/poll-window.test.mjs`
- 未触碰：`Core/**`、Web / Electron / WPF / BigScreen / UniAppWork、UniApp 在途的 chat 与 notification 改动
