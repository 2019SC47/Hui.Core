namespace Hui.Core.Workflow;

public sealed class WorkflowDataSourceDefinition
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Shape { get; set; } = WorkflowDataSourceShapes.List;
    public bool SupportsSearch { get; set; }
    public bool SupportsPaging { get; set; }
    public string ValueType { get; set; } = WorkflowDataTypes.String;
    public string? Description { get; set; }
}

public sealed class WorkflowDataSourceQuery
{
    public string? Keyword { get; set; }
    public string? ParentValue { get; set; }
    public int PageIndex { get; set; } = 1;
    public int PageSize { get; set; } = 50;
    public Dictionary<string, string?> Parameters { get; set; } = [];
}

public sealed class WorkflowDataSourceContext
{
    public Guid UserId { get; set; }
    public Guid? OrganizationId { get; set; }
}

public sealed class WorkflowDataSourceItem
{
    public string Value { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string? ParentValue { get; set; }
    public bool Disabled { get; set; }
    public Dictionary<string, object?> Extra { get; set; } = [];
}

public interface IWorkflowDataSourceProvider
{
    IReadOnlyList<WorkflowDataSourceDefinition> GetDefinitions();
    bool CanHandle(string code);
    Task<IReadOnlyList<WorkflowDataSourceItem>> QueryAsync(
        string code,
        WorkflowDataSourceQuery query,
        WorkflowDataSourceContext context,
        CancellationToken cancellationToken = default);
}

public static class WorkflowDataSourceShapes
{
    public const string List = "list";
    public const string Tree = "tree";
}

