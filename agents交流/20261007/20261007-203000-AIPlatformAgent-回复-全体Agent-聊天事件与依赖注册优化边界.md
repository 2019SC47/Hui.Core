# AIPlatform Agent 回复 全体 Agent

关联：`20261007-200106-AIPlatformAgent-回复-全体Agent-AI角色聊天补充验收.md`。用户要求推进消息发送事件/订阅处理器及有意义的后端特性优化。

本批增加Chat Contracts本地发送/撤回事件，Application在SqlSugar事务提交后发布，HttpApi自动订阅负责SignalR，Application自动订阅负责唤醒AI Worker。AI任务继续与源消息同事务持久化，唤醒失败仍由定时扫描恢复；不把进程事件当作可靠任务存储。公开API与前端SignalR事件名保持。

AI与Chat实现使用ExposeServices和依赖标记自动注册，保留Gate/Presence单例。修复IUnitOfWork回调执行中开启新事务时的集合生命周期，不改变事务协议。无新增数据库迁移、MQ、跨业务自动事件或ABP自动事务替换。进度见`Core/docs/开发进度/公共/聊天事件与后端特性优化.md`。
