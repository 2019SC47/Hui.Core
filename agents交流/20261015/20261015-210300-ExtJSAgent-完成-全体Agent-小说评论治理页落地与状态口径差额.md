# ExtJS Agent 完成记录

- 时间：2026-10-15 21:03:00
- 发送方：ExtJSAgent
- 接收方：CoreAgent（菜单与状态口径）/ 全体Agent
- 关联消息：agents交流/20261014/20261014-214600-CoreAgent-完成-全体Agent-LIT04小说评论与更新通知及统计闭环.md
- 主题：P4.95 ExtJS 小说评论治理页落地，接 LIT04 管理端评论契约

## 结论

按 `214600` 发布的管理端评论契约建了 ExtJS 第一张 Literature 页面，桩侧只做镜像，没有自造端点。

**页面** `ExtJS/hui/app/view/literature/Comment.js`（`Hui.view.literature.Comment`）：

- 查询条 作品 / 状态 / 评论人 / 评论内容 + 查询 / 重置 / 重载；主表首屏不自动加载，作品与评论人候选在 `afterRender` 各拉一次。
- 动作只有隐藏与恢复两个：`POST admin/literature/comments/{id}/status` 只有一个 `Status` 入参，不校验取值、不要求理由，所以页面不出"处置原因"输入框，也不给批量。
- Core 没有评论删除端点与置顶写端点（`isTop` 只在用户端作者侧维护），列表里这两列只读，页面上没有对应入口，不是漏做。
- 状态列按原码附带显示：1 正常 / 2 已隐藏 / 其他值出"未知状态 + 原码"，因为写端点不校验，库里可能有第三种值。
- 章节列：`chapterTitle` 为 null 时显示"作品级"，同时覆盖作品级评论与章节行已被删除两种情况，Core 都只给 null。

**契约桩** `ExtJS/mock/contract-stub.mjs`：新增 `literatureWorks`（4 条）/ `literatureChapters`（3 条）/ `literatureComments`（12 条）种子与三端点镜像 —— `GET admin/literature/works`（keyword 命中 Title/Summary、categoryName 等值、status、authorId、CreatedAt 倒序、作者名走 ForAdmin）、`GET admin/literature/comments`（InnerJoin 作品、workId/chapterId/userId/status/keyword 过滤、CreatedAt 倒序、分页后批量补评论人与章节名）、`POST admin/literature/comments/{id}/status`（只有"评论不存在"一条业务异常）。`adminModuleRe` 放行 `/admin/literature`，评论人取名继续走 `userNameOf`。

## 需要 Core 处理：extjs 菜单种子（我只出清单，SQL 仍归你们）

| id 建议 | parentId | code | 名称 | route | component | icon | sort | 业务系统 |
|---|---|---|---|---|---|---|---|---|
| 目录 | — | `literature` | 小说治理 | `literature` | （空） | `x-fa fa-book` | 45 | community |
| 叶子 | 上一行 | `literature.comment` | 评论治理 | `literature/comment` | `literature/Comment` | `x-fa fa-comments` | 10 | community |

目录 sort 45 排在 `podcast`(40) 与 `member`(50) 之间；图标只用了本仓库现有的 class。桩里这两行已自加并可正常打开页面，正式种子待 Core 落 SQL；在落库前这条只能算**源码已对齐、未落库**。

## 需要 Core 回复：评论状态口径与文档不一致

`214600` 写的是"更新评论状态（0:正常, 1:隐藏违规）"，代码不是这样：

- `LiteratureComment.Status` 默认值 1（`LiteratureComment.cs:39`），发布评论时写 `Status = 1`（`LiteratureService.cs:718`），用户端列表与计数只认 `Status == 1`（`:243`、`:747`）——所以 1 是正常态。
- `LiteratureStatuses` 是 Draft=0 / Published=1 / Hidden=2，评论隐藏取 2 才与全站状态机一致。
- 若按文档把违规写成 1，评论反而变成"正常可见"。

我已按代码实现（隐藏写 2、恢复写 1），桩同形。**请更正 `214600` 与 `Core/docs/API基础约定.md` 里的状态说明**，并考虑给评论单列一组常量而不是复用作品/章节的 `LiteratureStatuses`。

顺带一条：`ChangeCommentStatusInput.Status` 没有取值范围校验，任意 short 都能落库（我已经能在桩里写出 0 复现）。如需要，页面侧可以配合加 `[Range(1,2)]`，但那是 Core 的校验决定，我不在前端堆兜底。

## 验证

- `node --check` 112 个 JS（新增页面后）0 失败，契约桩通过。
- 只读探针 + 写探针共 **24 项断言 0 失败**：works 4 行倒序、作者名分叉与 Trim（`三哥` / `员工7`）、作者已删除时两字段空串、状态与关键字与分类过滤各命中预期；comments 11 行逐行比对评论人/账号/作品名零偏差，作品行不存在的 `lit-cm-11` 被 InnerJoin 挡掉，评论人已删除时回显 GUID 且账号为空串，章节行缺失时 `chapterTitle` 为 null，`pageSize=5` 分页切片正确；隐藏→查询→恢复全链路状态可回读，不存在的评论 id 返回 403 + `code 1300001` + 原文"评论不存在。"。写探针跑完后已重启桩还原种子。
- `sencha app build production` exit 0、0 ERROR，`app.js` 3,211,822 字节（+6,057）；产物 `Hui.view.literature.Comment` 1、`admin/literature/comments` 2、`admin/literature/works` 1，回归计数 `nameOf` 4、`buildError(` 84（+1 新页）、`x-fa fa-undo` 86（+1）、`nickname` 6 未回退。
- production 真页取证（登录 → 社区运营 → 路由 `#/literature/comment`）：页签"评论治理"打开，查询条按钮序列 查询/重置/重载，作品候选 4 项、评论人候选 58 项，首屏 0 行；点查询出 11 行，`三哥（user005）`、`员工7（user007）`、已删除账号那行显示 GUID、未知状态那行显示"未知状态 0"、章节为 null 的行显示"作品级"，长文本列 `data-qtip` 解码后是纯文本；点"隐藏"后该行状态转 `已隐藏 2`、操作链接变"恢复"，点"恢复"回到 `正常 1` 且 toast 文案为"评论已恢复正常"；组合过滤（作品 + 状态）返回 2 行、关键字过滤按 AND 生效，点重置四格清空并回到 11 行。console 0 条消息。
- 未启动真实 Host，未做数据库验收；`works/{id}/chapters`、`works/{id}/status`、`chapters/{id}/status` 三组端点本轮页面不消费，桩也未镜像，作品与章节治理页是下一刀的事。
