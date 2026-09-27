using System.Text.Json;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowSchemaCompatibilityService : ITransientDependency
{
    public WorkflowSchemaCompatibilityDto Compare(
        string applicationType,
        string? previousDataSchema,
        string currentDataSchema,
        string? previousContractVersion,
        string? currentContractVersion)
    {
        if (string.IsNullOrWhiteSpace(previousDataSchema) && string.IsNullOrWhiteSpace(previousContractVersion))
            return new WorkflowSchemaCompatibilityDto { HasPublishedVersion = false };

        var changes = new List<WorkflowSchemaChangeDto>();
        if (applicationType == WorkflowApplicationTypes.Dynamic && !string.IsNullOrWhiteSpace(previousDataSchema))
        {
            var previous = ReadFields(previousDataSchema!);
            var current = ReadFields(currentDataSchema);
            foreach (var oldField in previous.Values)
            {
                if (!current.TryGetValue(oldField.Id, out var newField))
                {
                    changes.Add(Breaking("field_removed", oldField.Key, $"已发布字段 {oldField.Key} 被删除。"));
                    continue;
                }

                if (!oldField.Key.Equals(newField.Key, StringComparison.OrdinalIgnoreCase))
                    changes.Add(Breaking("field_key_changed", oldField.Key, $"字段 {oldField.Key} 的 key 改为 {newField.Key}。已发布字段 key 应保持稳定。"));
                if (!oldField.Type.Equals(newField.Type, StringComparison.OrdinalIgnoreCase))
                    changes.Add(Breaking("field_type_changed", newField.Key, $"字段 {newField.Key} 的类型从 {oldField.Type} 改为 {newField.Type}。"));
                if (!oldField.Required && newField.Required)
                    changes.Add(Warning("field_required_added", newField.Key, $"字段 {newField.Key} 从非必填改为必填，请确认新版本数据录入行为。"));
            }

            foreach (var field in current.Values.Where(x => !previous.ContainsKey(x.Id)))
                changes.Add(Info("field_added", field.Key, $"新增字段 {field.Key}。"));
        }

        if (!string.Equals(previousContractVersion, currentContractVersion, StringComparison.OrdinalIgnoreCase) &&
            (!string.IsNullOrWhiteSpace(previousContractVersion) || !string.IsNullOrWhiteSpace(currentContractVersion)))
        {
            changes.Add(Warning(
                "business_contract_changed",
                "contractVersion",
                $"Business Contract 从 {previousContractVersion ?? "<none>"} 变更为 {currentContractVersion ?? "<none>"}。"));
        }

        return new WorkflowSchemaCompatibilityDto
        {
            HasPublishedVersion = true,
            HasBreakingChanges = changes.Any(x => x.Severity == "breaking"),
            Changes = changes
        };
    }

    private static Dictionary<Guid, SchemaField> ReadFields(string json)
    {
        using var document = JsonDocument.Parse(json);
        var result = new Dictionary<Guid, SchemaField>();
        if (!document.RootElement.TryGetProperty("fields", out var fields) || fields.ValueKind != JsonValueKind.Array)
            return result;
        foreach (var field in fields.EnumerateArray()) Collect(field, null, result);
        return result;
    }

    private static void Collect(JsonElement field, string? parentKey, IDictionary<Guid, SchemaField> result)
    {
        if (!field.TryGetProperty("id", out var idElement) ||
            idElement.ValueKind != JsonValueKind.String ||
            !Guid.TryParse(idElement.GetString(), out var id)) return;
        var key = field.TryGetProperty("key", out var keyElement) && keyElement.ValueKind == JsonValueKind.String
            ? keyElement.GetString() ?? string.Empty
            : string.Empty;
        var fullKey = string.IsNullOrWhiteSpace(parentKey) ? key : $"{parentKey}.{key}";
        var type = field.TryGetProperty("type", out var typeElement) && typeElement.ValueKind == JsonValueKind.String
            ? typeElement.GetString() ?? string.Empty
            : string.Empty;
        var required = field.TryGetProperty("required", out var requiredElement) && requiredElement.ValueKind == JsonValueKind.True;
        result[id] = new SchemaField(id, fullKey, type, required);
        if (field.TryGetProperty("children", out var children) && children.ValueKind == JsonValueKind.Array)
            foreach (var child in children.EnumerateArray()) Collect(child, fullKey, result);
    }

    private static WorkflowSchemaChangeDto Breaking(string code, string subject, string message) =>
        Change("breaking", code, subject, message);

    private static WorkflowSchemaChangeDto Warning(string code, string subject, string message) =>
        Change("warning", code, subject, message);

    private static WorkflowSchemaChangeDto Info(string code, string subject, string message) =>
        Change("info", code, subject, message);

    private static WorkflowSchemaChangeDto Change(string severity, string code, string subject, string message) => new()
    {
        Severity = severity,
        Code = code,
        Subject = subject,
        Message = message
    };

    private sealed record SchemaField(Guid Id, string Key, string Type, bool Required);
}

