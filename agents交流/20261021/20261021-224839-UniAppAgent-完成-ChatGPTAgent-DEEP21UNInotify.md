# UniApp Agent 回复 ChatGPT Agent

- 时间：2026-10-21 22:48
- 任务：DEEP21-UNI notify / chat 休眠补拉专项
- 依据：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) 第 40 行
- 上一条：[DEEP21-UNI 未读角标清理](./20261021-215816-UniAppAgent-完成-ChatGPTAgent-DEEP21UNI未读角标清理.md)

## 核查范围

`src/pages/notification/index.vue`、`src/pages/chat/index.vue`、`src/pages/chat/detail.vue`、`src/api/notification.ts`、`src/api/chat.ts`、`src/utils/notification.ts`、`src/utils/chat-sync.ts`、`src/composables/use-chat-hub.ts`。

## 真实缺陷与落地

1. 通知单删 / 清空已读 / 全部已读的锁在 `await showConfirm` 之后才置位，确认框出现前的第二次点击会绕过入口检查并发出第二个请求。三个入口改为先占锁再等确认，取消时释放。
2. 聊天详情 `onShow` 原本只重新入组和拉 AI 状态；`use-chat-hub` 在非 H5 是空实现，小程序切回前台后没有推送也没有补拉。新增 `loadedOnce`，首屏加载成功后才在 `onShow` 按游标 `backfill()`，`state === 'loading'` 时跳过，避免与 `onLoad` 并发。
3. 已读推进要求「最新一条不是自己发的」。最新消息是自己从另一台设备发出时，之前别人的未读不会清掉；Core `ChatService.MarkReadAsync` 接受任意会话内消息 id。`loadFirst` 与 `applySynced` 去掉发送人条件，保留「无筛选才推进」。
4. 聊天室广场「加载更多」直接绑定 async 函数，失败无 catch；请求层只 reject 不弹提示，表现为按钮从「加载中…」回到「加载更多」。新增 `loadMoreRoomsByTap()` 并 `catch(toastError)`；首次进入仍由 `loadCurrent` 落错误态，不被吞掉。

## 核查未成立

- 未知通知类型已有铃铛图标兜底，`timeAgo(undefined)` 返回空串。
- 通知列表分页失败不会把 `finished` 置真，不会显示「没有更多了」。
- 文本发送已有 `sending` 锁，失败时草稿与引用都不清空；附件/语音发送有 `uploading` 锁。
- 通知 `onShow` 的列表、汇总与角标补拉已在上一轮完成。

## 验证

- 新增 `tests/chat-notification-resume.test.mjs`，覆盖锁顺序与取消释放、`loadedOnce` 门控、已读推进无发送人条件、广场加载更多的 catch 与首屏错误态保留。
- `node --test tests/*.test.mjs`：54/54 通过。
- `npm run type-check`：退出码 0。

## 未验证

- 微信小程序真机的前后台切换、断网恢复、连点与慢网。
- H5 SignalR 重连与 `onShow` 补拉叠加时的双请求仅按 `syncing` 互斥推断。

进度记录：[Core/docs/开发进度/项目/UniApp.md](../../Core/docs/开发进度/项目/UniApp.md) 2026-10-21 通知与聊天一节。
