# AI采购业务隔离验收

```powershell
dotnet run --project Core/tests/Hui.Core.AI.Business.IntegrationTests -- --local
```

连接优先读取环境变量`ASTER_AI_BUSINESS_TEST_CONNECTION`，否则读取主Host本机User Secrets，不输出连接字符串。仅允许回环地址的aster数据库；创建随机`ai_business_test_*` schema，CodeFirst和合成数据只写该schema，finally清理。原生SQL仅用于隔离schema生命周期；业务Query继续SqlSugar。

不带--local运行45项确定性检查，模型为假Provider；覆盖组织/员工/用户/部门/权限、实时撤销、最小列投影和明细上限、来源绑定、结构和截断、只读与脱敏日志，并在临时HTTP服务验证身份和输入边界。

--local增加2项真实Qwen3 8B检查（共47项），只向本机Ollama发送合成采购单，打印这个样本供复核。没有DeepSeek调用，不读取正式业务数据。HTTP fixture假身份仅在测试程序集，不包含主Host权限中间件；正式JWT/角色和部署后页面需另验。
