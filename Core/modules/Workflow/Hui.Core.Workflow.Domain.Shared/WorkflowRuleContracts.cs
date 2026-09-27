using System.Text.Json;

namespace Hui.Core.Workflow;

public sealed class WorkflowRuleExpression
{
    public string Type { get; set; } = WorkflowRuleExpressionTypes.Condition;
    public string? Logic { get; set; }
    public string? Left { get; set; }
    public string? Operator { get; set; }
    public WorkflowRuleOperand? Right { get; set; }
    public List<WorkflowRuleExpression> Children { get; set; } = [];
}

public sealed class WorkflowRuleOperand
{
    public string Type { get; set; } = WorkflowRuleOperandTypes.Literal;
    public string? Ref { get; set; }
    public JsonElement? Value { get; set; }
}

public static class WorkflowRuleExpressionTypes
{
    public const string Condition = "condition";
    public const string Group = "group";
    public const string Not = "not";
    public const string Always = "always";
}

public static class WorkflowRuleOperandTypes
{
    public const string Literal = "literal";
    public const string Ref = "ref";
}

public static class WorkflowRuleOperators
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "eq", "ne", "gt", "gte", "lt", "lte",
        "in", "notIn", "contains", "notContains",
        "isEmpty", "isNotEmpty", "between"
    };
}

public static class WorkflowRuleReferencePrefixes
{
    public static readonly IReadOnlyList<string> All =
    [
        "form.",
        "starter.",
        "start.",
        "business.",
        "process.",
        "system."
    ];
}

public static class WorkflowFormRuleActionTypes
{
    public const string SetVisible = "setVisible";
    public const string SetRequired = "setRequired";
    public const string SetDisabled = "setDisabled";
    public const string ClearValue = "clearValue";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        SetVisible, SetRequired, SetDisabled, ClearValue
    };
}

