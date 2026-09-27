using System.Text.Json;
using System.Text.Json.Nodes;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed class WorkflowApplicationRouteResolver(ISqlSugarClient db)
    : IWorkflowApplicationRouteResolver, ITransientDependency
{
    public async Task<ResolveWorkflowApplicationResult> ResolveAsync(ResolveWorkflowApplicationInput input)
    {
        var bizType = input.BizType?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(bizType)) throw new UserFriendlyException("bizType 不能为空。");

        var rows = await db.Queryable<WorkflowApplicationRoute, WorkflowApplication>((route, app) => new object[]
            {
                JoinType.Inner, route.ApplicationId == app.Id
            })
            .Where((route, app) =>
                route.BizType == bizType && route.Enabled && app.Enabled && app.CurrentVersionId != null)
            .WhereIF(input.OrganizationId.HasValue,
                (route, app) => route.OrganizationId == null || route.OrganizationId == input.OrganizationId)
            .WhereIF(!input.OrganizationId.HasValue,
                (route, app) => route.OrganizationId == null)
            .OrderBy((route, app) => route.Priority, OrderByType.Desc)
            .OrderBy((route, app) => route.CreatedAt, OrderByType.Asc)
            .Select((route, app) => new RouteRow
            {
                RouteId = route.Id,
                ApplicationId = app.Id,
                ApplicationVersionId = app.CurrentVersionId!.Value,
                ApplicationCode = app.ApplicationCode,
                RuleSchema = route.RuleSchema,
                Priority = route.Priority
            })
            .ToListAsync();

        var context = BuildContext(input.Context, input.OrganizationId);
        var matches = rows.Where(row =>
        {
            if (row.RuleSchema == "{}") return true;
            var rule = JsonNode.Parse(row.RuleSchema);
            return rule != null && WorkflowRuleRuntimeEvaluator.Evaluate(rule, context);
        }).ToList();

        if (matches.Count == 0)
            throw new UserFriendlyException($"业务类型 {bizType} 没有匹配的 Workflow Route。");
        var highestPriority = matches.Max(x => x.Priority);
        var top = matches.Where(x => x.Priority == highestPriority).ToList();
        if (top.Count != 1)
            throw new UserFriendlyException("Workflow Route 同优先级命中多条，请先修复路由配置。");

        var selected = top[0];
        return new ResolveWorkflowApplicationResult
        {
            RouteId = selected.RouteId,
            ApplicationId = selected.ApplicationId,
            ApplicationVersionId = selected.ApplicationVersionId,
            ApplicationCode = selected.ApplicationCode,
            Priority = selected.Priority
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

    private sealed class RouteRow
    {
        public Guid RouteId { get; set; }
        public Guid ApplicationId { get; set; }
        public Guid ApplicationVersionId { get; set; }
        public string ApplicationCode { get; set; } = string.Empty;
        public string RuleSchema { get; set; } = "{}";
        public int Priority { get; set; }
    }
}

