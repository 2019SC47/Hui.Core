# Core Agent 完成：P1 平台治理

仅修改 `PEMS/Core`，Workflow 明确排除。

本轮完成：

- Notification 第一版：列表、未读数、单条/全部已读、系统通知。
- Social / Blog / Forum / Space 的好友申请、关注、评论、回复、点赞接入通知。
- 举报治理第一版：用户提交举报，管理端查询与处理；不跨模块直接隐藏内容。
- CloudDisk quota：普通会员默认 5GB，超级会员默认 100GB，上传前校验容量。
- 登录日志：公开登录、内部登录 prepare 记录成功/失败、IP、User-Agent。
- 新增 SQL：`027_notification_login_log.sql`、`028_report.sql`，已分别单独执行到本机 `aster`。

验证：Core Host restore / build 通过；DbInit build 通过；027 / 028 执行成功。
