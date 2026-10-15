using System.Text.Json;
using Hui.Core.Paging;

namespace Hui.Core.Workflow;

public sealed class WorkflowDynamicFormContextDto
{
    public Guid ApplicationId { get; set; }
    public Guid ApplicationVersionId { get; set; }
    public int VersionNo { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public string ApplicationName { get; set; } = string.Empty;
    public JsonElement DataSchema { get; set; }
    public JsonElement FormSchema { get; set; }
    public JsonElement UiSchema { get; set; }
    public JsonElement RuleSchema { get; set; }
    public JsonElement Settings { get; set; }
}

public sealed class WorkflowDynamicFormApplicationQuery : PageRequest
{
    public string? BusinessSystemCode { get; set; }
    public string? Category { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowDynamicFormApplicationDto
{
    public Guid Id { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public string ApplicationName { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int VersionNo { get; set; }
}

public sealed class ValidateWorkflowDynamicFormInput
{
    public JsonElement Data { get; set; }
    public bool ValidateRequired { get; set; } = true;
}

public sealed class ValidateWorkflowDynamicFormResult
{
    public JsonElement Data { get; set; }
    public IReadOnlyList<WorkflowDynamicFieldStateDto> FieldStates { get; set; } = [];
}

public sealed class WorkflowDynamicFieldStateDto
{
    public string FieldKey { get; set; } = string.Empty;
    public bool Required { get; set; }
    public bool Visible { get; set; } = true;
    public bool Disabled { get; set; }
}

public sealed class SaveWorkflowFormRecordInput
{
    public Guid? Id { get; set; }
    public int ExpectedRevision { get; set; }
    public JsonElement Data { get; set; }
}

public sealed class SubmitWorkflowFormRecordInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class ResubmitWorkflowFormRecordInput
{
    public int ExpectedRevision { get; set; }
}

public sealed class WorkflowFormRecordQuery : PageRequest
{
    public string? BusinessSystemCode { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowFormRecordListItemDto
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public string ApplicationName { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public int VersionNo { get; set; }
    public int Revision { get; set; }
    public bool IsReturned { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class CancelWorkflowFormRecordInput
{
    public int ExpectedRevision { get; set; }
}

public sealed class WorkflowFormRecordDto
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }
    public Guid ApplicationVersionId { get; set; }
    public int VersionNo { get; set; }
    public string ApplicationName { get; set; } = string.Empty;
    public Guid OwnerUserId { get; set; }
    public Guid? OrganizationId { get; set; }
    public Guid? DepartmentId { get; set; }
    public string Status { get; set; } = string.Empty;
    public JsonElement Data { get; set; }
    public int Revision { get; set; }
    public Guid? WorkflowInstanceId { get; set; }
    public IReadOnlyDictionary<string, IReadOnlyList<WorkflowFormAttachmentDto>> Attachments { get; set; } =
        new Dictionary<string, IReadOnlyList<WorkflowFormAttachmentDto>>();
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class WorkflowFormRecordEditContextDto
{
    public WorkflowFormRecordDto Record { get; set; } = new();
    public WorkflowDynamicFormContextDto Form { get; set; } = new();
}

public sealed class WorkflowFormAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long FileSize { get; set; }
    public string ContentUrl { get; set; } = string.Empty;
}

public sealed class ResolveWorkflowApplicationInput
{
    public string BizType { get; set; } = string.Empty;
    public Guid? OrganizationId { get; set; }
    public JsonElement Context { get; set; }
}

public sealed class ResolveWorkflowApplicationResult
{
    public Guid RouteId { get; set; }
    public Guid ApplicationId { get; set; }
    public Guid ApplicationVersionId { get; set; }
    public string ApplicationCode { get; set; } = string.Empty;
    public int Priority { get; set; }
}

public interface IWorkflowApplicationRouteResolver
{
    Task<ResolveWorkflowApplicationResult> ResolveAsync(ResolveWorkflowApplicationInput input);
}

