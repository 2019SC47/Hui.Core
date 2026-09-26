using System.Net.Http;

namespace Hui.Wpf;

public sealed class CoreApiClient(HttpClient http)
{
    public HttpClient Http { get; } = http;
}
