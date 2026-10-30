using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text;
using Hui.Wpf;
using Xunit;

namespace Hui.Wpf.Tests;

public class AuthMessageHandlerTests
{
    private static readonly Uri BaseAddress = new("http://127.0.0.1:9/");

    [Fact]
    public async Task ConcurrentUnauthorizedRefreshesOnlyOnce()
    {
        var session = SignedIn();
        var refreshCalls = 0;
        var oldTokenRequests = 0;
        var bothRequestsSent = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var authHandler = new StubHandler(_ =>
        {
            Interlocked.Increment(ref refreshCalls);
            return Task.FromResult(TokenEnvelope("access-2", "refresh-2"));
        });
        StubHandler Backend() => new(async request =>
        {
            if (request.Headers.Authorization?.Parameter == "access-1")
            {
                // 两个请求都带旧令牌发出后再一起回 401，复现并发刷新
                if (Interlocked.Increment(ref oldTokenRequests) == 2) bothRequestsSent.TrySetResult();
                await bothRequestsSent.Task.WaitAsync(TimeSpan.FromSeconds(5));
                return new HttpResponseMessage(HttpStatusCode.Unauthorized);
            }

            return new HttpResponseMessage(HttpStatusCode.OK) { Content = Json("{}") };
        });

        // 生产上每个 HttpClient 各有一个 handler。实例锁挡不住并行刷新，所以这里用两个实例。
        var auth = new AuthApiClient(new HttpClient(authHandler) { BaseAddress = BaseAddress }, session);
        using var first = new HttpClient(new AuthMessageHandler(session, auth) { InnerHandler = Backend() }) { BaseAddress = BaseAddress };
        using var second = new HttpClient(new AuthMessageHandler(session, auth) { InnerHandler = Backend() }) { BaseAddress = BaseAddress };
        var responses = await Task.WhenAll(first.GetAsync("api/v1/notifications"), second.GetAsync("api/v1/notifications"));

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        Assert.Equal(1, refreshCalls);
        Assert.Equal("access-2", session.AccessToken);
        Assert.Equal("refresh-2", session.RefreshToken);
    }

    [Fact]
    public async Task RejectedRefreshClearsCredentialsAndExplainsWhy()
    {
        var session = SignedIn();
        var backendCalls = 0;
        var authHandler = new StubHandler(_ =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized)));
        var backend = new StubHandler(_ =>
        {
            Interlocked.Increment(ref backendCalls);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized));
        });

        using var client = Pipeline(session, authHandler, backend);
        using var response = await client.GetAsync("api/v1/notifications");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(1, backendCalls);
        Assert.Equal(string.Empty, session.AccessToken);
        Assert.Equal(string.Empty, session.RefreshToken);
        Assert.Equal(Guid.Empty, session.UserId);
        Assert.Equal(AuthMessageHandler.SessionExpiredMessage, await ReadMessageAsync(response));
    }

    [Fact]
    public async Task ServerFaultKeepsCredentialsForTheNextAttempt()
    {
        var session = SignedIn();
        var authHandler = new StubHandler(_ =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.InternalServerError)));
        var backend = new StubHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized)));

        using var client = Pipeline(session, authHandler, backend);
        using var response = await client.GetAsync("api/v1/notifications");

        Assert.Equal("access-1", session.AccessToken);
        Assert.Equal("refresh-1", session.RefreshToken);
        Assert.Equal(AuthMessageHandler.RefreshUnavailableMessage, await ReadMessageAsync(response));
    }

    [Fact]
    public async Task RejectedAfterRefreshDropsTheUnusableSession()
    {
        var session = SignedIn();
        var authHandler = new StubHandler(_ =>
            Task.FromResult(TokenEnvelope("access-2", "refresh-2")));
        var backend = new StubHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized)));

        using var client = Pipeline(session, authHandler, backend);
        using var response = await client.GetAsync("api/v1/notifications");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(string.Empty, session.AccessToken);
        Assert.Equal(string.Empty, session.RefreshToken);
    }

    [Fact]
    public async Task RequestWithoutRefreshTokenIsNotRetried()
    {
        var session = new SessionService();
        session.Apply(new TokenDto { AccessToken = "access-only", RefreshToken = "   " });
        var refreshCalls = 0;
        var backendCalls = 0;
        var authHandler = new StubHandler(_ =>
        {
            Interlocked.Increment(ref refreshCalls);
            return Task.FromResult(TokenEnvelope("access-2", "refresh-2"));
        });
        var backend = new StubHandler(_ =>
        {
            Interlocked.Increment(ref backendCalls);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized));
        });

        using var client = Pipeline(session, authHandler, backend);
        using var response = await client.GetAsync("api/v1/notifications");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, refreshCalls);
        Assert.Equal(1, backendCalls);
        Assert.Equal("access-only", session.AccessToken);
    }

    private static SessionService SignedIn()
    {
        var session = new SessionService();
        session.Apply(new TokenDto
        {
            UserId = Guid.Parse("44444444-4444-4444-4444-444444444444"),
            AccessToken = "access-1",
            RefreshToken = "refresh-1",
        });
        return session;
    }

    private static HttpClient Pipeline(SessionService session, StubHandler authHandler, StubHandler backend)
    {
        var auth = new AuthApiClient(new HttpClient(authHandler) { BaseAddress = BaseAddress }, session);
        return new HttpClient(new AuthMessageHandler(session, auth) { InnerHandler = backend }) { BaseAddress = BaseAddress };
    }

    private static HttpResponseMessage TokenEnvelope(string accessToken, string refreshToken) =>
        new(HttpStatusCode.OK)
        {
            Content = Json(
                $"{{\"data\":{{\"userId\":\"44444444-4444-4444-4444-444444444444\",\"accessToken\":\"{accessToken}\",\"refreshToken\":\"{refreshToken}\"}}}}")
        };

    private static StringContent Json(string json) => new(json, Encoding.UTF8, "application/json");

    private static async Task<string?> ReadMessageAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<ApiEnvelope<object>>())?.Msg;

    private sealed class StubHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> handler) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            handler(request);
    }
}
