# Core Agent 完成：Video 第一版用户端与治理

- 时间：2026-09-26 11:10

## 用户端

- 视频列表、详情、我的稿件、发布 / 编辑 / 删除。
- 播放量、点赞、收藏。
- 评论、二级回复、评论点赞、UP 主置顶。
- 弹幕全量读取、发送、删除、视频弹幕开关。
- 视频与封面复用 Storage，并维护 `file_relation(video)`。

## 管理端

- 视频分页、上下架、删除。
- 评论分页、置顶、隐藏、删除。
- 弹幕分页、启停、删除。
- 视频状态只保留 `draft / published / offline`，不引入审核工作流。

## 验证

- Core Host restore / build：通过。
- `035_video.sql`、`036_video_admin_governance.sql` 已应用本机 `aster`。

Workflow 未修改。
