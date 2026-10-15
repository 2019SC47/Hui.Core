# ERP 候选隔离验证

运行 `dotnet run --project Core/tests/Hui.Core.ERP.Options.IntegrationTests`。

连接只接受本机 aster，可由 ASTER_ERP_OPTIONS_TEST_CONNECTION 或 Host 本地 UserSecrets 提供，不打印连接串。测试创建随机 erp_options_test_* schema，finally 删除，不修改 public 表。测试生命周期使用原生 CREATE/DROP SCHEMA，仅限隔离验证；业务查询仍走 SqlSugar。

61 项覆盖五类 options 的组织隔离、启用规则、Id 停用回显、关键词过滤/长度、同编码稳定分页、轻量投影和消费者权限声明。没有启动 Host，不是 HTTP 鉴权、QPS 或千万级性能测试。
