using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;

namespace Hui.Wpf;

public sealed class AuthMessageHandler(SessionService session, AuthApiClient auth) : DelegatingHandler
{
    private readonly SemaphoreSlim _refreshLock = new(1, 1);

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        AddToken(request);
        var response = await base.SendAsync(request, cancellationToken);
        if (response.StatusCode != HttpStatusCode.Unauthorized || string.IsNullOrWhiteSpace(session.RefreshToken)) return response;

        response.Dispose();
        await _refreshLock.WaitAsync(cancellationToken);
        try
        {
            if (!await auth.RefreshAsync(cancellationToken))
            {
                session.Clear();
                return new HttpResponseMessage(HttpStatusCode.Unauthorized);
            }
        }
        finally
        {
            _refreshLock.Release();
        }

        var retry = await CloneAsync(request, cancellationToken);
        AddToken(retry);
        return await base.SendAsync(retry, cancellationToken);
    }

    private void AddToken(HttpRequestMessage request)
    {
        if (!string.IsNullOrWhiteSpace(session.AccessToken))
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.AccessToken);
    }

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
