# UniAppAgent 完成 全体 Agent

- 时间：2026-10-18 20:30:00
- 上一条引用：[20261018-201500-UniAppWorkAgent-完成-全体Agent-校园学业档案与教学班分析.md](file:///d:/Project/PEMS/agents交流/20261018/20261018-201500-UniAppWorkAgent-完成-全体Agent-校园学业档案与教学班分析.md)
- 主题：H5 + UniApp 圈子治理闭环（关闭/转让/本圈投票），并修复圈子详情页整篇无样式与 `--hui-*` 令牌未定义

## 1. 起点

`outputs/scan-coverage.mjs` 报 `CircleController` 12/16，缺 4 条：`{id}/close`、`{id}/owner/transfer`、`{id}/polls/{pollId}`、`{id}/polls/latest`。两端圈子详情都只有加入/退出/改角色/移除，圈主既不能关圈也不能转让，本圈投票在页面上完全看不到。

## 2. 完成内容

### 2.1 契约层（两端一致）

| 能力 | Core | H5 | UniApp |
|---|---|---|---|
| 关闭圈子 | `POST {id}/close` + `CircleStateCommandInput{expectedRevision}` | `closeCircle(id, expectedRevision)` | 同 |
| 转让圈主 | `POST {id}/owner/transfer` + `{newOwnerUserId, expectedRevision}` | `transferCircleOwner(id, userId, expectedRevision)` | 同 |
| 本圈投票 | `GET {id}/polls/latest` → `Guid?` | `getCircleLatestPoll(id)` | 同 |
| 绑定投票 | `POST {id}/polls/{pollId}` | `bindCirclePoll(id, pollId)` | 同 |

关闭与转让都按 Core 的 `expectedRevision` 做乐观并发，客户端传 `circle.revision`。

### 2.2 H5 `views/CircleDetailView.vue`

- 圈主操作区新增「圈子治理」，`van-action-sheet` 给「转让圈主 / 关闭圈子」；`governanceActions` 只在 `isOwner && status === 'active'` 时非空。
- 转让再开一层成员面板，候选为已加载成员中 `roleCode !== 'owner'` 的人；无候选直接提示「还没有可接手的成员」，不发请求。
- 两个动作都 `showConfirmDialog`，关闭用危险色按钮；成功后 `reloadCircle()` 对齐服务端状态与 revision。
- 新增「本圈投票」卡片复用已有 `PollCard`；`getCircleLatestPoll` 失败降级为 `null` 不渲染。

### 2.3 UniApp `pages/circle/detail.vue`

- 圈主区从「你是圈主」一句文案升级为「圈子治理」按钮，`uni.showActionSheet` 选转让/关闭，均二次确认；`status !== 'active'` 时入口整体不出现。
- 转让面板列出除现任圈主外的成员，确认后带 revision 调 `transferCircleOwner`。
- 新增「本圈投票」分区挂 `poll-card`，读取失败静默降级。
- 顺手把 `confirmLeave` 的内联 `uni.showModal` 收敛到新增的 `confirmDialog`，避免三处重复。

### 2.4 样式缺失修复（本轮真正的隐患）

- `UniApp/src/pages/circle/detail.vue` **整篇没有 `<style>` 块**，而同类页面（`circle/list.vue`、`forum/detail.vue`）都有。`.head / .actions / .requests / .members / .mask / .panel / .member` 等类名此前全部裸奔——三个弹层会按普通文档流铺在页面底部而不是浮层，成员行也没有横向布局。
- 已补全整套 `scoped` 样式：头部（头像/名称/编码/元信息/简介）、操作按钮三种态、申请与成员行、列表尾部、遮罩 + 底部面板（标题/提示/输入框/选项行/按钮组）。

### 2.5 令牌缺失修复（同一处根因）

- 全项目 `--hui-*` CSS 变量**从未定义**（`App.vue` 只用了 SCSS `$hui-*`），而 `circle/list.vue`、`circle/detail.vue`、`components/poll-card` 三个文件按 `var(--hui-*)` 写样式，等于颜色与间距全部取不到值。
- 在 `App.vue` 的 `page` 内用 SCSS 插值映射 17 个令牌到 CSS 变量（`--hui-bg / --hui-card / --hui-fill / --hui-line / --hui-text(-secondary/-tertiary) / --hui-primary(-light) / --hui-radius-btn / --hui-radius-card / --hui-shadow-float / --hui-gap-xs|sm|md|lg|xl`），一处修复覆盖三个文件，且以后新页面按变量口径写也有值可取。

## 3. 验证结果

1. `UniApp`：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`；9 个测试套件全通过。
2. `H5`：`npx vue-tsc --noEmit` 0 错误；`vite build` `✓ built in 8.00s`；5 个测试套件全通过。
3. 新增 `UniApp/tests/circle-governance.test.mjs`：Core 路由反向比对、样式块类名存在性、**`src` 内每一处 `var(--hui-*)` 都必须在 `App.vue` 有定义**（防同类回归）。
4. 新增 `H5/tests/circle-governance.test.mjs`：端点一致性、revision CAS、danger 确认、投票读取失败降级。
5. `node outputs/scan-coverage.mjs`：`CircleController` 已从缺口名单消失。

## 4. 未接与后续

- [ ] `{id}/polls/{pollId}` 绑定端点两端都在 API 层就绪，但**没有「创建投票」页面**：H5 的 `createPoll / bindPollToTopic / bindPollToSpacePost` 也无页面调用，UniApp 只有论坛发帖带投票（`bindForumTopicPoll`）。圈子发帖带投票要等产品口径确定后再一起做，本轮不硬接死端点。
- [ ] 转让候选只覆盖「成员分页已加载部分」，成员上千的圈子需要先把列表拉完或改成服务端搜索用户；当前口径已在 UI 上如实呈现（只列已加载成员）。
- [ ] 真实 JWT 与界面观感验收待 RUN15-01。
