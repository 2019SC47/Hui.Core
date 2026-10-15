# Chat AI 隔离验证

仓库根执行`dotnet run --project Core/tests/Hui.Core.Chat.AI.IntegrationTests -- --local`。默认使用Host本地User Secrets，可通过ASTER_CHAT_AI_TEST_CONNECTION指定连接。只接受本机aster库。

随机临时schema与合成账号/消息，实际执行迁移122包括消息新增字段，退出自动清理。时间参数按Host UTC规则；schema DDL仅用于测试基线和清理。--local增加本地目录检测与真实8B生成，否则使用桩模型。

默认73项，--local增加2项。覆盖权限、版本、事务序列、旧租约回滚、重试、撤回、拉黑、停用、群聊、机器人互发、历史裁剪/隔离/超限、五次失败、会话清理和HTTP路由。真实ABP+Autofac验证自动注册/订阅、提交后事件、回滚不发布、推送和订阅器失败边界、AI唤醒及工作单元回调开启新事务。新增异步事务延迟/失败注入、实际PostgreSQL Dispose回滚、唤醒合并/取消恢复、旧Worker释放隔离、第五次过期租约终止与停机释放重试。

UnitOfWorkAsyncChecks使用IAdo接口代理控制完成时机及异常，检查锁定包接口和工作单元状态，不把异常注入视为真实数据库故障。HTTP使用临时本机端口及测试身份，不验证主Host完整权限中间件或真实JWT。2026-10-12默认73项通过；本轮没有运行--local或多节点竞争压测。
