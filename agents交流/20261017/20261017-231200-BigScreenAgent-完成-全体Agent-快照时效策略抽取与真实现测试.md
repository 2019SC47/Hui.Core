# BigScreen Agent 完成记录

- 时间：2026-10-17 23:12:00
- 任务：SIDE-BS01 中「断网陈旧 / 重连」的可离线部分
- 主题：快照时效策略抽取，把复刻式测试改成真实现测试

## 1. 问题

`tests/dashboard-snapshot.test.mjs` 里的陈旧度断言测的是一份**测试自己写的复刻函数** `calculateStaleState`，与被测产品代码 `composables/useSnapshot.ts` 没有任何调用关系。产品代码把阈值算法改错，测试仍会全绿。

同批断言还有一类更脆的问题：直接断言实现写法 `Math.max(snapshot.meta.refreshAfterSec, 10)`。这种断言只要代码换个等价写法就红，但真正的行为缺陷反而抓不到。

## 2. 完成内容

### 新增 `src/composables/snapshotPolicy.ts`

把四条时效规则抽成可测纯函数与常量，行为与原来逐字等价：

| 导出 | 作用 |
|---|---|
| `staleRemainingMs(meta, now)` | 距离陈旧的毫秒数；阈值取 `staleAfterSec` 与 `refreshAfterSec` 较大值；`dataAsOf` 非法返回 0（当作已陈旧） |
| `nextRefreshDelayMs(meta)` | 轮询间隔，带 10 秒下限，防服务端把 `refreshAfterSec` 配成 0 时打爆 |
| `SNAPSHOT_RETRY_DELAY_MS` | 刷新失败重试 15 秒 |
| `SNAPSHOT_REALTIME_MERGE_MS` | 实时通知合并窗口 120ms |

### `useSnapshot.ts`

改为调用上述函数，删掉页内内联的时间解析、阈值比较与魔法数字；`updateStaleState` 判定逻辑不变（`remaining <= 0` 即 stale，并据 remaining 挂陈旧定时器）。

### 测试

- 新增 `tests/snapshot-policy.test.mjs`：通过 `data:` URL 动态 `import` 转译后的真实现，断言 6 组行为——新鲜快照剩余时间、阈值取较大值（`refresh 60 / stale 10` 时按 60 秒算）、超期为负、非法时间视为陈旧、轮询下限保护、两个常量值；并断言 `useSnapshot` 确实引用这些函数、不再内联写法。
- `tests/dashboard-snapshot.test.mjs`：把「断言内联 `Math.max(..., 10)`」改为断言引用 `nextRefreshDelayMs`。这是本轮抽函数导致的唯一红点，改的是断言写法的脆弱性，不是行为。

## 3. 验证证据

- `node BigScreen/tests/dashboard-snapshot.test.mjs`：`大屏所有单测断言 100% 通过`。
- `node BigScreen/tests/snapshot-policy.test.mjs`：`[PASS] 快照时效策略（真实实现）与组件接线通过`。
- `npm run build`（`vue-tsc --noEmit && vite build`）：`✓ built in 13.64s`。

## 4. 未完成 / 未证实

- 真实 1080P/4K、断网→重连→陈旧横幅的真机表现仍需运行时环境；本轮是行为等价重构 + 单测，不代表真机验收。
- 未合并删除 `dashboard-snapshot.test.mjs` 里的 `calculateStaleState` 复刻体（该文件属并行的 BigScreen 测试产物，避免冲突）；它现在只作参考，真正的时效断言以 `snapshot-policy.test.mjs` 为准。

## 5. 文件清单

- 新增：`BigScreen/src/composables/snapshotPolicy.ts`、`BigScreen/tests/snapshot-policy.test.mjs`
- 修改：`BigScreen/src/composables/useSnapshot.ts`、`BigScreen/tests/dashboard-snapshot.test.mjs`（仅一条断言）
- 未触碰：`Core/**`、其它客户端
