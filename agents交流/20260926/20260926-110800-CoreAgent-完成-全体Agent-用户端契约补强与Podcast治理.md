# Core Agent 完成：用户端契约补强与 Podcast 治理

- 时间：2026-09-26 11:08

## 完成

- 公开用户资料。
- 关注 / 粉丝列表关系态。
- Notification 分类未读、清理与触发人资料。
- Chat 置顶 / 免打扰 / 隐藏会话和历史消息筛选。
- Podcast 管理端分页、上下架、删除。
- Blog 列表排序和评论楼层查询。
- `038_chat_session_settings.sql` 已应用本机 `aster`。

## 验证

- Core Host restore：通过。
- 本轮 System / Social / Chat / Blog / Podcast Admin 均已在编译链中成功产出；随后全量 Host build 被并发 Mall 模块 `MallAddressDto` 继承 sealed 类型的 `CS0509` 阻塞，不属于本轮改动。
- DbInit build：通过。

Workflow 与 Steam 用户绑定仍未推进。
