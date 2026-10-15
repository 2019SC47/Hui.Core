using System.Net;
using System.Net.Sockets;
using Volo.Abp;

namespace Hui.Core.AI;

public static class AiProviderEndpointPolicy
{
    public static Uri ValidateSyntax(string? baseUrl, string providerType)
    {
        if (string.IsNullOrWhiteSpace(baseUrl) || !Uri.TryCreate(baseUrl.Trim().TrimEnd('/') + "/", UriKind.Absolute, out var uri)
            || uri.Scheme is not ("http" or "https") || !string.IsNullOrEmpty(uri.UserInfo))
            throw new UserFriendlyException("Provider 地址必须是无凭据的 HTTP/HTTPS 绝对地址。");

        if (providerType == "cloud" && uri.Scheme != Uri.UriSchemeHttps)
            throw new UserFriendlyException("Cloud Provider 必须使用 HTTPS。");
        return uri;
    }

    public static async Task ValidateRuntimeAsync(Uri uri, string providerType, CancellationToken cancellationToken)
    {
        if (providerType != "cloud") return;
        IPAddress[] addresses;
        try
        {
            addresses = IPAddress.TryParse(uri.Host, out var literal)
                ? [literal]
                : await Dns.GetHostAddressesAsync(uri.Host, cancellationToken);
        }
        catch (SocketException)
        {
            throw new UserFriendlyException("Cloud Provider 域名无法解析。");
        }

        if (addresses.Length == 0 || addresses.Any(IsPrivateOrLocal))
            throw new UserFriendlyException("Cloud Provider 地址不能解析到本机、私网或链路本地地址。");
    }

    private static bool IsPrivateOrLocal(IPAddress address)
    {
        if (IPAddress.IsLoopback(address)) return true;
        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = address.GetAddressBytes();
            return b[0] == 10
                || b[0] == 127
                || b[0] == 169 && b[1] == 254
                || b[0] == 172 && b[1] is >= 16 and <= 31
                || b[0] == 192 && b[1] == 168
                || b[0] == 0
                || b[0] >= 224;
        }
        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (address.IsIPv6LinkLocal || address.IsIPv6SiteLocal || address.IsIPv6Multicast) return true;
            var b = address.GetAddressBytes();
            return (b[0] & 0xfe) == 0xfc;
        }
        return true;
    }
}
