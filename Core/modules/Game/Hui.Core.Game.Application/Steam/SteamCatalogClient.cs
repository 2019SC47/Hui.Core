using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Game.Steam;

public sealed class SteamCatalogClient(IConfiguration configuration) : ITransientDependency
{
    private static readonly HttpClient HttpClient = new()
    {
        BaseAddress = new Uri("https://partner.steam-api.com/")
    };

    public async Task<SteamAppPage> GetAppsAsync(uint lastAppId, uint ifModifiedSince, CancellationToken cancellationToken)
    {
        var apiKey = configuration["Game:Steam:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new InvalidOperationException("未配置 Game:Steam:ApiKey，无法同步 Steam 游戏目录。");
        }

        var input = new
        {
            include_games = true,
            include_dlc = false,
            include_software = false,
            include_videos = false,
            include_hardware = false,
            last_appid = lastAppId,
            max_results = 5000,
            if_modified_since = ifModifiedSince
        };
        var inputJson = Uri.EscapeDataString(JsonSerializer.Serialize(input));
        var key = Uri.EscapeDataString(apiKey);
        var url = $"IStoreService/GetAppList/v1/?key={key}&input_json={inputJson}";

        using var response = await HttpClient.GetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();
        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var result = await JsonSerializer.DeserializeAsync<SteamAppListResponse>(stream, cancellationToken: cancellationToken);
        return result?.Response ?? new SteamAppPage();
    }
}

public sealed class SteamAppListResponse
{
    [JsonPropertyName("response")]
    public SteamAppPage Response { get; set; } = new();
}

public sealed class SteamAppPage
{
    [JsonPropertyName("apps")]
    public List<SteamAppItem> Apps { get; set; } = [];

    [JsonPropertyName("have_more_results")]
    public bool HaveMoreResults { get; set; }

    [JsonPropertyName("last_appid")]
    public uint LastAppId { get; set; }
}

public sealed class SteamAppItem
{
    [JsonPropertyName("appid")]
    public uint AppId { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("last_modified")]
    public uint LastModified { get; set; }

    [JsonPropertyName("price_change_number")]
    public long PriceChangeNumber { get; set; }
}
