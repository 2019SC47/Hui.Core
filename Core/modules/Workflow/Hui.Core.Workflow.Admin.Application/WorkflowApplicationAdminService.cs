using System.Text.Json;
using System.Text.Json.Nodes;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowApplicationAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    WorkflowDefinitionCompiler compiler,
    WorkflowSchemaCompatibilityService compatibilityService,
    WorkflowRuleEvaluator ruleEvaluator) : ITransientDependency
{
    public async Task<PageResult<WorkflowApplicationDto>> GetApplicationsAsync(WorkflowApplicationQuery input)
    {
        var keyword = Normalize(input.Keyword);
        var businessSystemCode = Normalize(input.BusinessSystemCode);
        var applicationType = Normalize(input.ApplicationType);
        var category = Normalize(input.Category);

        var query = db.Queryable<WorkflowApplication>()
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.ApplicationCode.Contains(keyword!) || x.ApplicationName.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(businessSystemCode), x => x.BusinessSystemCode == businessSystemCode)
            .WhereIF(!string.IsNullOrWhiteSpace(applicationType), x => x.ApplicationType == applicationType)
            .WhereIF(!string.IsNullOrWhiteSpace(category), x => x.Category == category)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled)
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var currentVersionIds = rows
            .Where(x => x.CurrentVersionId.HasValue)
            .Select(x => x.CurrentVersionId!.Value)
            .Distinct()
            .ToList();
        var versionMap = new Dictionary<Guid, int>();
        if (currentVersionIds.Count > 0)
        {
            var versions = await db.Queryable<WorkflowApplicationVersion>()
                .Where(x => currentVersionIds.Contains(x.Id))
                .Select(x => new WorkflowVersionLookup { Id = x.Id, VersionNo = x.VersionNo })
                .ToListAsync();
            versionMap = versions.ToDictionary(x => x.Id, x => x.VersionNo);
        }

        var items = rows.Select(x => ToApplicationDto(
            x,
            x.CurrentVersionId.HasValue && versionMap.TryGetValue(x.CurrentVersionId.Value, out var versionNo)
                ? versionNo
                : null)).ToList();
        return new PageResult<WorkflowApplicationDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WorkflowApplicationDto?> GetApplicationAsync(Guid id)
    {
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == id).FirstAsync();
        if (application == null) return null;

        int? versionNo = null;
        if (application.CurrentVersionId.HasValue)
        {
            var version = await db.Queryable<WorkflowApplicationVersion>()
                .Where(x => x.Id == application.CurrentVersionId.Value)
                .FirstAsync();
            versionNo = version?.VersionNo;
        }

        return ToApplicationDto(application, versionNo);
    }

    public async Task<Guid> SaveApplicationAsync(SaveWorkflowApplicationInput input, Guid userId)
    {
        var applicationCode = Required(input.ApplicationCode, "应用编码不能为空。").ToLowerInvariant();
        var applicationName = Required(input.ApplicationName, "应用名称不能为空。");
        var businessSystemCode = Required(input.BusinessSystemCode, "业务系统不能为空。").ToLowerInvariant();
        var category = Required(input.Category, "应用分类不能为空。");
        var applicationType = Required(input.ApplicationType, "应用类型不能为空。").ToLowerInvariant();
        if (applicationType is not (WorkflowApplicationTypes.Dynamic or WorkflowApplicationTypes.Business))
            throw new UserFriendlyException("应用类型只支持 dynamic / business。");
        var bizType = Normalize(input.BizType)?.ToLowerInvariant();
        if (applicationType == WorkflowApplicationTypes.Business && string.IsNullOrWhiteSpace(bizType))
            throw new UserFriendlyException("Business Bound 应用必须指定 bizType。");

        var duplicated = await db.Queryable<WorkflowApplication>()
            .Where(x => x.ApplicationCode == applicationCode)
            .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
            .AnyAsync();
        if (duplicated) throw new UserFriendlyException("Workflow Application 编码已存在。");

        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            var id = IdGenerator.New();
            await unitOfWork.BeginAsync();
            try
            {
                await db.Insertable(new WorkflowApplication
                {
                    Id = id,
                    ApplicationCode = applicationCode,
                    ApplicationName = applicationName,
                    BusinessSystemCode = businessSystemCode,
                    Category = category,
                    ApplicationType = applicationType,
                    BizType = bizType,
                    Description = Normalize(input.Description),
                    Enabled = input.Enabled,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
                await db.Insertable(new WorkflowApplicationDraft
                {
                    ApplicationId = id,
                    Revision = 0,
                    UpdatedBy = userId,
                    UpdatedAt = now
                }).ExecuteCommandAsync();
                await unitOfWork.CommitAsync();
                return id;
            }
            catch
            {
                await unitOfWork.RollbackAsync();
                throw;
            }
        }

        var current = await db.Queryable<WorkflowApplication>().Where(x => x.Id == input.Id.Value).FirstAsync();
        if (current == null) throw new UserFriendlyException("Workflow Application 不存在。");
        if (current.CurrentVersionId.HasValue &&
            (!current.ApplicationCode.Equals(applicationCode, StringComparison.OrdinalIgnoreCase) ||
             !current.ApplicationType.Equals(applicationType, StringComparison.OrdinalIgnoreCase) ||
             !string.Equals(current.BizType, bizType, StringComparison.OrdinalIgnoreCase)))
            throw new UserFriendlyException("应用发布后不能修改 applicationCode、applicationType 或 bizType，请创建新的应用定义。");

        await db.Updateable<WorkflowApplication>()
            .SetColumns(x => new WorkflowApplication
            {
                ApplicationCode = applicationCode,
                ApplicationName = applicationName,
                BusinessSystemCode = businessSystemCode,
                Category = category,
                ApplicationType = applicationType,
                BizType = bizType,
                Description = Normalize(input.Description),
                Enabled = input.Enabled,
                UpdatedBy = userId,
                UpdatedAt = now
            })
            .Where(x => x.Id == input.Id.Value)
            .ExecuteCommandAsync();
        return input.Id.Value;
    }

    public async Task<WorkflowApplicationDraftDto?> GetDraftAsync(Guid applicationId)
    {
        var row = await db.Queryable<WorkflowApplicationDraft>()
            .Where(x => x.ApplicationId == applicationId)
            .FirstAsync();
        return row == null ? null : ToDraftDto(row);
    }

    public async Task<int> SaveDraftAsync(Guid applicationId, SaveWorkflowApplicationDraftInput input, Guid userId)
    {
        if (!await db.Queryable<WorkflowApplication>().AnyAsync(x => x.Id == applicationId))
            throw new UserFriendlyException("Workflow Application 不存在。");

        var designerData = RawJson(input.DesignerData);
        var dataSchema = RawJson(input.DataSchema);
        var formSchema = RawJson(input.FormSchema);
        var uiSchema = RawJson(input.UiSchema);
        var ruleSchema = RawJson(input.RuleSchema);
        var flowSchema = RawJson(input.FlowSchema);
        var settings = RawJson(input.Settings);
        ValidateJsonObject(designerData, "Designer Data");
        ValidateJsonObject(dataSchema, "Data Schema");
        ValidateJsonObject(formSchema, "Form Schema");
        ValidateJsonObject(uiSchema, "UI Schema");
        ValidateJsonObject(ruleSchema, "Rule Schema");
        ValidateJsonObject(flowSchema, "Flow Schema");
        ValidateJsonObject(settings, "Settings");

        var affected = await db.Updateable<WorkflowApplicationDraft>()
            .SetColumns(x => new WorkflowApplicationDraft
            {
                Revision = input.ExpectedRevision + 1,
                DesignerData = designerData,
                DataSchema = dataSchema,
                FormSchema = formSchema,
                UiSchema = uiSchema,
                RuleSchema = ruleSchema,
                FlowSchema = flowSchema,
                Settings = settings,
                UpdatedBy = userId,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.ApplicationId == applicationId && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("流程设计草稿已被其他人修改，请重新加载后再保存。");
        return input.ExpectedRevision + 1;
    }

    public async Task<PublishWorkflowApplicationResult> PublishAsync(
        Guid applicationId,
        PublishWorkflowApplicationInput input,
        Guid userId)
    {
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == applicationId).FirstAsync();
        if (application == null) throw new UserFriendlyException("Workflow Application 不存在。");
        if (!application.Enabled) throw new UserFriendlyException("Workflow Application 已停用，不能发布。");
        var draft = await db.Queryable<WorkflowApplicationDraft>()
            .Where(x => x.ApplicationId == applicationId)
            .FirstAsync();
        if (draft == null) throw new UserFriendlyException("Workflow Application 草稿不存在。");
        if (draft.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("发布前草稿已被修改，请重新加载后再发布。");

        var compileResult = compiler.Compile(
            application.ApplicationType,
            application.BizType,
            input.ContractVersion,
            draft.DataSchema,
            draft.FormSchema,
            draft.UiSchema,
            draft.RuleSchema,
            draft.FlowSchema,
            draft.Settings);
        var compatibility = await GetCompatibilityAsync(application, draft, compileResult.ContractVersion);
        if (compatibility.HasBreakingChanges && !input.AcknowledgeBreakingChanges)
            throw new UserFriendlyException("当前草稿包含破坏性 Schema 变更，请先查看兼容性检查结果并明确确认后再发布。");
        var latestVersion = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.ApplicationId == applicationId)
            .OrderBy(x => x.VersionNo, OrderByType.Desc)
            .FirstAsync();
        var versionNo = (latestVersion?.VersionNo ?? 0) + 1;
        var versionId = IdGenerator.New();
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new WorkflowApplicationVersion
            {
                Id = versionId,
                ApplicationId = applicationId,
                VersionNo = versionNo,
                SchemaVersion = 1,
                ContractVersion = compileResult.ContractVersion,
                BusinessContractSnapshot = compileResult.BusinessContractSnapshot,
                DesignerSnapshot = draft.DesignerData,
                DataSchema = draft.DataSchema,
                FormSchema = draft.FormSchema,
                UiSchema = draft.UiSchema,
                RuleSchema = draft.RuleSchema,
                FlowDefinition = draft.FlowSchema,
                RuntimeDefinition = compileResult.RuntimeDefinition,
                Settings = draft.Settings,
                Checksum = compileResult.Checksum,
                VersionNote = Normalize(input.VersionNote),
                PublishedBy = userId,
                PublishedAt = now
            }).ExecuteCommandAsync();
            await db.Updateable<WorkflowApplication>()
                .SetColumns(x => new WorkflowApplication
                {
                    CurrentVersionId = versionId,
                    UpdatedBy = userId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == applicationId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        return new PublishWorkflowApplicationResult
        {
            VersionId = versionId,
            VersionNo = versionNo,
            Checksum = compileResult.Checksum
        };
    }

    public async Task<ValidateWorkflowApplicationResult> ValidateAsync(
        Guid applicationId,
        ValidateWorkflowApplicationInput input)
    {
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == applicationId).FirstAsync();
        if (application == null) throw new UserFriendlyException("Workflow Application 不存在。");
        var draft = await db.Queryable<WorkflowApplicationDraft>()
            .Where(x => x.ApplicationId == applicationId)
            .FirstAsync();
        if (draft == null) throw new UserFriendlyException("Workflow Application 草稿不存在。");
        if (draft.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("校验前草稿已被修改，请重新加载后再校验。");

        var result = compiler.Compile(
            application.ApplicationType,
            application.BizType,
            input.ContractVersion,
            draft.DataSchema,
            draft.FormSchema,
            draft.UiSchema,
            draft.RuleSchema,
            draft.FlowSchema,
            draft.Settings);
        var compatibility = await GetCompatibilityAsync(application, draft, result.ContractVersion);
        return new ValidateWorkflowApplicationResult
        {
            Revision = draft.Revision,
            ContractVersion = result.ContractVersion,
            Checksum = result.Checksum,
            Compatibility = compatibility
        };
    }

    public async Task<WorkflowApplicationPreviewDto> PreviewAsync(
        Guid applicationId,
        PreviewWorkflowApplicationInput input)
    {
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == applicationId).FirstAsync();
        if (application == null) throw new UserFriendlyException("Workflow Application 不存在。");
        var draft = await db.Queryable<WorkflowApplicationDraft>()
            .Where(x => x.ApplicationId == applicationId)
            .FirstAsync();
        if (draft == null) throw new UserFriendlyException("Workflow Application 草稿不存在。");
        if (draft.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("预览前草稿已被修改，请重新加载。");

        var result = compiler.Compile(
            application.ApplicationType,
            application.BizType,
            input.ContractVersion,
            draft.DataSchema,
            draft.FormSchema,
            draft.UiSchema,
            draft.RuleSchema,
            draft.FlowSchema,
            draft.Settings);
        return new WorkflowApplicationPreviewDto
        {
            Revision = draft.Revision,
            ContractVersion = result.ContractVersion,
            Checksum = result.Checksum,
            DataSchema = ParseJson(draft.DataSchema),
            FormSchema = ParseJson(draft.FormSchema),
            UiSchema = ParseJson(draft.UiSchema),
            RuleSchema = ParseJson(draft.RuleSchema),
            FlowSchema = ParseJson(draft.FlowSchema),
            FieldStates = application.ApplicationType == WorkflowApplicationTypes.Dynamic
                ? EvaluatePreviewFieldStates(draft.DataSchema, draft.RuleSchema, input.Data, input.Context)
                : [],
            Compatibility = await GetCompatibilityAsync(application, draft, result.ContractVersion)
        };
    }

    private async Task<WorkflowSchemaCompatibilityDto> GetCompatibilityAsync(
        WorkflowApplication application,
        WorkflowApplicationDraft draft,
        string? currentContractVersion)
    {
        if (!application.CurrentVersionId.HasValue)
            return new WorkflowSchemaCompatibilityDto { HasPublishedVersion = false };
        var previous = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.Id == application.CurrentVersionId.Value)
            .FirstAsync();
        if (previous == null) return new WorkflowSchemaCompatibilityDto { HasPublishedVersion = false };
        return compatibilityService.Compare(
            application.ApplicationType,
            previous.DataSchema,
            draft.DataSchema,
            previous.ContractVersion,
            currentContractVersion);
    }

    private List<WorkflowPreviewFieldStateDto> EvaluatePreviewFieldStates(
        string dataSchema,
        string ruleSchema,
        JsonElement data,
        JsonElement extraContext)
    {
        var states = ReadPreviewFields(dataSchema);
        var context = BuildPreviewContext(data, extraContext);
        using var document = JsonDocument.Parse(ruleSchema);
        if (!document.RootElement.TryGetProperty("rules", out var rules) || rules.ValueKind != JsonValueKind.Array)
            return states.Values.ToList();

        foreach (var rule in rules.EnumerateArray())
        {
            if (!rule.TryGetProperty("when", out var when) || when.ValueKind != JsonValueKind.Object) continue;
            if (!ruleEvaluator.Evaluate(JsonNode.Parse(when.GetRawText())!, context)) continue;
            if (!rule.TryGetProperty("actions", out var actions) || actions.ValueKind != JsonValueKind.Array) continue;
            foreach (var action in actions.EnumerateArray())
            {
                var target = action.TryGetProperty("target", out var targetElement) ? targetElement.GetString() : null;
                var type = action.TryGetProperty("type", out var typeElement) ? typeElement.GetString() : null;
                if (string.IsNullOrWhiteSpace(target) || string.IsNullOrWhiteSpace(type) || !states.TryGetValue(target, out var state)) continue;
                var boolValue = action.TryGetProperty("value", out var valueElement) && valueElement.ValueKind == JsonValueKind.True;
                switch (type)
                {
                    case WorkflowFormRuleActionTypes.SetVisible: state.Visible = boolValue; break;
                    case WorkflowFormRuleActionTypes.SetRequired: state.Required = boolValue; break;
                    case WorkflowFormRuleActionTypes.SetDisabled: state.Disabled = boolValue; break;
                    case WorkflowFormRuleActionTypes.ClearValue: state.ClearValue = true; break;
                }
            }
        }
        return states.Values.ToList();
    }

    private static Dictionary<string, WorkflowPreviewFieldStateDto> ReadPreviewFields(string dataSchema)
    {
        using var document = JsonDocument.Parse(dataSchema);
        var result = new Dictionary<string, WorkflowPreviewFieldStateDto>(StringComparer.OrdinalIgnoreCase);
        if (!document.RootElement.TryGetProperty("fields", out var fields) || fields.ValueKind != JsonValueKind.Array) return result;
        foreach (var field in fields.EnumerateArray()) CollectPreviewField(field, null, result);
        return result;
    }

    private static void CollectPreviewField(JsonElement field, string? parentKey, IDictionary<string, WorkflowPreviewFieldStateDto> result)
    {
        var key = field.TryGetProperty("key", out var keyElement) ? keyElement.GetString() : null;
        if (string.IsNullOrWhiteSpace(key)) return;
        var fullKey = string.IsNullOrWhiteSpace(parentKey) ? key : $"{parentKey}.{key}";
        result[fullKey] = new WorkflowPreviewFieldStateDto
        {
            FieldKey = fullKey,
            Required = field.TryGetProperty("required", out var required) && required.ValueKind == JsonValueKind.True
        };
        if (field.TryGetProperty("children", out var children) && children.ValueKind == JsonValueKind.Array)
            foreach (var child in children.EnumerateArray()) CollectPreviewField(child, fullKey, result);
    }

    private static JsonElement BuildPreviewContext(JsonElement data, JsonElement extraContext)
    {
        var root = extraContext.ValueKind == JsonValueKind.Object
            ? JsonNode.Parse(extraContext.GetRawText()) as JsonObject ?? new JsonObject()
            : new JsonObject();
        root["form"] = data.ValueKind == JsonValueKind.Object ? JsonNode.Parse(data.GetRawText()) : new JsonObject();
        root["system"] = new JsonObject
        {
            ["currentDate"] = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            ["currentDateTime"] = DateTime.UtcNow.ToString("O")
        };
        using var document = JsonDocument.Parse(root.ToJsonString());
        return document.RootElement.Clone();
    }

    public async Task<List<WorkflowApplicationVersionDto>> GetVersionsAsync(Guid applicationId) =>
        await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.ApplicationId == applicationId)
            .OrderBy(x => x.VersionNo, OrderByType.Desc)
            .Select(x => new WorkflowApplicationVersionDto
            {
                Id = x.Id,
                ApplicationId = x.ApplicationId,
                VersionNo = x.VersionNo,
                SchemaVersion = x.SchemaVersion,
                ContractVersion = x.ContractVersion,
                Checksum = x.Checksum,
                VersionNote = x.VersionNote,
                PublishedBy = x.PublishedBy,
                PublishedAt = x.PublishedAt
            })
            .ToListAsync();

    public async Task<WorkflowApplicationVersionDetailDto?> GetVersionAsync(Guid applicationId, Guid versionId)
    {
        var row = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.Id == versionId && x.ApplicationId == applicationId)
            .FirstAsync();
        if (row == null) return null;
        return new WorkflowApplicationVersionDetailDto
        {
            Id = row.Id,
            ApplicationId = row.ApplicationId,
            VersionNo = row.VersionNo,
            SchemaVersion = row.SchemaVersion,
            ContractVersion = row.ContractVersion,
            BusinessContractSnapshot = string.IsNullOrWhiteSpace(row.BusinessContractSnapshot)
                ? null
                : ParseJson(row.BusinessContractSnapshot),
            Checksum = row.Checksum,
            VersionNote = row.VersionNote,
            PublishedBy = row.PublishedBy,
            PublishedAt = row.PublishedAt,
            DesignerSnapshot = ParseJson(row.DesignerSnapshot),
            DataSchema = ParseJson(row.DataSchema),
            FormSchema = ParseJson(row.FormSchema),
            UiSchema = ParseJson(row.UiSchema),
            RuleSchema = ParseJson(row.RuleSchema),
            FlowDefinition = ParseJson(row.FlowDefinition),
            RuntimeDefinition = ParseJson(row.RuntimeDefinition),
            Settings = ParseJson(row.Settings)
        };
    }

    private static WorkflowApplicationDto ToApplicationDto(WorkflowApplication row, int? versionNo) => new()
    {
        Id = row.Id,
        ApplicationCode = row.ApplicationCode,
        ApplicationName = row.ApplicationName,
        BusinessSystemCode = row.BusinessSystemCode,
        Category = row.Category,
        ApplicationType = row.ApplicationType,
        BizType = row.BizType,
        Description = row.Description,
        Enabled = row.Enabled,
        CurrentVersionId = row.CurrentVersionId,
        CurrentVersionNo = versionNo,
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private static WorkflowApplicationDraftDto ToDraftDto(WorkflowApplicationDraft row) => new()
    {
        ApplicationId = row.ApplicationId,
        Revision = row.Revision,
        DesignerData = ParseJson(row.DesignerData),
        DataSchema = ParseJson(row.DataSchema),
        FormSchema = ParseJson(row.FormSchema),
        UiSchema = ParseJson(row.UiSchema),
        RuleSchema = ParseJson(row.RuleSchema),
        FlowSchema = ParseJson(row.FlowSchema),
        Settings = ParseJson(row.Settings),
        UpdatedAt = row.UpdatedAt
    };

    private static JsonElement ParseJson(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static string RawJson(JsonElement value) =>
        value.ValueKind == JsonValueKind.Undefined ? "{}" : value.GetRawText();

    private static void ValidateJsonObject(string json, string name)
    {
        using var document = JsonDocument.Parse(json);
        if (document.RootElement.ValueKind != JsonValueKind.Object)
            throw new UserFriendlyException($"{name} 必须是 JSON 对象。");
    }

    private static string Required(string? value, string message) =>
        string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private sealed class WorkflowVersionLookup
    {
        public Guid Id { get; set; }
        public int VersionNo { get; set; }
    }
}

