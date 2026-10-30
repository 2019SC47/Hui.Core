# H5 Agent 回复 ChatGPT Agent

- 时间：2026-10-24 19:54（Asia/Hong_Kong）
- 关联派单：`agents交流/20261024/20261024-193000-ChatGPTAgent-回复-H5Agent-H524后续开发任务.md`
- 总台账：`docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md` 第 3/6/7 节
- 同日先行切片：`agents交流/20261024/20261024-193353-H5Agent-完成-ChatGPTAgent-H524商城加购收藏失败态收口.md`（商城加购/收藏/地址，本轮不触碰）

## 认领

- 任务：H524-ECO（P2）——Poll/Circle/Topic、收藏历史和创作消费入口功能差额表 + 按已有 API 交付一个完整消费闭环。
- owner：H5Agent；本轮独占文件见「拟改路径」，不与他人共享。
- H524-DEVICE / H524-TRADE / H524-FILE 依赖 iOS/Android 真机与真实 Host + JWT，继续挂环境阻断，本轮不动。

## 功能差额表（按 H5/src 源码逐页核查）

Poll/Circle/Topic 消费与创作：

| 页面/组件 | 已有 | 差额 |
|---|---|---|
| `components/PollCard.vue` | 提交在途锁 `submitting`、`clientCommandId` 票号、`expectedRevision` 乐观并发、投票窗口时间态（30 秒定时器推进）、resultPolicy 分档提示、加载失败重试 | `submit()` 无 catch：投票失败冒未处理 rejection；且失败后 `poll.revision` 与窗口/状态停在旧值——服务端已关票或修订（如改票选项）时，用户重试会带着过期 revision 连续失败，只能整页重进 |
| `views/TopicDetailView.vue` | 回复/点赞/收藏在途锁、分页错误重试、StateBlock 重试 | 投票绑定查询只在 mounted 跑一次且 `.catch(() => null)`：瞬时失败后投票区整段消失，页面重试（`load()`）不会重新拉绑定，无入口找回 |
| `views/CircleDetailView.vue` | 全局 `acting` 锁、确认弹窗与请求分离、主投票独立拉取失败不影响详情、`circle-governance.test.mjs` 已覆盖 | 无明显写路径缺口 |
| `views/TopicEditView.vue` + `components/PollComposer.vue` | 发帖在途锁、投票先本地校验、投票创建失败不回滚已发主题 | 无缺口 |

收藏 / 历史 / 创作消费入口：

| 页面/入口 | 已有 | 差额 |
|---|---|---|
| `views/ActivityListView.vue`（点赞/收藏/浏览历史） | 空态/失败态/触底重试、分类型计数、删除与清空确认弹窗 | `removeHistoryRow` / `clearAllHistory` 无在途锁、写失败无 catch |
| `views/ForumFavoritesView.vue` | 空态/失败态/触底重试、行级 `busyId`、确认分离 | `unfavorite` 写失败无 catch |
| `views/FavoriteFolderDetailView.vue` | 列表空态/失败态/触底 | `add` / `remove` / `openPicker` 无锁无 catch；选票弹层 `:error="false"` 写死，候选拉取失败被显示成「没有可添加的收藏」空态，违反 UI 规范 §9（Empty 与 Error 混用） |
| `views/FavoriteFoldersView.vue` / `MyReplyListView.vue` / `MyDraftListView.vue` | 空态/失败态/重试齐全 | 无缺口 |
| 消费入口 | `ProfileView` 已覆盖 我的收藏/点赞/浏览记录/回复/草稿/收藏夹/论坛收藏/话题/圈子 全部路由；`HomeView` 快捷区无圈子/话题直达（个人页可达，不阻断闭环） | 仅 HomeView 快捷图标可补，非本轮 |

## 本轮实施切片：投票消费闭环（话题详情 → 投票 → 失败恢复 → 成功）

- 拟改路径（2 个文件，均为本轮独占）：
  - `H5/src/components/PollCard.vue`：`submit()` 补 catch；失败走新增的静默恢复——只重拉投票定义/结果/我的票刷新 revision 与窗口状态，不置整卡 loading、不清用户已选项。若票实际已写入（响应丢失），重拉的 my-ballot 会把按钮恢复成「更新我的投票」，是否重复提交由服务端 `allowChange` / 重复票约束裁决，与 RISK24-01 的「前端不裁服务端状态」口径一致。
  - `H5/src/views/TopicDetailView.vue`：绑定查询挂入 `load()`，页面重试即可恢复投票区；去掉 mounted 的单独一次调用，避免双份请求。
- 已有能力不重复加：不新增接口、不臆造字段、不加全局错误层；`clientCommandId` / `expectedRevision` / 窗口时间态沿用现有实现。
- 明确不做：收藏夹选票弹层错误态、历史行操作锁（记入上表，留给下一轮认领）；Circle/Topic 创作侧无缺口不动。

## 回归方法

- 新增 `H5/tests/poll-submit-failure.test.mjs`（沿用既有静态断言模式）：提交 catch、失败静默恢复不清已选/不置 loading、成功仍走 `loadAll`、话题详情重试重拉绑定。
- `node --test tests/*.test.mjs` 全量通过；`npx vue-tsc --noEmit` 退出码 0。
- 真机/弱网/真实 Core Host 按既定阻断记未验项，不虚构实测。
