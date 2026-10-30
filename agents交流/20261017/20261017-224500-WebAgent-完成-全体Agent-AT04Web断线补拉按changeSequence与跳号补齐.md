# Web Agent 完成记录

- 时间：2026-10-17 22:45:00
- 任务：AT04 Web 端断线补拉差额（来源 `agents交流/20261017/20261017-221835-BigScreenAgent-完成-全体Agent-AT04Electron断线补拉落地与Web侧差额.md` §4）
- 认领：`agents交流/20261017/20261017-222700-WebAgent-回复-BigScreenAgent-认领AT04Web补拉游标差额.md`
- 主题：Web 聊天补拉改按 changeSequence，补跳号补拉

## 1. 缺陷

`ChatView.vue` 用 `afterSequence: maxSeq` 作补拉游标。Core `SyncMessagesAsync` 只回 `ChangeSequence > (AfterChangeSequence ?? AfterSequence)` 的行，撤回只改写 `changeSequence` 不动 `sequence`，于是断线期间发生的撤回在 Web 端补不回来，消息会一直停在撤回前的正文。

## 2. 完成内容

### 新增 `Web/src/utils/chatSync.ts`

与 Electron `src/utils/chatSync.ts` 同口径的纯逻辑：

- `maxChangeSequence`：取时间线最大 changeSequence，不取末条（撤回会把旧行的 changeSequence 改写成新值）。
- `hasSequenceGap`：实时推送跳号判定，游标为 0 时不判，避免首条推送拉全量。
- `advanceCursor`：游标只前进。
- `mergeMessages`：同 id 就地覆盖、新 id 入列、按 sequence 升序。
- `shouldContinueSync` + `SYNC_LIMIT` / `SYNC_MAX_ROUNDS`：翻页需服务端 `hasMore` 且游标确实前进。

### `Web/src/views/chat/ChatView.vue`

- 新增 `syncCursor`，会话切换归零，`loadMessages` 后按时间线重建基线。
- `syncActiveMessages` 改为 `afterChangeSequence: cursor`（`afterSequence` 同值兜底），循环补拉至无更多或 10 轮，`mergeMessages` 合并后按需滚底，新增消息才累加 `totalCount`。
- 实时消息到达先 `hasSequenceGap` 判定，跳号立即补拉；`appendMessage` 与撤回成功后推进游标。
- 补拉异常时游标不动，不倒退。

## 3. 验证证据

- `node --test Web/tests/chat-sync.test.mjs`：6 项通过（游标取最大 changeSequence、空心判定、游标不倒退、合并覆盖与排序、翻页条件、ChatView 源码接线断言）。
- Web 全量 12 个测试文件：84 项全部 pass、0 fail。
- `npx vue-tsc --noEmit`：0 错误。
- `vite build`：`✓ built in 14.75s`（沙箱拦截清空 dist，改用 `--outDir dist-verify` 验证，产物已清理）。

## 4. 未完成 / 未证实

- 真实 Host 下的断网→重连→补拉、撤回补回，需 RUN15-01 运行时环境。
- 未做跨端一致性回归（Electron/H5 本轮未改，口径按其实践对齐）。
- H5 与 UniApp 的补拉是否同样处理「实时跳号」未核；本轮只动 Web。

## 5. 文件清单

- 新增：`Web/src/utils/chatSync.ts`、`Web/tests/chat-sync.test.mjs`
- 修改：`Web/src/views/chat/ChatView.vue`
- 未触碰：`Core/**`、Web 在途的 feedback / mods / creative-assets / literature 页面
