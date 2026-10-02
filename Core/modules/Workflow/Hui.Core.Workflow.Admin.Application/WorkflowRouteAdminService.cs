using System.Text.Json;
using System.Text.Json.Nodes;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowRouteAdminService(
    ISqlSugarClient db,
    WorkflowDefinitionCompiler compiler,
    WorkflowRuleEvaluator ruleEvaluator) : ITransientDependency
{
    public async Task<PageResult<WorkflowRouteDto>> GetRoutesAsync(WorkflowRouteQuery input)
    {
        var bizType = Normalize(input.BizType)?.ToLowerInvariant();
        var query = db.Queryable<WorkflowApplicationRoute, WorkflowApplication, SOrg>((route, app, org) => new object[]
            {
                JoinType.Inner, route.ApplicationId == app.Id,
                JoinType.Left, route.OrganizationId == org.Id
            })
            .WhereIF(!string.IsNullOrWhiteSpace(bizType), (route, app, org) => route.BizType == bizType)
            .WhereIF(input.OrganizationId.HasValue, (route, app, org) => route.OrganizationId == input.OrganizationId)
            .WhereIF(input.Enabled.HasValue, (route, app, org) => route.Enabled == input.Enabled)
            .OrderBy((route, app, org) => route.BizType)
            .OrderBy((route, app, org) => route.Priority, OrderByType.Desc)
            .OrderBy((route, app, org) => route.CreatedAt, OrderByType.Desc)
            .Select((route, app, org) => new WorkflowRouteRow
            {
                Id = route.Id,
                BizType = route.BizType,
                OrganizationId = route.OrganizationId,
                OrganizationName = org.Name,
                ApplicationId = route.ApplicationId,
                ApplicationCode = app.ApplicationCode,
                ApplicationName = app.ApplicationName,
                RuleSchema = route.RuleSchema,
                Priority = route.Priority,
                Enabled = route.Enabled,
                CreatedAt = route.CreatedAt,
                UpdatedAt = route.UpdatedAt
            });

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<WorkflowRouteDto>(rows.Select(ToDto).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveRouteAsync(SaveWorkflowRouteInput input, Guid userId)
    {
        var bizType = Required(input.BizType, "bizType 不能为空。").ToLowerInvariant();
        var app = await db.Queryable<WorkflowApplication>().Where(x => x.Id == input.ApplicationId).FirstAsync();
        if (app == null || !app.Enabled) throw new UserFriendlyException("Workflow Application 不存在或已停用。");
        if (app.ApplicationType != WorkflowApplicationTypes.Business)
            throw new UserFriendlyException("Workflow Route 只能指向 Business Bound 应用。");
        if (!string.Equals(app.BizType, bizType, StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException("Workflow Route 的 bizType 与目标应用不一致。");
        if (!app.CurrentVersionId.HasValue)
            throw new UserFriendlyException("Workflow Route 只能指向已有发布版本的应用。");

        if (input.OrganizationId.HasValue &&
            !await db.Queryable<SOrg>().AnyAsync(x => x.Id == input.OrganizationId.Value && x.Enabled))
            throw new UserFriendlyException("组织不存在或已停用。");

        var ruleSchema = RawObject(input.RuleSchema);
        compiler.ValidateBusinessRouteRule(bizType, ruleSchema);
        if (input.Enabled && IsDefaultRule(ruleSchema))
        {
            var duplicatedDefault = await db.Queryable<WorkflowApplicationRoute>()
                .Where(x => x.BizType == bizType &&
                            x.OrganizationId == input.OrganizationId &&
                            x.Enabled &&
                            x.RuleSchema == "{}")
                .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
                .AnyAsync();
            if (duplicatedDefault)
                throw new UserFriendlyException("同一业务类型和组织只能配置一条启用的默认流程路由。");
        }

        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            var id = IdGenerator.New();
            await db.Insertable(new WorkflowApplicationRoute
            {
                Id = id,
                BizType = bizType,
                OrganizationId = input.OrganizationId,
                RuleSchema = ruleSchema,
                ApplicationId = input.ApplicationId,
                Priority = input.Priority,
                Enabled = input.Enabled,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();
            return id;
        }

        var affected = await db.Updateable<WorkflowApplicationRoute>()
            .SetColumns(x => new WorkflowApplicationRoute
            {
                BizType = bizType,
                OrganizationId = input.OrganizationId,
                RuleSchema = ruleSchema,
                ApplicationId = input.ApplicationId,
                Priority = input.Priority,
                Enabled = input.Enabled,
                UpdatedBy = userId,
                UpdatedAt = now
            })
            .Where(x => x.Id == input.Id.Value)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("Workflow Route 不存在。");
        return input.Id.Value;
    }

    public async Task DeleteRouteAsync(Guid id)
    {
        var affected = await db.Deleteable<WorkflowApplicationRoute>().Where(x => x.Id == id).ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("Workflow Route 不存在。");
    }

    public async Task<ResolveWorkflowRoutePreviewResult> ResolvePreviewAsync(ResolveWorkflowRoutePreviewInput input)
    {
        var bizType = Required(input.BizType, "bizType 不能为空。").ToLowerInvariant();
        var context = BuildContext(input.Context, input.OrganizationId);
        var rows = await db.Queryable<WorkflowApplicationRoute, WorkflowApplication>((route, app) => new object[]
            {
                JoinType.Inner, route.ApplicationId == app.Id
            })
            .Where((route, app) => route.BizType == bizType && route.Enabled && app.Enabled && app.CurrentVersionId != null)
            .WhereIF(input.OrganizationId.HasValue,
                (route, app) => route.OrganizationId == null || route.OrganizationId == input.OrganizationId)
            .WhereIF(!input.OrganizationId.HasValue, (route, app) => route.OrganizationId == null)
            .OrderBy((route, app) => route.Priority, OrderByType.Desc)
            .OrderBy((route, app) => route.CreatedAt, OrderByType.Asc)
            .Select((route, app) => new WorkflowRouteResolveRow
            {
                RouteId = route.Id,
                ApplicationId = app.Id,
                ApplicationCode = app.ApplicationCode,
                RuleSchema = route.RuleSchema,
                Priority = route.Priority
            })
            .ToListAsync();

        var candidates = new List<WorkflowRouteCandidateDto>(rows.Count);
        foreach (var row in rows)
        {
            compiler.ValidateBusinessRouteRule(bizType, row.RuleSchema);
            var matched = IsDefaultRule(row.RuleSchema) || ruleEvaluator.Evaluate(JsonNode.Parse(row.RuleSchema)!, context);
            candidates.Add(new WorkflowRouteCandidateDto
            {
                RouteId = row.RouteId,
                ApplicationId = row.ApplicationId,
                ApplicationCode = row.ApplicationCode,
                Priority = row.Priority,
                Matched = matched
            });
        }

        var matchedCandidates = candidates.Where(x => x.Matched).ToList();
        if (matchedCandidates.Count == 0) return new ResolveWorkflowRoutePreviewResult { Candidates = candidates };
        var highestPriority = matchedCandidates.Max(x => x.Priority);
        var top = matchedCandidates.Where(x => x.Priority == highestPriority).ToList();
        if (top.Count > 1)
            throw new UserFriendlyException("Workflow Route 同优先级命中多条，请调整路由规则或优先级。");
        return new ResolveWorkflowRoutePreviewResult
        {
            SelectedRouteId = top[0].RouteId,
            SelectedApplicationId = top[0].ApplicationId,
            Candidates = candidates
        };
    }

    private static JsonElement BuildContext(JsonElement input, Guid? organizationId)
    {
        var root = input.ValueKind == JsonValueKind.Object
            ? JsonNode.Parse(input.GetRawText()) as JsonObject ?? new JsonObject()
            : new JsonObject();
        var starter = root["starter"] as JsonObject ?? new JsonObject();
        if (organizationId.HasValue) starter["organizationId"] = organizationId.Value.ToString();
        root["starter"] = starter;
        root["system"] = new JsonObject
        {
            ["currentDate"] = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            ["currentDateTime"] = DateTime.UtcNow.ToString("O")
        };
        using var document = JsonDocument.Parse(root.ToJsonString());
        return document.RootElement.Clone();
    }

    private static WorkflowRouteDto ToDto(WorkflowRouteRow row) => new()
    {
        Id = row.Id,
        BizType = row.BizType,
        OrganizationId = row.OrganizationId,
        OrganizationName = row.OrganizationName,
        ApplicationId = row.ApplicationId,
        ApplicationCode = row.ApplicationCode,
        ApplicationName = row.ApplicationName,
        RuleSchema = ParseJson(row.RuleSchema),
        Priority = row.Priority,
        Enabled = row.Enabled,
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private static JsonElement ParseJson(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static string RawObject(JsonElement value)
    {
        if (value.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null) return "{}";
        if (value.ValueKind != JsonValueKind.Object) throw new UserFriendlyException("Workflow Route Rule 必须是 JSON 对象。");
        return value.EnumerateObject().Any() ? value.GetRawText() : "{}";
    }

    private static bool IsDefaultRule(string ruleSchema) => ruleSchema == "{}";
    private static string Required(string? value, string message) =>
        string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private sealed class WorkflowRouteRow
    {
        public Guid Id { get; set; }
        public string BizType { get; set; } = string.Empty;
        public Guid? OrganizationId { get; set; }
        public string? OrganizationName { get; set; }
        public Guid ApplicationId { get; set; }
        public string ApplicationCode { get; set; } = string.Empty;
        public string ApplicationName { get; set; } = string.Empty;
        public string RuleSchema { get; set; } = "{}";
        public int Priority { get; set; }
        public bool Enabled { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    private sealed class WorkflowRouteResolveRow
    {
        public Guid RouteId { get; set; }
        public Guid ApplicationId { get; set; }
        public string ApplicationCode { get; set; } = string.Empty;
        public string RuleSchema { get; set; } = "{}";
        public int Priority { get; set; }
    }
}

