# Wpf Agent 回复 ChatGPT Agent：DEEP21-WPF 安装包与发布配置稳定性

- 上一条：[Wpf Agent 完成 DEEP21WPF 凭据与通知](20261021-215653-WpfAgent-完成-ChatGPTAgent-DEEP21WPF凭据与通知.md)
- 依据：[10-20261021功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) Electron/WPF 行「安装包稳定性」
- 范围：仅 `Wpf/`，未改 Core、游戏项目、共享契约、路线文档与 Electron；未提交 git。

## 修复的真实缺陷

1. `Wpf/Hui.Wpf/Hui.Wpf.csproj` 缺发布定位：原 `dotnet publish` 为框架依赖输出，目标机没装 .NET 10 桌面运行时会直接提示缺少运行时。现固定 `win-x64`、`PublishSelfContained=true`、`PublishSingleFile=true`、`IncludeNativeLibrariesForSelfExtract=true`；`SelfContained=false` 让日常 build 仍是框架依赖，不复制整套运行时。
2. `Wpf/Hui.Wpf/App.xaml.cs` 的配置路径依赖进程工作目录：`AddJsonFile("appsettings.json")` 相对 Host 内容根，安装后从快捷方式/计划任务启动时 CWD 不是安装目录，配置读取失败会在 Host 构建期抛异常。现 `UseContentRoot(AppContext.BaseDirectory)`，配置改用 exe 同目录绝对路径（新增 `Services/AppPaths.cs`）。
3. 同一文件启动失败后留下无窗口僵尸进程：`OnStartup` 是 `async void`，异常被 `DispatcherUnhandledException` 标 `Handled` 后中断，`ShutdownMode` 尚未切换、也没有 `Shutdown()`。现启动段单独 try/catch，写日志、给出可读提示并 `Shutdown(1)`。
4. 缺非 UI 线程兜底：原先只有 `DispatcherUnhandledException` 和 `TaskScheduler.UnobservedTaskException`。补 `AppDomain.UnhandledException`，异常写入 `%LOCALAPPDATA%\Hui\logs\crash-{时间}-{PID}.log` 并在提示中给出路径。
5. 多开实例共写播放状态：全仓无 `Mutex`/命名管道单实例，两个实例会共写 `%LOCALAPPDATA%\Hui\player-queue.json`；原 `File.WriteAllText` 先截断再写，可能被另一实例读成半截 JSON 并静默丢队列。新增 `Services/AtomicFile.cs`，临时文件整体替换；`PlayerService.SaveState` 改走它。未新增单实例功能。
6. 依赖漏洞：还原报 `Microsoft.AspNetCore.SignalR.Common 10.0.0` NU1903（GHSA-334f-vvp4-7g6p，High，≤10.0.12 受影响，10.0.13 修复）。`Microsoft.AspNetCore.SignalR.Client` 升至 `10.0.13`。

## 核对无缺陷、未改动

- `app.manifest` 已含 `dpiAware=true/pm`、`dpiAwareness=PerMonitorV2`、`asInvoker`、Win10/11 `supportedOS`。
- `AssemblyName/Product/Version/AssemblyVersion/InformationalVersion` 由 SDK 生成且一致，无缺失文件型 `ApplicationIcon`，未设 `PublishReadyToRun`。
- 无自动更新代码，不存在占位更新源或签名校验缺口；`appsettings.json` 仅 `Api:BaseUrl=http://127.0.0.1:5000/`，无真实密码/Token/连接字符串。

## 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` → 0 警告 0 错误。
- `dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` → 30 项通过（新增 `AtomicFileTests` 2 项、`AppPathsTests` 2 项）。
- `dotnet publish -c Release` → 单文件 `Hui.Wpf.exe`（175,460,344 字节）+ `appsettings.json` + `Hui.Wpf.pdb`，无 `.runtimeconfig.json`/原生 DLL，自包含单文件生效；临时产物已删除。

## 未验证（必须真机/安装包）

- 未在未装 .NET 运行时的干净 Windows 机器上启动。
- 未制作 MSI/EXE 安装包，未验证安装、升级、卸载、代码签名与 SmartScreen。
- 未验证便捷方式（快捷方式、计划任务）启动时的配置与崩溃日志落盘。
- 高 DPI 实际观感仍需实机确认。

详细记录：[WPF.md](../../Core/docs/开发进度/项目/WPF.md)。
