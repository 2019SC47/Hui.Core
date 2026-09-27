using System.Text.Json;
using Hui.Core.Paging;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowApplicationQuery : PageRequest
{
    public string? BusinessSystemCode { get; set; }
    public string? ApplicationType { get; set; }
    public string? Category { get; set; }
    public bool? Enabled { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowApplicationDto
{
    public Guid Id { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public string ApplicationName { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ApplicationType { get; set; } = string.Empty;
    public string? BizType { get; set; }
    public string? Description { get; set; }
    public bool Enabled { get; set; }
    public Guid? CurrentVersionId { get; set; }
    public int? CurrentVersionNo { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveWorkflowApplicationInput
{
    public Guid? Id { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public string ApplicationName { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ApplicationType { get; set; } = WorkflowApplicationTypes.Dynamic;
    public string? BizType { get; set; }
    public string? Description { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class WorkflowApplicationDraftDto
{
    public Guid ApplicationId { get; set; }
    public int Revision { get; set; }
    public JsonElement DesignerData { get; set; }
    public JsonElement DataSchema { get; set; }
    public JsonElement FormSchema { get; set; }
    public JsonElement UiSchema { get; set; }
    public JsonElement RuleSchema { get; set; }
    public JsonElement FlowSchema { get; set; }
    public JsonElement Settings { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class SaveWorkflowApplicationDraftInput
{
    public int ExpectedRevision { get; set; }
    public JsonElement DesignerData { get; set; }
    public JsonElement DataSchema { get; set; }
    public JsonElement FormSchema { get; set; }
    public JsonElement UiSchema { get; set; }
    public JsonElement RuleSchema { get; set; }
    public JsonElement FlowSchema { get; set; }
    public JsonElement Settings { get; set; }
}

public sealed class PublishWorkflowApplicationInput
{
    public int ExpectedRevision { get; set; }
    public string? ContractVersion { get; set; }
    public string? VersionNote { get; set; }
    public bool AcknowledgeBreakingChanges { get; set; }
}

public sealed class ValidateWorkflowApplicationInput
{
    public int ExpectedRevision { get; set; }
    public string? ContractVersion { get; set; }
}

public sealed class ValidateWorkflowApplicationResult
{
    public int Revision { get; set; }
    public string? ContractVersion { get; set; }
    public string Checksum { get; set; } = string.Empty;
    public WorkflowSchemaCompatibilityDto Compatibility { get; set; } = new();
}

public class WorkflowApplicationVersionDto
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }
    public int VersionNo { get; set; }
    public int SchemaVersion { get; set; }
    public string? ContractVersion { get; set; }
    public string Checksum { get; set; } = string.Empty;
    public string? VersionNote { get; set; }
    public Guid PublishedBy { get; set; }
    public DateTime PublishedAt { get; set; }
}

public sealed class WorkflowApplicationVersionDetailDto : WorkflowApplicationVersionDto
{
    public JsonElement? BusinessContractSnapshot { get; set; }
    public JsonElement DesignerSnapshot { get; set; }
    public JsonElement DataSchema { get; set; }
    public JsonElement FormSchema { get; set; }
    public JsonElement UiSchema { get; set; }
    public JsonElement RuleSchema { get; set; }
    public JsonElement FlowDefinition { get; set; }
    public JsonElement RuntimeDefinition { get; set; }
    public JsonElement Settings { get; set; }
}

public sealed class PublishWorkflowApplicationResult
{
    public Guid VersionId { get; set; }
    public int VersionNo { get; set; }
    public string Checksum { get; set; } = string.Empty;
}

