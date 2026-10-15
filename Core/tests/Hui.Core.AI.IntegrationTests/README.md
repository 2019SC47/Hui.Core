# AI Provider 与 HTTP 管线测试

执行 `dotnet run --project Core/tests/Hui.Core.AI.IntegrationTests`。

56项检查覆盖逻辑模型映射、仅公开数据外发与逐次同意、密钥缺失、JSON、Ollama NDJSON、DeepSeek SSE 两种用量结束帧、无终端帧、错误转义、禁止自动云降级、繁忙、取消、超时及 Semaphore 回收；另验证可信业务系统指令、来源数据分离和本地路由限制。

测试还启动一个只监听本机随机端口的 ABP 测试 Host，验证模块 DI、匿名401、模型目录统一包络、对话和 SSE。该 Host 使用专用假身份，仅存在于测试程序集；不加载主 Host、不连接数据库、不发送真实外部模型调用。

本机真实模型验收另用 `Core/scripts/ai/Test-LocalModels.ps1`，其结果不能由本测试替代。

模型下载后加 `-- --local`，另做2项真实 Qwen3 8B 的 Core Adapter 生成与 JSON 验证，共58项。此模式仍不向 DeepSeek 发出请求。

`-- --smart` 对14B做同样两项；同时使用 `-- --local --smart` 则共60项。模型基准评测应在这些小样本校验结束后或之前单独运行，避免并发生成干扰测量。
