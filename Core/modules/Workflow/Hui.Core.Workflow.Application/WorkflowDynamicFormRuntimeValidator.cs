using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed class WorkflowDynamicFormRuntimeValidator : ITransientDependency
{
    public WorkflowDynamicFormRuntimeResult Validate(
        string dataSchema,
        string formSchema,
        string ruleSchema,
        JsonElement input,
        Guid? userId = null,
        Guid? organizationId = null,
        Guid? departmentId = null,
        bool validateRequired = true)
    {
        if (input.ValueKind != JsonValueKind.Object)
            throw new UserFriendlyException("动态表单数据必须是 JSON 对象。");

        var fields = ParseFields(dataSchema);
        var fieldMap = Flatten(fields).ToDictionary(x => x.FullKey, StringComparer.OrdinalIgnoreCase);
        var root = NormalizeRoot(input, fields);

        ApplyComputedFields(root, fields, userId, organizationId, departmentId);
        var states = fieldMap.Values.ToDictionary(
            x => x.FullKey,
            x => new RuntimeFieldState(x.Required, true, false),
            StringComparer.OrdinalIgnoreCase);

        ApplyRules(root, ruleSchema, states, userId, organizationId, departmentId);
        ApplyComputedFields(root, fields, userId, organizationId, departmentId);
        if (validateRequired) ValidateRequired(fields, root, states);

        var attachmentGroups = ExtractAttachmentGroups(root, formSchema, fieldMap);
        return new WorkflowDynamicFormRuntimeResult(
            root.ToJsonString(),
            states.OrderBy(x => x.Key, StringComparer.OrdinalIgnoreCase)
                .Select(x => new WorkflowDynamicFieldStateDto
                {
                    FieldKey = x.Key,
                    Required = x.Value.Required,
                    Visible = x.Value.Visible,
                    Disabled = x.Value.Disabled
                }).ToList(),
            attachmentGroups,
            fieldMap.Values.ToDictionary(x => x.Id, x => x.FullKey));
    }

    private static List<RuntimeField> ParseFields(string dataSchema)
    {
        using var document = JsonDocument.Parse(dataSchema);
        if (!document.RootElement.TryGetProperty("fields", out var fieldsElement) ||
            fieldsElement.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("动态表单版本缺少 Data Schema fields。");
        return fieldsElement.EnumerateArray().Select(x => ParseField(x, null)).ToList();
    }

    private static RuntimeField ParseField(JsonElement element, string? parentKey)
    {
        var idText = GetRequiredString(element, "id", "动态表单字段缺少 id。");
        if (!Guid.TryParse(idText, out var id)) throw new UserFriendlyException($"动态表单字段 id 无效：{idText}。");
        var key = GetRequiredString(element, "key", "动态表单字段缺少 key。");
        var type = GetRequiredString(element, "type", $"动态表单字段 {key} 缺少 type。").ToLowerInvariant();
        var fullKey = string.IsNullOrWhiteSpace(parentKey) ? key : $"{parentKey}.{key}";
        var children = new List<RuntimeField>();
        if (element.TryGetProperty("children", out var childElement) && childElement.ValueKind == JsonValueKind.Array)
            children.AddRange(childElement.EnumerateArray().Select(x => ParseField(x, fullKey)));
        JsonNode? computed = null;
        if (element.TryGetProperty("computed", out var computedElement) && computedElement.ValueKind == JsonValueKind.Object)
            computed = JsonNode.Parse(computedElement.GetRawText());
        return new RuntimeField(
            id,
            key,
            fullKey,
            type,
            GetOptionalBool(element, "required"),
            computed,
            children);
    }

    private static IEnumerable<RuntimeField> Flatten(IEnumerable<RuntimeField> fields)
    {
        foreach (var field in fields)
        {
            yield return field;
            foreach (var child in Flatten(field.Children)) yield return child;
        }
    }

    private static JsonObject NormalizeRoot(JsonElement input, IReadOnlyCollection<RuntimeField> fields)
    {
        var known = fields.Select(x => x.Key).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var property in input.EnumerateObject())
            if (!known.Contains(property.Name))
                throw new UserFriendlyException($"动态表单包含未定义字段：{property.Name}。");

        var result = new JsonObject();
        foreach (var field in fields)
        {
            if (field.Computed != null) continue;
            if (!TryGetProperty(input, field.Key, out var value)) continue;
            result[field.Key] = NormalizeValue(field, value);
        }
        return result;
    }

    private static JsonNode? NormalizeValue(RuntimeField field, JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Null) return null;
        switch (field.Type)
        {
            case WorkflowDataTypes.String:
                RequireKind(value, JsonValueKind.String, field.FullKey);
                return JsonValue.Create(value.GetString());
            case WorkflowDataTypes.Number:
            case WorkflowDataTypes.Decimal:
                RequireKind(value, JsonValueKind.Number, field.FullKey);
                return JsonNode.Parse(value.GetRawText());
            case WorkflowDataTypes.Boolean:
                if (value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                    throw new UserFriendlyException($"字段 {field.FullKey} 必须是 boolean。");
                return JsonValue.Create(value.GetBoolean());
            case WorkflowDataTypes.Date:
                RequireKind(value, JsonValueKind.String, field.FullKey);
                if (!DateOnly.TryParse(value.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
                    throw new UserFriendlyException($"字段 {field.FullKey} 不是有效日期。");
                return JsonValue.Create(date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
            case WorkflowDataTypes.DateTime:
                RequireKind(value, JsonValueKind.String, field.FullKey);
                if (!DateTimeOffset.TryParse(value.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var dateTime))
                    throw new UserFriendlyException($"字段 {field.FullKey} 不是有效日期时间。");
                return JsonValue.Create(dateTime.ToString("O", CultureInfo.InvariantCulture));
            case WorkflowDataTypes.Guid:
                RequireKind(value, JsonValueKind.String, field.FullKey);
                if (!Guid.TryParse(value.GetString(), out var id))
                    throw new UserFriendlyException($"字段 {field.FullKey} 不是有效 GUID。");
                return JsonValue.Create(id.ToString());
            case WorkflowDataTypes.Object:
                RequireKind(value, JsonValueKind.Object, field.FullKey);
                return NormalizeObject(field, value);
            case WorkflowDataTypes.Array:
                RequireKind(value, JsonValueKind.Array, field.FullKey);
                return NormalizeArray(field, value);
            default:
                throw new UserFriendlyException($"字段 {field.FullKey} 使用了不支持的数据类型 {field.Type}。");
        }
    }

    private static JsonObject NormalizeObject(RuntimeField field, JsonElement value)
    {
        var known = field.Children.Select(x => x.Key).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var property in value.EnumerateObject())
            if (!known.Contains(property.Name))
                throw new UserFriendlyException($"字段 {field.FullKey} 包含未定义子字段：{property.Name}。");
        var result = new JsonObject();
        foreach (var child in field.Children)
        {
            if (child.Computed != null) continue;
            if (TryGetProperty(value, child.Key, out var childValue)) result[child.Key] = NormalizeValue(child, childValue);
        }
        return result;
    }

    private static JsonArray NormalizeArray(RuntimeField field, JsonElement value)
    {
        var result = new JsonArray();
        foreach (var item in value.EnumerateArray())
        {
            if (field.Children.Count == 0)
            {
                result.Add(JsonNode.Parse(item.GetRawText()));
                continue;
            }
            if (item.ValueKind != JsonValueKind.Object)
                throw new UserFriendlyException($"字段 {field.FullKey} 的数组元素必须是对象。");
            var container = new RuntimeField(field.Id, field.Key, field.FullKey, WorkflowDataTypes.Object, false, null, field.Children);
            result.Add(NormalizeObject(container, item));
        }
        return result;
    }

    private static void ApplyComputedFields(
        JsonObject root,
        IReadOnlyCollection<RuntimeField> fields,
        Guid? userId,
        Guid? organizationId,
        Guid? departmentId)
    {
        var computed = fields.Where(x => x.Computed != null).ToDictionary(x => x.Key, StringComparer.OrdinalIgnoreCase);
        var done = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var active = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var field in computed.Values) Compute(field);
        return;

        void Compute(RuntimeField field)
        {
            if (done.Contains(field.Key)) return;
            if (!active.Add(field.Key)) throw new UserFriendlyException($"计算字段存在循环依赖：{field.Key}。");
            foreach (var dependency in GetValueReferences(field.Computed!))
            {
                if (!dependency.StartsWith("form.", StringComparison.OrdinalIgnoreCase)) continue;
                var topKey = dependency[5..].Split('.')[0];
                if (computed.TryGetValue(topKey, out var dependencyField)) Compute(dependencyField);
            }
            var context = BuildFormContext(root, userId, organizationId, departmentId);
            var value = WorkflowValueRuntimeEvaluator.Evaluate(field.Computed!, context);
            if (value == null)
            {
                root[field.Key] = null;
            }
            else
            {
                using var document = JsonDocument.Parse(value.ToJsonString());
                root[field.Key] = NormalizeValue(field, document.RootElement);
            }
            active.Remove(field.Key);
            done.Add(field.Key);
        }
    }

    private static IEnumerable<string> GetValueReferences(JsonNode node)
    {
        if (node is JsonObject obj)
        {
            if (string.Equals(obj["type"]?.GetValue<string>(), WorkflowValueExpressionTypes.Ref, StringComparison.OrdinalIgnoreCase) &&
                obj["ref"]?.GetValue<string>() is { Length: > 0 } reference)
                yield return reference;
            foreach (var child in obj) if (child.Value != null)
                foreach (var nestedReference in GetValueReferences(child.Value)) yield return nestedReference;
        }
        else if (node is JsonArray array)
        {
            foreach (var child in array) if (child != null)
                foreach (var reference in GetValueReferences(child)) yield return reference;
        }
    }

    private static void ApplyRules(
        JsonObject root,
        string ruleSchema,
        IDictionary<string, RuntimeFieldState> states,
        Guid? userId,
        Guid? organizationId,
        Guid? departmentId)
    {
        using var document = JsonDocument.Parse(ruleSchema);
        if (!document.RootElement.TryGetProperty("rules", out var rules) || rules.ValueKind != JsonValueKind.Array) return;

        var context = BuildFormContext(root, userId, organizationId, departmentId);
        foreach (var rule in rules.EnumerateArray())
        {
            if (!rule.TryGetProperty("when", out var when) || when.ValueKind != JsonValueKind.Object) continue;
            var node = JsonNode.Parse(when.GetRawText());
            if (node == null || !WorkflowRuleRuntimeEvaluator.Evaluate(node, context)) continue;
            if (!rule.TryGetProperty("actions", out var actions) || actions.ValueKind != JsonValueKind.Array) continue;
            foreach (var action in actions.EnumerateArray()) ApplyRuleAction(root, action, states);
        }
    }

    private static void ApplyRuleAction(
        JsonObject root,
        JsonElement action,
        IDictionary<string, RuntimeFieldState> states)
    {
        var type = GetRequiredString(action, "type", "表单规则 action 缺少 type。");
        var target = GetRequiredString(action, "target", "表单规则 action 缺少 target。");
        if (!states.TryGetValue(target, out var state)) return;
        if (type.Equals(WorkflowFormRuleActionTypes.ClearValue, StringComparison.OrdinalIgnoreCase))
        {
            ClearPath(root, target.Split('.'));
            return;
        }
        if (!action.TryGetProperty("value", out var value) || value.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) return;
        var flag = value.GetBoolean();
        if (type.Equals(WorkflowFormRuleActionTypes.SetRequired, StringComparison.OrdinalIgnoreCase)) state.Required = flag;
        else if (type.Equals(WorkflowFormRuleActionTypes.SetVisible, StringComparison.OrdinalIgnoreCase)) state.Visible = flag;
        else if (type.Equals(WorkflowFormRuleActionTypes.SetDisabled, StringComparison.OrdinalIgnoreCase)) state.Disabled = flag;
    }

    private static void ValidateRequired(
        IReadOnlyCollection<RuntimeField> fields,
        JsonObject root,
        IReadOnlyDictionary<string, RuntimeFieldState> states)
    {
        foreach (var field in fields) ValidateRequiredField(field, root, states);
    }

    private static void ValidateRequiredField(
        RuntimeField field,
        JsonObject container,
        IReadOnlyDictionary<string, RuntimeFieldState> states)
    {
        container.TryGetPropertyValue(field.Key, out var value);
        if (states.TryGetValue(field.FullKey, out var state) && state.Required && IsEmpty(value))
            throw new UserFriendlyException($"字段 {field.FullKey} 不能为空。");
        if (value == null || field.Children.Count == 0) return;
        if (value is JsonObject obj)
        {
            foreach (var child in field.Children) ValidateRequiredField(child, obj, states);
        }
        else if (value is JsonArray array)
        {
            foreach (var item in array.OfType<JsonObject>())
                foreach (var child in field.Children) ValidateRequiredField(child, item, states);
        }
    }

    private static Dictionary<Guid, IReadOnlyCollection<Guid>> ExtractAttachmentGroups(
        JsonObject root,
        string formSchema,
        IReadOnlyDictionary<string, RuntimeField> fieldMap)
    {
        using var document = JsonDocument.Parse(formSchema);
        var result = new Dictionary<Guid, IReadOnlyCollection<Guid>>();
        if (!document.RootElement.TryGetProperty("components", out var components) || components.ValueKind != JsonValueKind.Array)
            return result;
        foreach (var component in components.EnumerateArray())
        {
            var type = component.TryGetProperty("type", out var typeElement) ? typeElement.GetString() : null;
            if (type is not ("attachment" or "image")) continue;
            var fieldKey = GetRequiredString(component, "fieldKey", "附件控件缺少 fieldKey。");
            if (!fieldMap.TryGetValue(fieldKey, out var field)) continue;
            var ids = ResolveNodes(root, fieldKey)
                .SelectMany(ExtractGuidValues)
                .Distinct()
                .ToList();
            result[field.Id] = ids;
        }
        return result;
    }

    private static IEnumerable<Guid> ExtractGuidValues(JsonNode? node)
    {
        if (node is JsonArray array)
        {
            foreach (var child in array)
                foreach (var nestedId in ExtractGuidValues(child)) yield return nestedId;
            yield break;
        }
        if (node is JsonValue value && value.TryGetValue<string>(out var text) && Guid.TryParse(text, out var parsedId))
        {
            yield return parsedId;
            yield break;
        }
        if (node != null) throw new UserFriendlyException("附件字段只允许提交 fileId 或 fileId 数组。");
    }

    private static IEnumerable<JsonNode?> ResolveNodes(JsonNode root, string path)
    {
        var current = new List<JsonNode?> { root };
        foreach (var segment in path.Split('.', StringSplitOptions.RemoveEmptyEntries))
        {
            var next = new List<JsonNode?>();
            foreach (var node in current)
            {
                if (node is JsonObject obj && obj.TryGetPropertyValue(segment, out var objectValue)) next.Add(objectValue);
                else if (node is JsonArray array)
                    foreach (var item in array.OfType<JsonObject>())
                        if (item.TryGetPropertyValue(segment, out var arrayValue)) next.Add(arrayValue);
            }
            current = next;
        }
        return current;
    }

    private static void ClearPath(JsonNode node, IReadOnlyList<string> segments, int index = 0)
    {
        if (index >= segments.Count) return;
        if (node is JsonObject obj)
        {
            if (index == segments.Count - 1)
            {
                obj.Remove(segments[index]);
                return;
            }
            if (obj.TryGetPropertyValue(segments[index], out var child) && child != null)
                ClearPath(child, segments, index + 1);
        }
        else if (node is JsonArray array)
        {
            foreach (var item in array) if (item != null) ClearPath(item, segments, index);
        }
    }

    private static JsonElement BuildFormContext(
        JsonObject root,
        Guid? userId,
        Guid? organizationId,
        Guid? departmentId)
    {
        var starter = new JsonObject();
        if (userId.HasValue) starter["userId"] = userId.Value.ToString();
        if (organizationId.HasValue) starter["organizationId"] = organizationId.Value.ToString();
        if (departmentId.HasValue) starter["departmentId"] = departmentId.Value.ToString();
        var context = new JsonObject
        {
            ["form"] = root.DeepClone(),
            ["starter"] = starter,
            ["system"] = new JsonObject
            {
                ["currentDate"] = DateTime.UtcNow.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ["currentDateTime"] = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture)
            }
        };
        using var document = JsonDocument.Parse(context.ToJsonString());
        return document.RootElement.Clone();
    }

    private static bool IsEmpty(JsonNode? node) => node == null ||
        (node is JsonValue value && value.TryGetValue<string>(out var text) && string.IsNullOrWhiteSpace(text)) ||
        (node is JsonArray array && array.Count == 0);

    private static void RequireKind(JsonElement value, JsonValueKind expected, string fieldKey)
    {
        if (value.ValueKind != expected)
            throw new UserFriendlyException($"字段 {fieldKey} 的数据类型不正确。");
    }

    private static bool TryGetProperty(JsonElement element, string name, out JsonElement value)
    {
        foreach (var property in element.EnumerateObject())
        {
            if (!property.Name.Equals(name, StringComparison.OrdinalIgnoreCase)) continue;
            value = property.Value;
            return true;
        }
        value = default;
        return false;
    }

    private static string GetRequiredString(JsonElement element, string name, string message) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(value.GetString())
            ? value.GetString()!.Trim()
            : throw new UserFriendlyException(message);

    private static bool GetOptionalBool(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;

    private sealed record RuntimeField(
        Guid Id,
        string Key,
        string FullKey,
        string Type,
        bool Required,
        JsonNode? Computed,
        List<RuntimeField> Children);

    private sealed class RuntimeFieldState(bool required, bool visible, bool disabled)
    {
        public bool Required { get; set; } = required;
        public bool Visible { get; set; } = visible;
        public bool Disabled { get; set; } = disabled;
    }
}

public sealed record WorkflowDynamicFormRuntimeResult(
    string DataJson,
    IReadOnlyList<WorkflowDynamicFieldStateDto> FieldStates,
    IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> AttachmentGroups,
    IReadOnlyDictionary<Guid, string> FieldKeysById);

