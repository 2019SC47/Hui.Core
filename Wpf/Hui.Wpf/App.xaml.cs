using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System.Windows;

namespace Hui.Wpf;

public partial class App : System.Windows.Application
{
    private IHost? _host;
    private string _apiBaseUrl = "http://127.0.0.1:5000/";

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += (_, args) =>
        {
            System.Diagnostics.Trace.TraceError(args.Exception.ToString());
            System.Windows.MessageBox.Show("程序发生异常，请稍后重试。", "Hui", MessageBoxButton.OK, MessageBoxImage.Error);
            args.Handled = true;
        };
        TaskScheduler.UnobservedTaskException += (_, args) =>
        {
            System.Diagnostics.Trace.TraceError(args.Exception.ToString());
            args.SetObserved();
        };

        _host = Host.CreateDefaultBuilder()
            .ConfigureAppConfiguration((_, config) => config.AddJsonFile("appsettings.json", optional: false, reloadOnChange: true))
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
                services.AddSingleton<MainWindow>();
            })
            .Build();

        await _host.StartAsync();

        var login = _host.Services.GetRequiredService<LoginWindow>();
        if (login.ShowDialog() != true)
        {
            Shutdown();
            return;
        }

        var realtime = _host.Services.GetRequiredService<ChatRealtimeService>();
        realtime.Configure(_apiBaseUrl);
        _ = realtime.StartAsync().ContinueWith(task =>
        {
            if (task.IsFaulted)
            {
                System.Diagnostics.Trace.TraceWarning("Chat realtime connect failed: " + task.Exception?.GetBaseException().Message);
            }
        });

        _host.Services.GetRequiredService<MainWindow>().Show();
    }

    protected override async void OnExit(ExitEventArgs e)
    {
        if (_host != null)
        {
            await _host.StopAsync();
            _host.Dispose();
        }
        base.OnExit(e);
    }
}
