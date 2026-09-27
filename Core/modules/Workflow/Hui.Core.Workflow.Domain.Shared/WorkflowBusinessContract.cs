namespace Hui.Core.Workflow;

public sealed class WorkflowBusinessContract
{
    public string BizType { get; set; } = string.Empty;
    public string ContractVersion { get; set; } = "1";
    public List<WorkflowBusinessFieldContract> Fields { get; set; } = [];
    public List<WorkflowBusinessVariableContract> Variables { get; set; } = [];
    public List<WorkflowBusinessActionContract> Actions { get; set; } = [];
    public List<WorkflowBusinessSummaryFieldContract> SummaryFields { get; set; } = [];
}

public sealed class WorkflowBusinessFieldContract
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string DataType { get; set; } = WorkflowDataTypes.String;
    public bool Collection { get; set; }
    public bool ConfigurablePermission { get; set; } = true;
    public bool TaskEditable { get; set; } = true;
    public bool ConcurrencySafe { get; set; }
    public string? Description { get; set; }
}

public sealed class WorkflowBusinessVariableContract
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string DataType { get; set; } = WorkflowDataTypes.String;
    public bool Dynamic { get; set; }
    public string? Description { get; set; }
}

public sealed class WorkflowBusinessActionContract
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public sealed class WorkflowBusinessSummaryFieldContract
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}

public interface IWorkflowBusinessContractProvider
{
    bool CanHandle(string bizType);
    WorkflowBusinessContract GetContract(string bizType);
}

public static class WorkflowDataTypes
{
    public const string String = "string";
    public const string Number = "number";
    public const string Decimal = "decimal";
    public const string Boolean = "boolean";
    public const string Date = "date";
    public const string DateTime = "datetime";
    public const string Guid = "guid";
    public const string Object = "object";
    public const string Array = "array";

    public static readonly IReadOnlyList<string> All =
    [
        String, Number, Decimal, Boolean, Date, DateTime, Guid, Object, Array
    ];
}

