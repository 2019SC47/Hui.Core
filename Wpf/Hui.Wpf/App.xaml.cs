using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Win32;
using System.IO;
using System.Windows;

namespace Hui.Wpf;

public partial class App : System.Windows.Application
{
    private IHost? _host;
    private ChatRealtimeService? _realtime;
    private string _apiBaseUrl = "http://127.0.0.1:5000/";

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += (_, args) =>
        {
            var logPath = WriteCrashLog("dispatcher", args.Exception);
            System.Windows.MessageBox.Show(
                $"程序发生异常：{args.Exception.Message}\n\n日志：{logPath}",
                "Hui",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            args.Handled = true;
        };
        // UI 线程之外的崩溃不会经过 Dispatcher 兜底，进程会被直接终止，必须留下日志和提示
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            if (args.ExceptionObject is not Exception error) return;
            var logPath = WriteCrashLog("appdomain", error);
            System.Windows.MessageBox.Show(
                $"程序发生无法恢复的异常，即将退出：{error.Message}\n\n日志：{logPath}",
                "Hui",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        };
        TaskScheduler.UnobservedTaskException += (_, args) =>
        {
            System.Diagnostics.Trace.TraceError(args.Exception.ToString());
            args.SetObserved();
        };

        try
        {
            _host = Host.CreateDefaultBuilder()
                // 安装后的工作目录不保证是 exe 目录，内容根与配置路径都固定到 exe 同目录
                .UseContentRoot(AppContext.BaseDirectory)
                .ConfigureAppConfiguration((_, config) => config.AddJsonFile(AppPaths.SettingsFile, optional: false, reloadOnChange: true))
                .ConfigureServices((context, services) =>
                {
                    var baseUrl = context.Configuration["Api:BaseUrl"] ?? "http://127.0.0.1:5000/";
                    _apiBaseUrl = baseUrl;
                    services.AddSingleton<SessionService>();
                    services.AddSingleton<ThemeService>();
                    services.AddSingleton<PlayerService>();
                    services.AddTransient<AuthMessageHandler>();
                    services.AddHttpClient<AuthApiClient>(client => client.BaseAddress = new Uri(baseUrl));
                    services.AddHttpClient<BlogApiClient>(client => client.BaseAddress = new Uri(baseUrl));
                    services.AddHttpClient<ForumApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<SpaceApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<UserApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<VideoApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<PodcastApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<MeApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<ChatApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<SocialApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<NotificationApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<DiskApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<MallApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddHttpClient<CoreApiClient>(client => client.BaseAddress = new Uri(baseUrl))
                        .AddHttpMessageHandler<AuthMessageHandler>();
                    services.AddTransient<LoginWindow>();
                    services.AddSingleton<ChatRealtimeService>();
                    services.AddTransient<MainWindow>();
                })
                .Build();

            await _host.StartAsync();
        }
        catch (Exception error)
        {
            // 启动期异常会让进程停在无窗口状态，必须明确提示并退出
            var logPath = WriteCrashLog("startup", error);
            System.Windows.MessageBox.Show(
                $"客户端启动失败：{error.Message}\n\n日志：{logPath}",
                "Hui",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            Shutdown(1);
            return;
        }

        // 退出登录会关掉主窗口再开登录窗。默认“最后窗口关闭即退出”会把这次换号直接结束掉。
        ShutdownMode = ShutdownMode.OnExplicitShutdown;
        // 休眠唤醒是桌面端最常见的长断线，必须在系统事件上接住，不能只靠 SignalR 的四次自动重连
        SystemEvents.PowerModeChanged += OnPowerModeChanged;
        try
        {
            while (true)
            {
                var login = _host.Services.GetRequiredService<LoginWindow>();
                if (login.ShowDialog() != true) break;

                StartRealtime();
                var main = _host.Services.GetRequiredService<MainWindow>();
                main.ShowDialog();
                await StopRealtimeAsync();
                if (!main.SignOutRequestedFlag) break;
            }
        }
        finally
        {
            SystemEvents.PowerModeChanged -= OnPowerModeChanged;
            Shutdown();
        }
    }

    private static string WriteCrashLog(string source, Exception error)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.LogsDirectory);
            var path = Path.Combine(
                AppPaths.LogsDirectory,
                $"crash-{DateTime.Now:yyyyMMdd-HHmmss-fff}-{Environment.ProcessId}.log");
            File.WriteAllText(path, $"{DateTimeOffset.Now:O} [{source}]{Environment.NewLine}{error}");
            return path;
        }
        catch (Exception logError) when (logError is IOException or UnauthorizedAccessException)
        {
            return "（本地日志目录不可写）";
        }
    }

    private void StartRealtime()
    {
        var realtime = _host!.Services.GetRequiredService<ChatRealtimeService>();
        _realtime = realtime;
        realtime.Configure(_apiBaseUrl);
        _ = realtime.StartAsync().ContinueWith(task =>
        {
            if (task.IsFaulted)
            {
                System.Diagnostics.Trace.TraceWarning("Chat realtime connect failed: " + task.Exception?.GetBaseException().Message);
            }
        });
    }

    private async Task StopRealtimeAsync()
    {
        if (_realtime == null) return;
        await _realtime.StopForSignOutAsync();
    }

    private void OnPowerModeChanged(object sender, PowerModeChangedEventArgs e)
    {
        if (e.Mode != PowerModes.Resume || _realtime == null) return;
        _ = _realtime.ResumeFromSleepAsync();
    }

    protected override async void OnExit(ExitEventArgs e)
    {
        SystemEvents.PowerModeChanged -= OnPowerModeChanged;
        if (_host != null)
        {
            await _host.StopAsync();
            _host.Dispose();
        }
        base.OnExit(e);
    }
}
