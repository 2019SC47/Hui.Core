using System.Text.Json.Nodes;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowVersionDiffService(
    ISqlSugarClient db,
    WorkflowSchemaCompatibilityService compatibilityService) : ITransientDependency
{
    public async Task<WorkflowVersionDiffDto> GetDiffAsync(
        Guid applicationId,
        Guid fromVersionId,
        Guid toVersionId)
    {
        if (fromVersionId == toVersionId) throw new UserFriendlyException("请选择两个不同的 Workflow Version。");
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == applicationId).FirstAsync();
        if (application == null) throw new UserFriendlyException("Workflow Application 不存在。");

        var ids = new[] { fromVersionId, toVersionId };
        var versions = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.ApplicationId == applicationId && ids.Contains(x.Id))
            .ToListAsync();
        if (versions.Count != 2) throw new UserFriendlyException("Workflow Version 不存在或不属于当前应用。");
        var from = versions.First(x => x.Id == fromVersionId);
        var to = versions.First(x => x.Id == toVersionId);

        var changes = new List<WorkflowVersionDiffChangeDto>();
        var compatibility = compatibilityService.Compare(
            application.ApplicationType,
            from.DataSchema,
            to.DataSchema,
            from.ContractVersion,
            to.ContractVersion);
        changes.AddRange(compatibility.Changes.Select(x => new WorkflowVersionDiffChangeDto
        {
            Domain = "data",
            ChangeType = x.Code,
            Key = x.Subject,
            Severity = x.Severity,
            Description = x.Message
        }));

        CompareCollection(from.FlowDefinition, to.FlowDefinition, "nodes", "key", "flow-node", changes);
        CompareCollection(from.FlowDefinition, to.FlowDefinition, "edges", "key", "flow-edge", changes);
        CompareCollection(from.FormSchema, to.FormSchema, "components", "id", "form-component", changes);
        CompareCollection(from.RuleSchema, to.RuleSchema, "rules", "id", "rule", changes);
        CompareObject(from.UiSchema, to.UiSchema, "ui", "layout", changes);
        CompareObject(from.Settings, to.Settings, "settings", "settings", changes);
        CompareObject(
            string.IsNullOrWhiteSpace(from.BusinessContractSnapshot) ? "{}" : from.BusinessContractSnapshot!,
            string.IsNullOrWhiteSpace(to.BusinessContractSnapshot) ? "{}" : to.BusinessContractSnapshot!,
            "business-contract",
            "contract",
            changes);

        return new WorkflowVersionDiffDto
        {
            FromVersionId = from.Id,
            FromVersionNo = from.VersionNo,
            ToVersionId = to.Id,
            ToVersionNo = to.VersionNo,
            Changes = changes
        };
    }

    private static void CompareCollection(
        string fromJson,
        string toJson,
        string propertyName,
        string keyProperty,
        string domain,
        ICollection<WorkflowVersionDiffChangeDto> output)
    {
        var from = ReadCollection(fromJson, propertyName, keyProperty);
        var to = ReadCollection(toJson, propertyName, keyProperty);
        foreach (var item in from)
        {
            if (!to.TryGetValue(item.Key, out var target))
            {
                output.Add(Change(domain, "removed", item.Key, "warning", $"{domain} {item.Key} 被删除。"));
                continue;
            }
            if (!JsonNode.DeepEquals(item.Value, target))
                output.Add(Change(domain, "changed", item.Key, "info", $"{domain} {item.Key} 配置发生变化。"));
        }
        foreach (var item in to.Where(x => !from.ContainsKey(x.Key)))
            output.Add(Change(domain, "added", item.Key, "info", $"新增 {domain} {item.Key}。"));
    }

    private static Dictionary<string, JsonNode> ReadCollection(string json, string propertyName, string keyProperty)
    {
        var root = JsonNode.Parse(json) as JsonObject;
        var result = new Dictionary<string, JsonNode>(StringComparer.OrdinalIgnoreCase);
        if (root?[propertyName] is not JsonArray array) return result;
        foreach (var node in array.OfType<JsonObject>())
        {
            var key = node[keyProperty]?.GetValue<string>()?.Trim();
            if (!string.IsNullOrWhiteSpace(key)) result[key] = node.DeepClone();
        }
        return result;
    }

    private static void CompareObject(
        string fromJson,
        string toJson,
        string domain,
        string key,
        ICollection<WorkflowVersionDiffChangeDto> output)
    {
        if (!JsonNode.DeepEquals(JsonNode.Parse(fromJson), JsonNode.Parse(toJson)))
            output.Add(Change(domain, "changed", key, "info", $"{domain} 配置发生变化。"));
    }

    private static WorkflowVersionDiffChangeDto Change(
        string domain,
        string changeType,
        string key,
        string severity,
        string description) => new()
    {
        Domain = domain,
        ChangeType = changeType,
        Key = key,
        Severity = severity,
        Description = description
    };
}
