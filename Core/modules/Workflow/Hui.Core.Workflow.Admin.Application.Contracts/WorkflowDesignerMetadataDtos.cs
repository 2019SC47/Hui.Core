namespace Hui.Core.Workflow.Admin;

public sealed record WorkflowUserReferenceDto(Guid Id, string? Name, short? State);

public sealed class WorkflowDesignerMetadataDto
{
    public IReadOnlyList<string> DataTypes { get; set; } = [];
    public IReadOnlyList<WorkflowFormControlDefinition> Controls { get; set; } = [];
    public IReadOnlyList<string> UiLayoutTypes { get; set; } = [];
    public IReadOnlyList<string> RuleOperators { get; set; } = [];
    public IReadOnlyList<string> RuleReferencePrefixes { get; set; } = [];
    public IReadOnlyList<string> RuleActionTypes { get; set; } = [];
    public IReadOnlyList<string> ValueExpressionTypes { get; set; } = [];
    public IReadOnlyList<string> ValueBinaryOperators { get; set; } = [];
    public IReadOnlyList<string> ValueFunctions { get; set; } = [];
    public IReadOnlyList<WorkflowDataSourceDefinition> DataSources { get; set; } = [];
}

