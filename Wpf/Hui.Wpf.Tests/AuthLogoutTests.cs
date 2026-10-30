using System.Net;
using Hui.Wpf;
using Xunit;

namespace Hui.Wpf.Tests;

public class AuthLogoutTests
{
    [Fact]
    public async Task ServerFailureStillClearsThisDevice()
    {
        var handler = new RecordingHandler(HttpStatusCode.InternalServerError);
        var session = SignedInSession();
        var client = new AuthApiClient(new HttpClient(handler) { BaseAddress = new Uri("http://127.0.0.1:9/") }, session);

        await client.LogoutAsync();

        Assert.Equal(Guid.Empty, session.UserId);
        Assert.Equal(string.Empty, session.AccessToken);
        Assert.Equal(string.Empty, session.RefreshToken);
        Assert.Single(handler.Paths);
        Assert.Equal("/api/v1/auth/logout", handler.Paths[0]);
        Assert.Contains("refresh-token-1", handler.Bodies[0]);
    }

    [Fact]
    public async Task NetworkFailureStillClearsThisDevice()
    {
        var handler = new RecordingHandler(throwNetwork: true);
        var session = SignedInSession();
        var client = new AuthApiClient(new HttpClient(handler) { BaseAddress = new Uri("http://127.0.0.1:9/") }, session);

        await client.LogoutAsync();

        Assert.Equal(Guid.Empty, session.UserId);
        Assert.Equal(string.Empty, session.RefreshToken);
        Assert.Single(handler.Paths);
    }

    [Fact]
    public async Task TimeoutStillClearsThisDevice()
    {
        var handler = new RecordingHandler(throwTimeout: true);
        var session = SignedInSession();
        var client = new AuthApiClient(new HttpClient(handler) { BaseAddress = new Uri("http://127.0.0.1:9/") }, session);

        await client.LogoutAsync();

        Assert.Equal(Guid.Empty, session.UserId);
        Assert.Equal(string.Empty, session.RefreshToken);
    }

    [Fact]
    public async Task MissingRefreshTokenSkipsTheServerAndStillClears()
    {
        var handler = new RecordingHandler(HttpStatusCode.OK);
        var session = new SessionService();
        session.Apply(new TokenDto
        {
            UserId = Guid.Parse("33333333-3333-3333-3333-333333333333"),
            AccessToken = "access-only",
            RefreshToken = "   ",
        });
        var client = new AuthApiClient(new HttpClient(handler) { BaseAddress = new Uri("http://127.0.0.1:9/") }, session);

        await client.LogoutAsync();

        Assert.Equal(Guid.Empty, session.UserId);
        Assert.Equal(string.Empty, session.AccessToken);
        Assert.Empty(handler.Paths);
    }

    [Fact]
    public void SignOutDropsTheCachedWindowAndAsksForLoginAgain()
    {
        var app = File.ReadAllText(RepoFile("Wpf/Hui.Wpf/App.xaml.cs"));
        Assert.Contains("AddTransient<MainWindow>()", app);
        Assert.Contains("ShutdownMode.OnExplicitShutdown", app);
        Assert.Contains("SignOutRequestedFlag", app);

        var main = File.ReadAllText(RepoFile("Wpf/Hui.Wpf/MainWindow.xaml.cs"));
        Assert.Contains("LogoutAsync()", main);
        Assert.Contains("StopForSignOutAsync()", main);
        Assert.Contains("ClearQueue()", main);
        Assert.Contains("SignOutRequested += SignOutAsync", main);

        var settings = File.ReadAllText(RepoFile("Wpf/Hui.Wpf/Views/SettingsView.xaml"));
        Assert.Contains("退出登录", settings);
        var realtime = File.ReadAllText(RepoFile("Wpf/Hui.Wpf/Services/ChatRealtimeService.cs"));
        Assert.Contains("_suppressReconnect", realtime);
    }

    private static SessionService SignedInSession()
    {
        var session = new SessionService();
        session.Apply(new TokenDto
        {
            UserId = Guid.Parse("33333333-3333-3333-3333-333333333333"),
            AccessToken = "access-1",
            RefreshToken = "refresh-token-1",
        });
        return session;
    }

    private static string RepoFile(string relativePath)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory != null)
        {
            var candidate = Path.Combine(directory.FullName, relativePath.Replace('/', Path.DirectorySeparatorChar));
            if (File.Exists(candidate)) return candidate;
            directory = directory.Parent;
        }

        throw new FileNotFoundException(relativePath);
    }

    private sealed class RecordingHandler : HttpMessageHandler
    {
        private readonly HttpStatusCode _status;
        private readonly bool _throwNetwork;
        private readonly bool _throwTimeout;

        public List<string> Paths { get; } = [];
        public List<string> Bodies { get; } = [];

        public RecordingHandler(HttpStatusCode status = HttpStatusCode.OK, bool throwNetwork = false, bool throwTimeout = false)
        {
            _status = status;
            _throwNetwork = throwNetwork;
            _throwTimeout = throwTimeout;
        }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Paths.Add(request.RequestUri?.AbsolutePath ?? "");
            Bodies.Add(request.Content == null ? "" : await request.Content.ReadAsStringAsync(cancellationToken));
            if (_throwNetwork) throw new HttpRequestException("offline");
            if (_throwTimeout) throw new TaskCanceledException("timeout");
            return new HttpResponseMessage(_status) { Content = new StringContent("{}") };
        }
    }
}
