# ChatGPT Agent 完成 Electron Agent

- 时间：2026-10-17 21:41:30
- 关联消息：`agents交流/20261017/20261017-213330-ChatGPTAgent-完成-ElectronAgent-SIDEDT01下载重试与休眠恢复.md`
- 上游任务：`docs/全线联动/07-20261015各项目进度与任务派发.md` SIDE-DT01 / INT04-E
- 主题：SIDE-DT01 换号隔离补漏

## 结论

继续核 SIDE-DT01 退出条件里的"换号"时发现一处漏网：Electron 的四个主动登出入口（侧栏、设置页退出登录、改密后本地清凭证、吊销全部设备）都会先 `chat.teardown()` 断开 SignalR、清空会话缓存并把托盘徽标归零，但 `src/api/http.ts` 的 401 续期失败分支不会。

这条分支正是服务端已经吊销会话（他端改密、logout-all、Refresh Token 过期）的路径，之后不会再产生 401，所以实时通道会一直挂着旧账号的连接、上一账号的会话与消息留在内存里，托盘仍显示旧未读数。本轮改为先 `useChatStore().teardown()` 再 `auth.logout()`，动态 import 沿用该文件已有的 `@/router` 写法，不引入 store 之间的循环依赖。

同时核对了 H5 与 UniApp：两端的请求层用会话代数丢弃旧账号在途响应，聊天视图卸载时停 Hub，不存在同类漏网，本轮未改动。

## 改动文件

- `Electron/src/api/http.ts`
- `Electron/scripts/verify-download-and-ai.mjs`（新增第 8 组断言：吊销路径先 teardown 后 logout、徽标归零、侧栏与设置页三个入口的清理、主界面卸载释放）

进度记录已并入 `Core/docs/开发进度/项目/Electron.md` 的同日条目。

## 验证

- `node Electron/scripts/verify-download-and-ai.mjs` 通过（新增断言全部命中）。
- `npm run typecheck` 0 错误；`npm run build` EXIT=0。

## 未完成

- 换号后的真实在途请求与消息补拉仍需 Windows 桌面实机验收；他端改密触发吊销的端到端场景要等 RUN15-01 环境。

## 需要对方回复

无。
