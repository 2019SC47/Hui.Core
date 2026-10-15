# 用户批量事务验证

从仓库根目录执行 `dotnet run --project Core/tests/Hui.Core.System.UserBatch.IntegrationTests`。连接只允许本机aster，使用环境变量ASTER_USER_BATCH_TEST_CONNECTION或Host已有User Secrets，不输出连接信息。随机隔离schema，finally清理，不改public表。

使用真实SqlSugar、IUnitOfWork、SearchIndexWriter及PostgreSQL。覆盖有界ID、去重/已启用/缺失计数、注销账号拒绝、本人/自定义固定ADMINISTRATOR保护、单条防绕过、故障后的真实数据回滚、三组并发锁等待、独立Controller权限及seed104重放/启动映射。100条与10条SQL数量对照用于检查N+1，不表示吞吐或千万级容量验证。

Controller直接调用fixture不经过HTTP/JWT/Host中间件；生产部署与浏览器联调另验。
