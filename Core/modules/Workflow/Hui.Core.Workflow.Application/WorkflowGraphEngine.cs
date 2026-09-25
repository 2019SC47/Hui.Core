using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed partial class WorkflowGraphEngine : ITransientDependency
{
    public WorkflowGraphStep FindFirstStep(string graphJson, IReadOnlyDictionary<string, JsonElement> variables) =>
        FindNextStep(graphJson, null, variables);

    public WorkflowGraphStep FindNextStep(
        string graphJson,
        string? currentNodeId,
        IReadOnlyDictionary<string, JsonElement> variables)
    {
        using var document = JsonDocument.Parse(graphJson);
        var root = document.RootElement;
        if (!root.TryGetProperty("nodes", out var nodesElement) || nodesElement.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("流程图缺少节点数据。");
        if (!root.TryGetProperty("edges", out var edgesElement) || edgesElement.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("流程图缺少连线数据。");

        var nodes = nodesElement.EnumerateArray()
            .Where(x => x.TryGetProperty("id", out _))
            .ToDictionary(x => x.GetProperty("id").GetString()!, x => x.Clone());
        var edges = edgesElement.EnumerateArray().Select(x => x.Clone()).ToList();

        string nodeId;
        if (string.IsNullOrWhiteSpace(currentNodeId))
        {
            var startNode = nodes.Values.FirstOrDefault(IsStartNode);
            nodeId = startNode.ValueKind == JsonValueKind.Object && startNode.TryGetProperty("id", out var startId)
                ? startId.GetString() ?? string.Empty
                : string.Empty;
            if (string.IsNullOrWhiteSpace(nodeId))
                throw new UserFriendlyException("流程图缺少发起节点。");
        }
        else
        {
            nodeId = currentNodeId;
        }

        for (var i = 0; i < 100; i++)
        {
            if (!nodes.TryGetValue(nodeId, out var currentNode))
                throw new UserFriendlyException("流程图节点不存在。");
            if (IsEndNode(currentNode)) return WorkflowGraphStep.End();

            var outgoing = edges
                .Where(x => GetString(x, "sourceNodeId") == nodeId)
                .ToList();
            if (outgoing.Count == 0)
                throw new UserFriendlyException($"流程节点“{GetNodeText(currentNode)}”没有后续连线。");

            var edge = SelectEdge(outgoing, variables);
            if (edge == null)
                throw new UserFriendlyException($"流程节点“{GetNodeText(currentNode)}”没有命中的条件分支。");

            nodeId = GetString(edge.Value, "targetNodeId") ?? string.Empty;
            if (!nodes.TryGetValue(nodeId, out var nextNode))
                throw new UserFriendlyException("流程连线指向了不存在的节点。");
            if (IsEndNode(nextNode)) return WorkflowGraphStep.End();
            if (!IsApprovalNode(nextNode)) continue;

            var properties = GetProperties(nextNode);
            var assigneeType = GetString(properties, "assigneeType")?.Trim().ToLowerInvariant();
            var assigneeId = assigneeType switch
            {
                WorkflowAssigneeTypes.User => GetString(properties, "userId") ?? GetString(properties, "assigneeId"),
                WorkflowAssigneeTypes.Role => GetString(properties, "roleId") ?? GetString(properties, "assigneeId"),
                _ => null
            };

            if (string.IsNullOrWhiteSpace(assigneeType) || string.IsNullOrWhiteSpace(assigneeId))
                throw new UserFriendlyException($"审批节点“{GetNodeText(nextNode)}”未配置有效审批人。");
            if (assigneeType is not (WorkflowAssigneeTypes.User or WorkflowAssigneeTypes.Role))
                throw new UserFriendlyException($"审批节点“{GetNodeText(nextNode)}”暂不支持审批人类型 {assigneeType}。");

            var fieldPermissions = properties.ValueKind == JsonValueKind.Object &&
                                   properties.TryGetProperty("fieldPermissions", out var permissionElement)
                ? permissionElement.GetRawText()
                : null;
            return new WorkflowGraphStep(
                false,
                nodeId,
                GetNodeText(nextNode),
                assigneeType,
                assigneeId.Trim(),
                fieldPermissions);
        }

        throw new UserFriendlyException("流程图存在循环或无法结束的路径。");
    }

    private static JsonElement? SelectEdge(
        List<JsonElement> edges,
        IReadOnlyDictionary<string, JsonElement> variables)
    {
        JsonElement? defaultEdge = null;
        foreach (var edge in edges)
        {
            var properties = GetProperties(edge);
            if (GetBool(properties, "isDefault")) defaultEdge = edge;
            var expression = GetString(properties, "conditionExpr");
            if (string.IsNullOrWhiteSpace(expression)) continue;
            if (Evaluate(expression, variables)) return edge;
        }

        if (defaultEdge.HasValue) return defaultEdge;
        var plainEdge = edges.FirstOrDefault(x => string.IsNullOrWhiteSpace(GetString(GetProperties(x), "conditionExpr")));
        return plainEdge.ValueKind == JsonValueKind.Undefined ? null : plainEdge;
    }

    private static bool Evaluate(string expression, IReadOnlyDictionary<string, JsonElement> variables)
    {
        var match = ConditionRegex().Match(expression);
        if (!match.Success) return false;
        if (!variables.TryGetValue(match.Groups[1].Value, out var left)) return false;

        var op = match.Groups[2].Value;
        var rightText = match.Groups[3].Value.Trim().Trim('"', '\'');

        if (TryNumber(left, out var leftNumber) &&
            decimal.TryParse(rightText, NumberStyles.Any, CultureInfo.InvariantCulture, out var rightNumber))
        {
            return op switch
            {
                ">" => leftNumber > rightNumber,
                ">=" => leftNumber >= rightNumber,
                "<" => leftNumber < rightNumber,
                "<=" => leftNumber <= rightNumber,
                "==" => leftNumber == rightNumber,
                "!=" => leftNumber != rightNumber,
                _ => false
            };
        }

        var leftText = left.ValueKind == JsonValueKind.String ? left.GetString() ?? string.Empty : left.ToString();
        return op switch
        {
            "==" => string.Equals(leftText, rightText, StringComparison.OrdinalIgnoreCase),
            "!=" => !string.Equals(leftText, rightText, StringComparison.OrdinalIgnoreCase),
            _ => false
        };
    }

    private static bool TryNumber(JsonElement value, out decimal number)
    {
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out number)) return true;
        return decimal.TryParse(value.ToString(), NumberStyles.Any, CultureInfo.InvariantCulture, out number);
    }

    private static bool IsStartNode(JsonElement node) => GetString(GetProperties(node), "nodeRole") == "start";
    private static bool IsEndNode(JsonElement node) => GetString(GetProperties(node), "nodeRole") == "end";
    private static bool IsApprovalNode(JsonElement node)
    {
        var properties = GetProperties(node);
        return properties.ValueKind == JsonValueKind.Object &&
               (properties.TryGetProperty("approveMode", out _) || properties.TryGetProperty("allowReject", out _));
    }

    private static JsonElement GetProperties(JsonElement element) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty("properties", out var properties)
            ? properties
            : default;

    private static string GetNodeText(JsonElement node)
    {
        if (!node.TryGetProperty("text", out var text)) return GetString(node, "id") ?? string.Empty;
        if (text.ValueKind == JsonValueKind.String) return text.GetString() ?? string.Empty;
        if (text.ValueKind == JsonValueKind.Object && text.TryGetProperty("value", out var value)) return value.GetString() ?? string.Empty;
        return GetString(node, "id") ?? string.Empty;
    }

    private static string? GetString(JsonElement element, string propertyName) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(propertyName, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static bool GetBool(JsonElement element, string propertyName) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(propertyName, out var value) && value.ValueKind == JsonValueKind.True;

    [GeneratedRegex(@"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*(>=|<=|==|!=|>|<)\s*(.+?)\s*$")]
    private static partial Regex ConditionRegex();
}

public sealed record WorkflowGraphStep(
    bool Ended,
    string? NodeId,
    string? NodeName,
    string? AssigneeType,
    string? AssigneeId,
    string? FieldPermissions)
{
    public static WorkflowGraphStep End() => new(true, null, null, null, null, null);
}
