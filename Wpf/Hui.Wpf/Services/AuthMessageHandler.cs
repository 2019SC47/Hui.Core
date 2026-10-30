using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class AuthMessageHandler(SessionService session, AuthApiClient auth) : DelegatingHandler
{
    public const string SessionExpiredMessage = "登录状态已失效，请重新登录。";
    public const string RefreshUnavailableMessage = "登录状态刷新暂不可用，请检查网络后重试。";

    // 每个 HttpClient 各持一个 handler 实例，锁必须是进程级才能让全局刷新串行
    private static readonly SemaphoreSlim RefreshLock = new(1, 1);

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var tokenSent = session.AccessToken;
        AddToken(request);
        var response = await base.SendAsync(request, cancellationToken);
        if (response.StatusCode != HttpStatusCode.Unauthorized || string.IsNullOrWhiteSpace(session.RefreshToken)) return response;

        response.Dispose();
        await RefreshLock.WaitAsync(cancellationToken);
        try
        {
            // 并发 401 只让第一个请求换令牌；后到的请求直接重放，避免二次消耗轮换的 refresh token
            if (session.AccessToken == tokenSent)
            {
                switch (await auth.RefreshAsync(cancellationToken))
                {
                    case TokenRefreshOutcome.Refreshed:
                        break;
                    case TokenRefreshOutcome.Rejected:
                        session.Clear();
                        return Message(HttpStatusCode.Unauthorized, SessionExpiredMessage);
                    default:
                        return Message(HttpStatusCode.Unauthorized, RefreshUnavailableMessage);
                }
            }
        }
        finally
        {
            RefreshLock.Release();
        }

        if (string.IsNullOrWhiteSpace(session.AccessToken))
            return Message(HttpStatusCode.Unauthorized, SessionExpiredMessage);

        var retryToken = session.AccessToken;
        var retry = await CloneAsync(request, cancellationToken);
        AddToken(retry);
        var retried = await base.SendAsync(retry, cancellationToken);
        // 换新令牌后仍被拒绝，说明会话已不可用；留着只会让后续请求反复刷新
        if (retried.StatusCode == HttpStatusCode.Unauthorized && session.AccessToken == retryToken) session.Clear();
        return retried;
    }

    private void AddToken(HttpRequestMessage request)
    {
        if (!string.IsNullOrWhiteSpace(session.AccessToken))
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.AccessToken);
    }

    private static HttpResponseMessage Message(HttpStatusCode status, string message) =>
        new(status)
        {
            Content = JsonContent.Create(new { success = false, msg = message })
        };

    private static async Task<HttpRequestMessage> CloneAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var clone = new HttpRequestMessage(request.Method, request.RequestUri);
        foreach (var header in request.Headers) clone.Headers.TryAddWithoutValidation(header.Key, header.Value);
        if (request.Content != null)
        {
            var bytes = await request.Content.ReadAsByteArrayAsync(cancellationToken);
            clone.Content = new ByteArrayContent(bytes);
            foreach (var header in request.Content.Headers) clone.Content.Headers.TryAddWithoutValidation(header.Key, header.Value);
        }
        return clone;
    }
}
