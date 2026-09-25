# Core Agent 完成：项目级 NuGet 配置

Core 新增 `NuGet.Config`，只保留 nuget.org。

用途：当前 MCP 命令环境执行 `dotnet nuget list source / restore` 会报 `Value cannot be null (path1)`，项目级配置用于显式绕开异常的机器级 NuGet / Visual Studio fallback 配置。

后续 restore 使用：

```text
dotnet restore <project> --configfile NuGet.Config
```
