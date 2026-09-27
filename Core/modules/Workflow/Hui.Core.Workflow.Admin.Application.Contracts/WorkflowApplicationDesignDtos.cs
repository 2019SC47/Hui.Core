using System.Text.Json;
using Hui.Core.Paging;

namespace Hui.Core.Workflow.Admin;

public sealed class PreviewWorkflowApplicationInput
{
    public int ExpectedRevision { get; set; }
    public string? ContractVersion { get; set; }
    public JsonElement Data { get; set; }
    public JsonElement Context { get; set; }
}

public sealed class WorkflowPreviewFieldStateDto
{
    public string FieldKey { get; set; } = string.Empty;
    public bool Visible { get; set; } = true;
    public bool Required { get; set; }
    public bool Disabled { get; set; }
    public bool ClearValue { get; set; }
}

public sealed class WorkflowApplicationPreviewDto
{
    public int Revision { get; set; }
    public string? ContractVersion { get; set; }
    public string Checksum { get; set; } = string.Empty;
    public JsonElement DataSchema { get; set; }
    public JsonElement FormSchema { get; set; }
    public JsonElement UiSchema { get; set; }
    public JsonElement RuleSchema { get; set; }
    public JsonElement FlowSchema { get; set; }
    public IReadOnlyList<WorkflowPreviewFieldStateDto> FieldStates { get; set; } = [];
    public WorkflowSchemaCompatibilityDto Compatibility { get; set; } = new();
}

public sealed class WorkflowSchemaCompatibilityDto
{
    public bool HasPublishedVersion { get; set; }
    public bool HasBreakingChanges { get; set; }
    public IReadOnlyList<WorkflowSchemaChangeDto> Changes { get; set; } = [];
}

public sealed class WorkflowSchemaChangeDto
{
    public string Severity { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public sealed class WorkflowRouteQuery : PageRequest
{
    public string? BizType { get; set; }
    public Guid? OrganizationId { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class WorkflowRouteDto
{
    public Guid Id { get; set; }
    public string BizType { get; set; } = string.Empty;
    public Guid? OrganizationId { get; set; }
    public string? OrganizationName { get; set; }
    public Guid ApplicationId { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public string ApplicationName { get; set; } = string.Empty;
    public JsonElement RuleSchema { get; set; }
    public int Priority { get; set; }
    public bool Enabled { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveWorkflowRouteInput
{
    public Guid? Id { get; set; }
    public string BizType { get; set; } = string.Empty;
    public Guid? OrganizationId { get; set; }
    public Guid ApplicationId { get; set; }
    public JsonElement RuleSchema { get; set; }
    public int Priority { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ResolveWorkflowRoutePreviewInput
{
    public string BizType { get; set; } = string.Empty;
    public Guid? OrganizationId { get; set; }
    public JsonElement Context { get; set; }
}

public sealed class WorkflowRouteCandidateDto
{
    public Guid RouteId { get; set; }
    public Guid ApplicationId { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public int Priority { get; set; }
    public bool Matched { get; set; }
}

public sealed class ResolveWorkflowRoutePreviewResult
{
    public Guid? SelectedRouteId { get; set; }
    public Guid? SelectedApplicationId { get; set; }
    public IReadOnlyList<WorkflowRouteCandidateDto> Candidates { get; set; } = [];
}

public sealed class WorkflowVersionDiffDto
{
    public Guid FromVersionId { get; set; }
    public int FromVersionNo { get; set; }
    public Guid ToVersionId { get; set; }
    public int ToVersionNo { get; set; }
    public IReadOnlyList<WorkflowVersionDiffChangeDto> Changes { get; set; } = [];
}

public sealed class WorkflowVersionDiffChangeDto
{
    public string Domain { get; set; } = string.Empty;
    public string ChangeType { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public string Severity { get; set; } = "info";
    public string Description { get; set; } = string.Empty;
}

