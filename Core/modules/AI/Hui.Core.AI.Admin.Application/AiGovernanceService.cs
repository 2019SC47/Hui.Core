using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;
using Hui.Core.AI.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI.Admin;

public sealed class AiGovernanceService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IAiSecretProtector secretProtector,
    IHttpClientFactory clientFactory) : ITransientDependency
{
    private static readonly Regex CodePattern = new("^[a-z0-9][a-z0-9._-]{0,63}$", RegexOptions.Compiled);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<List<AiProviderDto>> GetProvidersAsync() =>
        (await db.Queryable<AiProvider>().OrderBy(x => x.Code).ToListAsync()).Select(ToProvider).ToList();

    public Task<AiProviderDto> CreateProviderAsync(SaveAiProviderInput input) =>
        SaveProviderAsync(IdGenerator.New(), input, false);

    public Task<AiProviderDto> UpdateProviderAsync(Guid id, SaveAiProviderInput input) =>
        SaveProviderAsync(id, input, true);

    private async Task<AiProviderDto> SaveProviderAsync(Guid id, SaveAiProviderInput input, bool requireExisting)
    {
        var code = NormalizeCode(input.Code);
        var type = input.ProviderType.Trim().ToLowerInvariant();
        if (!AiGovernanceConstants.IsProviderType(type)) throw new UserFriendlyException("不支持的 Provider 类型。");

        var baseUri = AiProviderEndpointPolicy.ValidateSyntax(input.BaseUrl, type);
        var secretRef = string.IsNullOrWhiteSpace(input.SecretRef) ? null : input.SecretRef.Trim();
        if (secretRef != null && !secretRef.StartsWith("env:", StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException("Secret 引用仅支持 env:环境变量；在线密钥请使用密钥输入框。");
        if (!string.IsNullOrWhiteSpace(input.SecretValue) && secretRef != null)
            throw new UserFriendlyException("在线密钥与环境变量引用不能同时设置。");

        var existing = requireExisting
            ? await db.Queryable<AiProvider>().Where(x => x.Id == id).FirstAsync()
                ?? throw new UserFriendlyException("Provider 不存在。")
            : null;
        var secretCiphertext = existing?.SecretCiphertext;
        var effectiveSecretRef = existing?.SecretRef;

        if (input.ClearSecret)
        {
            secretCiphertext = null;
            effectiveSecretRef = null;
        }
        else if (!string.IsNullOrWhiteSpace(input.SecretValue))
        {
            secretCiphertext = secretProtector.Protect(input.SecretValue.Trim());
            effectiveSecretRef = null;
        }
        else if (secretRef != null)
        {
            secretCiphertext = null;
            effectiveSecretRef = secretRef;
        }

        var config = NormalizeProviderConfig(input.Config);
        if (await db.Queryable<AiProvider>().AnyAsync(x => x.Code == code && x.Id != id))
            throw new UserFriendlyException("Provider 编码已存在。");

        var now = DateTime.UtcNow;
        if (requireExisting)
        {
            if (await db.Updateable<AiProvider>().SetColumns(x => new AiProvider
                {
                    Code = code,
                    Name = input.Name.Trim(),
                    ProviderType = type,
                    BaseUrl = baseUri.ToString().TrimEnd('/'),
                    SecretRef = effectiveSecretRef,
                    SecretCiphertext = secretCiphertext,
                    Enabled = input.Enabled,
                    Config = config,
                    UpdatedAt = now
                }).Where(x => x.Id == id).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("Provider 不存在。");
        }
        else
        {
            await db.Insertable(new AiProvider
            {
                Id = id,
                Code = code,
                Name = input.Name.Trim(),
                ProviderType = type,
                BaseUrl = baseUri.ToString().TrimEnd('/'),
                SecretRef = effectiveSecretRef,
                SecretCiphertext = secretCiphertext,
                Enabled = input.Enabled,
                Config = config,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        return ToProvider(await db.Queryable<AiProvider>().Where(x => x.Id == id).FirstAsync());
    }

    public async Task<AiProviderTestResultDto> TestProviderAsync(Guid id, CancellationToken cancellationToken)
    {
        var provider = await db.Queryable<AiProvider>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("Provider 不存在。");
        var type = provider.ProviderType.Trim().ToLowerInvariant();
        if (!AiGovernanceConstants.IsProviderType(type)) throw new UserFriendlyException("Provider 类型无效。");

        var baseUri = AiProviderEndpointPolicy.ValidateSyntax(provider.BaseUrl, type);
        await AiProviderEndpointPolicy.ValidateRuntimeAsync(baseUri, type, cancellationToken);
        var secret = secretProtector.Resolve(provider.SecretCiphertext, provider.SecretRef);
        var path = type == "ollama"
            ? provider.Config.ModelsPath ?? "api/tags"
            : provider.Config.ModelsPath ?? "v1/models";
        var timer = Stopwatch.StartNew();
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, new Uri(baseUri, path));
            if (!string.IsNullOrWhiteSpace(secret))
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", secret);
            using var response = await clientFactory.CreateClient("aster-ai").SendAsync(request, cancellationToken);
            return new(response.IsSuccessStatusCode, (int)response.StatusCode, timer.ElapsedMilliseconds,
                response.IsSuccessStatusCode ? "连接成功。" : $"Provider返回HTTP {(int)response.StatusCode}。");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return new(false, null, timer.ElapsedMilliseconds, "连接超时。");
        }
        catch (HttpRequestException)
        {
            return new(false, null, timer.ElapsedMilliseconds, "无法连接Provider。");
        }
    }

    public async Task<List<AiModelAdminDto>> GetModelsAsync()
    {
        var models = await db.Queryable<AiModel>().OrderBy(x => x.Code).ToListAsync();
        var providerIds = models.Select(x => x.ProviderId).Distinct().ToArray();
        var providers = providerIds.Length == 0
            ? []
            : await db.Queryable<AiProvider>().Where(x => providerIds.Contains(x.Id)).ToListAsync();
        var providerById = providers.ToDictionary(x => x.Id);

        return models.Select(model =>
        {
            providerById.TryGetValue(model.ProviderId, out var provider);
            return new AiModelAdminDto(model.Id, model.ProviderId, provider?.Code ?? "", model.Code, model.RemoteModel,
                model.DisplayName, Raw(model.Capabilities), model.ContextLength, model.DataLevelMax, model.Enabled,
                Raw(model.Config), model.CreatedAt, model.UpdatedAt);
        }).ToList();
    }

    public Task<AiModelAdminDto> CreateModelAsync(SaveAiModelInput input) => SaveModelAsync(IdGenerator.New(), input, false);
    public Task<AiModelAdminDto> UpdateModelAsync(Guid id, SaveAiModelInput input) => SaveModelAsync(id, input, true);

    private async Task<AiModelAdminDto> SaveModelAsync(Guid id, SaveAiModelInput input, bool requireExisting)
    {
        var code = NormalizeCode(input.Code);
        if (!await db.Queryable<AiProvider>().AnyAsync(x => x.Id == input.ProviderId))
            throw new UserFriendlyException("Provider 不存在。");
        if (!AiGovernanceConstants.IsDataLevel(input.DataLevelMax))
            throw new UserFriendlyException("模型数据等级无效。");

        var capabilities = NormalizeStringArray(input.Capabilities, "模型能力");
        var config = NormalizeModelConfig(input.Config);
        if (await db.Queryable<AiModel>().AnyAsync(x => x.Code == code && x.Id != id))
            throw new UserFriendlyException("模型编码已存在。");

        var now = DateTime.UtcNow;
        if (requireExisting)
        {
            if (await db.Updateable<AiModel>().SetColumns(x => new AiModel
                {
                    ProviderId = input.ProviderId,
                    Code = code,
                    RemoteModel = input.RemoteModel.Trim(),
                    DisplayName = input.DisplayName.Trim(),
                    Capabilities = capabilities,
                    ContextLength = input.ContextLength,
                    DataLevelMax = input.DataLevelMax,
                    Enabled = input.Enabled,
                    Config = config,
                    UpdatedAt = now
                }).Where(x => x.Id == id).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("模型不存在。");
        }
        else
        {
            await db.Insertable(new AiModel
            {
                Id = id,
                ProviderId = input.ProviderId,
                Code = code,
                RemoteModel = input.RemoteModel.Trim(),
                DisplayName = input.DisplayName.Trim(),
                Capabilities = capabilities,
                ContextLength = input.ContextLength,
                DataLevelMax = input.DataLevelMax,
                Enabled = input.Enabled,
                Config = config,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        return (await GetModelsAsync()).Single(x => x.Id == id);
    }

    public async Task<List<AiModelRouteDto>> GetRoutesAsync() =>
        (await db.Queryable<AiModelRoute>().OrderBy(x => x.RouteCode).ToListAsync()).Select(ToRoute).ToList();

    public Task<AiModelRouteDto> CreateRouteAsync(SaveAiModelRouteInput input) => SaveRouteAsync(IdGenerator.New(), input, false);
    public Task<AiModelRouteDto> UpdateRouteAsync(Guid id, SaveAiModelRouteInput input) => SaveRouteAsync(id, input, true);

    private async Task<AiModelRouteDto> SaveRouteAsync(Guid id, SaveAiModelRouteInput input, bool requireExisting)
    {
        var routeCode = NormalizeCode(input.RouteCode);
        if (!AiGovernanceConstants.IsDataLevel(input.MaxDataLevel))
            throw new UserFriendlyException("路由数据等级无效。");

        var primary = await db.Queryable<AiModel>().Where(x => x.Code == input.PrimaryModelCode).FirstAsync()
            ?? throw new UserFriendlyException("主模型不存在。");
        AiModel? fallback = null;
        if (!string.IsNullOrWhiteSpace(input.FallbackModelCode))
            fallback = await db.Queryable<AiModel>().Where(x => x.Code == input.FallbackModelCode).FirstAsync()
                ?? throw new UserFriendlyException("备用模型不存在。");

        if (fallback?.Code == primary.Code) throw new UserFriendlyException("备用模型不能与主模型相同。");
        if (DataLevelRank(input.MaxDataLevel) > DataLevelRank(primary.DataLevelMax))
            throw new UserFriendlyException("路由数据等级不能超过主模型允许等级。");
        if (fallback != null && DataLevelRank(input.MaxDataLevel) > DataLevelRank(fallback.DataLevelMax))
            throw new UserFriendlyException("路由数据等级不能超过备用模型允许等级。");
        if (await db.Queryable<AiModelRoute>().AnyAsync(x => x.RouteCode == routeCode && x.Id != id))
            throw new UserFriendlyException("路由编码已存在。");

        var now = DateTime.UtcNow;
        var fallbackCode = fallback?.Code;
        if (requireExisting)
        {
            if (await db.Updateable<AiModelRoute>().SetColumns(x => new AiModelRoute
                {
                    RouteCode = routeCode,
                    PrimaryModelCode = primary.Code,
                    FallbackModelCode = fallbackCode,
                    MaxDataLevel = input.MaxDataLevel,
                    Enabled = input.Enabled,
                    UpdatedAt = now
                }).Where(x => x.Id == id).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("模型路由不存在。");
        }
        else
        {
            await db.Insertable(new AiModelRoute
            {
                Id = id,
                RouteCode = routeCode,
                PrimaryModelCode = primary.Code,
                FallbackModelCode = fallbackCode,
                MaxDataLevel = input.MaxDataLevel,
                Enabled = input.Enabled,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        return ToRoute(await db.Queryable<AiModelRoute>().Where(x => x.Id == id).FirstAsync());
    }

    public async Task<List<AiPromptDto>> GetPromptsAsync()
    {
        var prompts = await db.Queryable<AiPrompt>().OrderBy(x => x.Code).ToListAsync();
        if (prompts.Count == 0) return [];
        var ids = prompts.Select(x => x.Id).ToList();
        var versions = await db.Queryable<AiPromptVersion>().Where(x => ids.Contains(x.PromptId)).ToListAsync();
        return prompts.Select(prompt =>
        {
            var own = versions.Where(x => x.PromptId == prompt.Id).ToList();
            return new AiPromptDto(prompt.Id, prompt.Code, prompt.Name, prompt.Description, own.Count,
                own.Where(x => x.Status == "published").Select(x => (int?)x.VersionNo).Max(),
                prompt.CreatedAt, prompt.UpdatedAt);
        }).ToList();
    }

    public Task<AiPromptDto> CreatePromptAsync(SaveAiPromptInput input) => SavePromptAsync(IdGenerator.New(), input, false);
    public Task<AiPromptDto> UpdatePromptAsync(Guid id, SaveAiPromptInput input) => SavePromptAsync(id, input, true);

    private async Task<AiPromptDto> SavePromptAsync(Guid id, SaveAiPromptInput input, bool requireExisting)
    {
        var code = NormalizeCode(input.Code);
        if (await db.Queryable<AiPrompt>().AnyAsync(x => x.Code == code && x.Id != id))
            throw new UserFriendlyException("Prompt 编码已存在。");
        var now = DateTime.UtcNow;
        if (requireExisting)
        {
            if (await db.Updateable<AiPrompt>().SetColumns(x => new AiPrompt
                {
                    Code = code,
                    Name = input.Name.Trim(),
                    Description = TrimOrNull(input.Description),
                    UpdatedAt = now
                }).Where(x => x.Id == id).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("Prompt 不存在。");
        }
        else
        {
            await db.Insertable(new AiPrompt
            {
                Id = id,
                Code = code,
                Name = input.Name.Trim(),
                Description = TrimOrNull(input.Description),
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        return (await GetPromptsAsync()).Single(x => x.Id == id);
    }

    public async Task<List<AiPromptVersionDto>> GetPromptVersionsAsync(Guid promptId)
    {
        if (!await db.Queryable<AiPrompt>().AnyAsync(x => x.Id == promptId))
            throw new UserFriendlyException("Prompt 不存在。");
        return (await db.Queryable<AiPromptVersion>().Where(x => x.PromptId == promptId)
                .OrderByDescending(x => x.VersionNo).ToListAsync())
            .Select(ToPromptVersion).ToList();
    }

    public async Task<AiPromptVersionDto> CreatePromptVersionAsync(Guid promptId, CreateAiPromptVersionInput input, Guid userId)
    {
        if (!await db.Queryable<AiPrompt>().AnyAsync(x => x.Id == promptId))
            throw new UserFriendlyException("Prompt 不存在。");
        var variables = NormalizeStringArray(input.Variables, "Prompt 变量");
        var max = await db.Queryable<AiPromptVersion>().Where(x => x.PromptId == promptId).MaxAsync(x => (int?)x.VersionNo) ?? 0;
        var row = new AiPromptVersion
        {
            Id = IdGenerator.New(),
            PromptId = promptId,
            VersionNo = max + 1,
            Status = "draft",
            SystemPrompt = input.SystemPrompt.Trim(),
            OutputPolicy = TrimOrNull(input.OutputPolicy),
            DataSafetyPolicy = TrimOrNull(input.DataSafetyPolicy),
            Variables = variables,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        };
        await db.Insertable(row).ExecuteCommandAsync();
        return ToPromptVersion(row);
    }

    public async Task<AiPromptVersionDto> PublishPromptVersionAsync(Guid promptId, Guid versionId, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var row = await db.Queryable<AiPromptVersion>().Where(x => x.Id == versionId && x.PromptId == promptId).FirstAsync()
                ?? throw new UserFriendlyException("Prompt 版本不存在。");
            if (row.Status == "published")
            {
                await unitOfWork.CommitAsync();
                return ToPromptVersion(row);
            }
            if (row.Status != "draft") throw new UserFriendlyException("只有草稿版本可以发布。");

            var now = DateTime.UtcNow;
            await db.Updateable<AiPromptVersion>().SetColumns(x => new AiPromptVersion { Status = "frozen" })
                .Where(x => x.PromptId == promptId && x.Status == "published").ExecuteCommandAsync();
            if (await db.Updateable<AiPromptVersion>().SetColumns(x => new AiPromptVersion
                {
                    Status = "published",
                    PublishedAt = now,
                    PublishedBy = userId
                }).Where(x => x.Id == versionId && x.PromptId == promptId && x.Status == "draft").ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("Prompt 版本状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
        return ToPromptVersion(await db.Queryable<AiPromptVersion>().Where(x => x.Id == versionId).FirstAsync());
    }

    public async Task<List<AiAssistantDto>> GetAssistantsAsync() =>
        (await db.Queryable<AiAssistant>().OrderBy(x => x.Code).ToListAsync()).Select(ToAssistant).ToList();

    public Task<AiAssistantDto> CreateAssistantAsync(SaveAiAssistantInput input) => SaveAssistantAsync(IdGenerator.New(), input, false);
    public Task<AiAssistantDto> UpdateAssistantAsync(Guid id, SaveAiAssistantInput input) => SaveAssistantAsync(id, input, true);

    private async Task<AiAssistantDto> SaveAssistantAsync(Guid id, SaveAiAssistantInput input, bool requireExisting)
    {
        var code = NormalizeCode(input.Code);
        if (!AiGovernanceConstants.IsDataLevel(input.MaxDataLevel))
            throw new UserFriendlyException("Assistant 数据等级无效。");

        var route = await db.Queryable<AiModelRoute>().Where(x => x.RouteCode == input.ModelRouteCode).FirstAsync()
            ?? throw new UserFriendlyException("模型路由不存在。");
        if (input.Enabled && !route.Enabled) throw new UserFriendlyException("启用 Assistant 前必须启用模型路由。");

        if (input.PromptVersionId.HasValue)
        {
            var version = await db.Queryable<AiPromptVersion>().Where(x => x.Id == input.PromptVersionId.Value).FirstAsync()
                ?? throw new UserFriendlyException("Prompt 版本不存在。");
            if (version.Status == "draft") throw new UserFriendlyException("Assistant 不能绑定草稿 Prompt。");
        }

        var tools = NormalizeStringArray(input.AllowedToolCodes, "Tool 列表");
        var spaces = NormalizeStringArray(input.AllowedKnowledgeSpaces, "Knowledge 列表");
        var policy = NormalizeConversationPolicy(input.ConversationPolicy);
        if (await db.Queryable<AiAssistant>().AnyAsync(x => x.Code == code && x.Id != id))
            throw new UserFriendlyException("Assistant 编码已存在。");

        var now = DateTime.UtcNow;
        if (requireExisting)
        {
            if (await db.Updateable<AiAssistant>().SetColumns(x => new AiAssistant
                {
                    Code = code,
                    Name = input.Name.Trim(),
                    Description = TrimOrNull(input.Description),
                    PromptVersionId = input.PromptVersionId,
                    ModelRouteCode = route.RouteCode,
                    AllowedToolCodes = tools,
                    AllowedKnowledgeSpaces = spaces,
                    MaxDataLevel = input.MaxDataLevel,
                    MaxToolRounds = input.MaxToolRounds,
                    ConversationPolicy = policy,
                    Enabled = input.Enabled,
                    UpdatedAt = now
                }).Where(x => x.Id == id).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("Assistant 不存在。");
        }
        else
        {
            await db.Insertable(new AiAssistant
            {
                Id = id,
                Code = code,
                Name = input.Name.Trim(),
                Description = TrimOrNull(input.Description),
                PromptVersionId = input.PromptVersionId,
                ModelRouteCode = route.RouteCode,
                AllowedToolCodes = tools,
                AllowedKnowledgeSpaces = spaces,
                MaxDataLevel = input.MaxDataLevel,
                MaxToolRounds = input.MaxToolRounds,
                ConversationPolicy = policy,
                Enabled = input.Enabled,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        return ToAssistant(await db.Queryable<AiAssistant>().Where(x => x.Id == id).FirstAsync());
    }

    public async Task<PageResult<AiUsageDto>> GetUsageAsync(AiUsageQuery input)
    {
        var query = db.Queryable<AiUsageRecord>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.ModelCode), x => x.ModelCode == input.ModelCode)
            .WhereIF(!string.IsNullOrWhiteSpace(input.AssistantCode), x => x.AssistantCode == input.AssistantCode)
            .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
            .WhereIF(input.From.HasValue, x => x.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, x => x.CreatedAt <= input.To)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new AiUsageDto(x.RequestId, x.UserId, x.OrgId, x.AssistantCode, x.ProviderCode, x.ModelCode,
                x.InputTokens, x.OutputTokens, x.ToolCalls, x.DurationMs, x.Success, x.ErrorCode, x.CreatedAt));
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<AiAuditDto>> GetAuditAsync(AiAuditQuery input)
    {
        var query = db.Queryable<AiAuditRecord>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.AssistantCode), x => x.AssistantCode == input.AssistantCode)
            .WhereIF(!string.IsNullOrWhiteSpace(input.ToolCode), x => x.ToolCode == input.ToolCode)
            .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
            .WhereIF(input.From.HasValue, x => x.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, x => x.CreatedAt <= input.To)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows.Select(ToAudit).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    private static string NormalizeCode(string value)
    {
        var code = value.Trim().ToLowerInvariant();
        if (!CodePattern.IsMatch(code))
            throw new UserFriendlyException("编码只能使用小写字母、数字、点、下划线和连字符，最长64字符。");
        return code;
    }

    private static AiProviderRuntimeConfig NormalizeProviderConfig(string value)
    {
        try
        {
            return JsonSerializer.Deserialize<AiProviderRuntimeConfig>(
                string.IsNullOrWhiteSpace(value) ? "{}" : value, JsonOptions) ?? new();
        }
        catch (JsonException)
        {
            throw new UserFriendlyException("Provider 配置必须是有效JSON对象。");
        }
    }

    private static AiModelRuntimeConfig NormalizeModelConfig(string value)
    {
        try
        {
            var config = JsonSerializer.Deserialize<AiModelRuntimeConfig>(
                string.IsNullOrWhiteSpace(value) ? "{}" : value, JsonOptions) ?? new();
            if (config.Temperature is < 0 or > 2 || config.TopP is <= 0 or > 1)
                throw new UserFriendlyException("模型采样参数超出允许范围。");
            return config;
        }
        catch (JsonException)
        {
            throw new UserFriendlyException("模型配置必须是有效JSON对象。");
        }
    }

    private static AiConversationPolicy NormalizeConversationPolicy(string value)
    {
        try
        {
            var policy = JsonSerializer.Deserialize<AiConversationPolicy>(
                string.IsNullOrWhiteSpace(value) ? "{}" : value, JsonOptions) ?? new();
            if (policy.MaxHistoryMessages is < 1 or > 100)
                throw new UserFriendlyException("会话历史条数必须在1至100之间。");
            return policy;
        }
        catch (JsonException)
        {
            throw new UserFriendlyException("会话策略必须是有效JSON对象。");
        }
    }

    private static List<string> NormalizeStringArray(string value, string label)
    {
        try
        {
            var values = JsonSerializer.Deserialize<List<string>>(string.IsNullOrWhiteSpace(value) ? "[]" : value) ?? [];
            if (values.Any(string.IsNullOrWhiteSpace))
                throw new UserFriendlyException($"{label}只能包含非空字符串。");
            return values.Select(x => x.Trim()).Distinct(StringComparer.Ordinal).ToList();
        }
        catch (JsonException)
        {
            throw new UserFriendlyException($"{label}必须是字符串JSON数组。");
        }
    }

    private static int DataLevelRank(string value) => value switch
    {
        "PUBLIC" => 0,
        "INTERNAL" => 1,
        "CONFIDENTIAL" => 2,
        "RESTRICTED" => 3,
        _ => 99
    };

    private static string Raw<T>(T value) => JsonSerializer.Serialize(value, JsonOptions);

    private static string? TrimOrNull(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static AiProviderDto ToProvider(AiProvider x) => new(
        x.Id, x.Code, x.Name, x.ProviderType, x.BaseUrl, x.SecretRef,
        !string.IsNullOrWhiteSpace(x.SecretCiphertext) || !string.IsNullOrWhiteSpace(x.SecretRef),
        x.Enabled, Raw(x.Config), x.CreatedAt, x.UpdatedAt);

    private static AiModelRouteDto ToRoute(AiModelRoute x) => new(
        x.Id, x.RouteCode, x.PrimaryModelCode, x.FallbackModelCode, x.MaxDataLevel, x.Enabled, x.CreatedAt, x.UpdatedAt);

    private static AiPromptVersionDto ToPromptVersion(AiPromptVersion x) => new(
        x.Id, x.PromptId, x.VersionNo, x.Status, x.SystemPrompt, x.OutputPolicy, x.DataSafetyPolicy,
        Raw(x.Variables), x.PublishedAt, x.PublishedBy, x.CreatedBy, x.CreatedAt);

    private static AiAssistantDto ToAssistant(AiAssistant x) => new(
        x.Id, x.Code, x.Name, x.Description, x.PromptVersionId, x.ModelRouteCode,
        Raw(x.AllowedToolCodes), Raw(x.AllowedKnowledgeSpaces), x.MaxDataLevel, x.MaxToolRounds,
        Raw(x.ConversationPolicy), x.Enabled, x.CreatedAt, x.UpdatedAt);

    private static AiAuditDto ToAudit(AiAuditRecord x) => new(
        x.Id, x.RequestId, x.UserId, x.OrgId, x.AssistantCode, x.ModelCode, x.PromptVersion,
        x.EventType, x.ToolCode, x.TargetType, x.TargetId, x.DataLevel, x.ExternalProcessing,
        x.Success, x.ErrorCode, Raw(x.Details), x.CreatedAt);
}
