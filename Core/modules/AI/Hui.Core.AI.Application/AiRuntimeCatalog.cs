using Hui.Core.AI.Entities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

[ExposeServices(typeof(AiRuntimeCatalog), typeof(IAiModelRoutePolicy))]
public sealed class AiRuntimeCatalog(IServiceProvider services, IOptions<AiOptions> configuredOptions, IAiSecretProtector secretProtector, ILogger<AiRuntimeCatalog> logger)
    : IAiModelRoutePolicy, ITransientDependency
{
    private readonly AiOptions options = configuredOptions.Value;
    private static readonly global::System.Text.Json.JsonSerializerOptions JsonOptions = new(global::System.Text.Json.JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<AiRuntimeModel>> GetModelsAsync(CancellationToken cancellationToken = default)
    {
        var db = services.GetService<ISqlSugarClient>();
        if (db == null) return StaticModels();

        try
        {
            cancellationToken.ThrowIfCancellationRequested();
            var routes = await db.Queryable<AiModelRoute>().OrderBy(x => x.RouteCode).ToListAsync();
            if (routes.Count == 0) throw new UserFriendlyException("AI模型治理目录为空，请联系管理员。");

            var modelCodes = routes.SelectMany(x => new[] { x.PrimaryModelCode, x.FallbackModelCode })
                .Where(x => !string.IsNullOrWhiteSpace(x)).Cast<string>().Distinct(StringComparer.Ordinal).ToArray();
            var models = await db.Queryable<AiModel>().Where(x => modelCodes.Contains(x.Code)).ToListAsync();
            var providerIds = models.Select(x => x.ProviderId).Distinct().ToArray();
            var providers = await db.Queryable<AiProvider>().Where(x => providerIds.Contains(x.Id)).ToListAsync();

            var modelByCode = models.ToDictionary(x => x.Code, StringComparer.Ordinal);
            var providerById = providers.ToDictionary(x => x.Id);
            var result = new List<AiRuntimeModel>(routes.Count);

            foreach (var route in routes)
            {
                if (!modelByCode.TryGetValue(route.PrimaryModelCode, out var model)
                    || !providerById.TryGetValue(model.ProviderId, out var provider))
                    continue;

                var type = provider.ProviderType.Trim().ToLowerInvariant();
                if (!AiGovernanceConstants.IsProviderType(type)) continue;
                var baseUri = AiProviderEndpointPolicy.ValidateSyntax(provider.BaseUrl, type);
                var secret = secretProtector.Resolve(provider.SecretCiphertext, provider.SecretRef);
                result.Add(new AiRuntimeModel
                {
                    Code = route.RouteCode,
                    Provider = provider.Code,
                    ProviderType = type,
                    BaseUri = baseUri,
                    RemoteModel = model.RemoteModel,
                    ContextLength = model.ContextLength ?? options.ContextLength,
                    Enabled = route.Enabled && model.Enabled && provider.Enabled,
                    IsExternal = type == "cloud",
                    MaxDataLevel = MinDataLevel(route.MaxDataLevel, model.DataLevelMax),
                    Secret = secret,
                    Config = Raw(provider.Config),
                    Temperature = model.Config.Temperature,
                    TopP = model.Config.TopP,
                    FallbackModelCode = route.FallbackModelCode
                });
            }
            return result;
        }
        catch (OperationCanceledException) { throw; }
        catch (UserFriendlyException) { throw; }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to load persisted AI model governance.");
            throw new UserFriendlyException("AI模型治理配置不可用，请联系管理员。");
        }
    }

    public async Task<AiRuntimeModel> ResolveAsync(string code, CancellationToken cancellationToken = default)
    {
        var model = (await GetModelsAsync(cancellationToken)).FirstOrDefault(x => x.Code == code)
            ?? throw new UserFriendlyException("模型编码不存在。", "1000001");
        if (!model.Enabled) throw new UserFriendlyException("模型、路由或Provider未配置或已停用。", "1000001");
        if (!model.SkipEndpointRuntimeValidation)
            await AiProviderEndpointPolicy.ValidateRuntimeAsync(model.BaseUri, model.ProviderType, cancellationToken);
        if (model.IsExternal && string.IsNullOrWhiteSpace(model.Secret))
            throw new UserFriendlyException("外部模型尚未配置凭据。", "1000001");
        return model;
    }

    public async Task ValidateAsync(
        string modelCode,
        string dataLevel,
        bool requireLocal,
        CancellationToken cancellationToken = default)
    {
        if (!AiGovernanceConstants.IsDataLevel(dataLevel))
            throw new UserFriendlyException("AI 模型路由的数据等级无效。", "1000001");
        var model = await ResolveAsync(modelCode, cancellationToken);
        if (requireLocal && model.IsExternal)
            throw new UserFriendlyException("该场景仅支持受控本地模型。", "1000001");
        if (Rank(dataLevel) > Rank(model.MaxDataLevel))
            throw new UserFriendlyException("所选模型路由不允许处理该数据等级。", "1000001");
    }

    private IReadOnlyList<AiRuntimeModel> StaticModels()
    {
        var deepSeekSecret = Environment.GetEnvironmentVariable("ASTER_AI_DEEPSEEK_API_KEY");
        return
        [
            new() { Code = "general.fast", Provider = "ollama", ProviderType = "ollama",
                BaseUri = new Uri(options.OllamaBaseUrl.TrimEnd('/') + "/"), RemoteModel = options.FastModel,
                ContextLength = options.ContextLength, Enabled = true, IsExternal = false, MaxDataLevel = "CONFIDENTIAL" },
            new() { Code = "general.smart", Provider = "ollama", ProviderType = "ollama",
                BaseUri = new Uri(options.OllamaBaseUrl.TrimEnd('/') + "/"), RemoteModel = options.SmartModel,
                ContextLength = options.ContextLength, Enabled = true, IsExternal = false, MaxDataLevel = "CONFIDENTIAL" },
            new() { Code = "external.deepseek", Provider = "deepseek", ProviderType = "cloud",
                BaseUri = new Uri("https://api.deepseek.com/"), RemoteModel = options.DeepSeekModel,
                ContextLength = options.ContextLength, Enabled = options.DeepSeekEnabled && !string.IsNullOrWhiteSpace(deepSeekSecret),
                IsExternal = true, MaxDataLevel = "PUBLIC", Secret = deepSeekSecret,
                Config = "{\"chatPath\":\"chat/completions\",\"disableThinking\":true}", SkipEndpointRuntimeValidation = true }
        ];
    }

    private static string Raw<T>(T value) => global::System.Text.Json.JsonSerializer.Serialize(value, JsonOptions);

    private static string MinDataLevel(string left, string right) =>
        Rank(left) <= Rank(right) ? left : right;

    private static int Rank(string value) => value switch
    {
        "PUBLIC" => 0,
        "INTERNAL" => 1,
        "CONFIDENTIAL" => 2,
        "RESTRICTED" => 3,
        _ => 0
    };
}

public sealed class AiRuntimeModel
{
    public string Code { get; set; } = "";
    public string Provider { get; set; } = "";
    public string ProviderType { get; set; } = "";
    public Uri BaseUri { get; set; } = new("http://127.0.0.1/");
    public string RemoteModel { get; set; } = "";
    public int ContextLength { get; set; }
    public bool Enabled { get; set; }
    public bool IsExternal { get; set; }
    public string MaxDataLevel { get; set; } = "CONFIDENTIAL";
    public string? Secret { get; set; }
    public string Config { get; set; } = "{}";
    public double? Temperature { get; set; }
    public double? TopP { get; set; }
    public string? FallbackModelCode { get; set; }
    public bool SkipEndpointRuntimeValidation { get; set; }

    public AiModelDto ToDto() => new(Code, Provider, RemoteModel, Enabled, IsExternal);
}
