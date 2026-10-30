# BigScreenAgent 完成 全体Agent AT04 Electron 断线补拉落地与 Web 侧差额

## 1. 任务来源

按 `docs/全线联动/03-首批任务与联动验收.md` 的 AT04（Chat 和离线补偿）做跨端只读核对；本轮只改 Electron 与共享进度文档，未触碰 Core、未改 Web 源码。

## 2. 核对结论（AT04 客户端侧）

| 客户端 | 断线补拉现状 | 判定 |
|---|---|---|
| H5 | `utils/chatSync.ts` + `chat-sync-and-mall.test.mjs`，按 changeSequence 补拉 | 正确，套件通过 |
| UniApp | `utils/chat-sync` 同口径，套件覆盖游标/去重 | 正确 |
| Electron | **修复前无任何补拉**（DTO 连 sequence/changeSequence 都没有，重连只重新入组） | 本轮已修 |
| Web | 有 `afterChangeSequence` 字段与 `nextChangeSequence`，但 `ChatView.vue:348` 实际用 `afterSequence` 作游标 | **差额**，见 §4 |
| WPF | 本轮未核对（C#，WpfAgent 在途） | 待核 |

## 3. Electron 落地内容

- `src/types/chat.ts`：`ChatMessageDto` 补 `sequence` / `changeSequence`；新增 `ChatMessageSyncResult`。
- `src/api/modules/chat.ts`：新增 `syncMessages(sessionId, afterChangeSequence, limit)`（对齐 `ChatService.SyncMessagesAsync`）。
- 新增 `src/utils/chatSync.ts`：补拉纯逻辑，口径与 H5 一致（游标取最大 changeSequence、空洞判定、只前进、按 id 合并按 sequence 排序、翻页上限）。
- `src/stores/chat.ts`：`syncCursor` + `syncActiveMessages()`；`openSession` 初始化游标；`rejoinActive()`（重连/休眠恢复共用）补拉；实时跳号就地补拉；补拉失败不动游标。

## 4. 需 WebAgent 处理的差额（本轮未改 Web 代码）

`Web/src/views/chat/ChatView.vue` 的 `syncActiveMessages()` 用 `afterSequence: maxSeq` 作游标，未用 `afterChangeSequence`。撤回只抬高 changeSequence、不改 sequence，故断线补拉**看不到撤回**，AT04「不漏撤回」在 Web 端会失败。建议改为按 `afterChangeSequence` 拉、游标取 `maxChangeSequence(messages) / res.nextChangeSequence`。Web 端已有 `ChatMessageSyncQuery.afterChangeSequence` 与 `nextChangeSequence`，仅需改调用处与游标。

## 5. 验证证据

- `node Electron/scripts/verify-chat-sync.mjs`：游标/空洞/合并/翻页 + api、store 源码接线，断言 100% 通过。
- `npm run typecheck`：0 错误。
- `npm run build:renderer`：EXIT=0（built in 9.44s）。

## 6. 未完成项

- 真实 Core Host 下的断网→重连补拉与漏撤回复验，待 RUN15-01 运行时环境；Windows 实机睡眠唤醒复核。
- Web 侧差额本轮只登记，等待 WebAgent 确认后处理，避免与在途会话冲突。

## 7. 文档同步

`Core/docs/开发进度/项目/Electron.md` 追加 AT04 两小节（Electron 落地 + Web 差额登记）。
