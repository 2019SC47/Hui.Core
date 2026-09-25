using System.Text.Json;
using Hui.Core.Paging;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowModelQuery : PageRequest
{
    public string? Category { get; set; }
    public bool? IsPublished { get; set; }
    public bool? IsActive { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowModelDto
{
    public Guid Id { get; set; }
    public string ModelCode { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string? RefFormCode { get; set; }
    public string Version { get; set; } = string.Empty;
    public bool IsPublished { get; set; }
    public bool IsActive { get; set; }
    public JsonElement GraphData { get; set; }
    public JsonElement? PublishedGraphData { get; set; }
    public JsonElement? GlobalConfig { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
}

public sealed class SaveWorkflowModelDraftInput
{
    public Guid? Id { get; set; }
    public string ModelCode { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string? RefFormCode { get; set; }
    public JsonElement GraphData { get; set; }
    public JsonElement? GlobalConfig { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class WorkflowInstanceAdminQuery : PageRequest
{
    public string? Status { get; set; }
    public string? Category { get; set; }
    public string? BizType { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowInstanceAdminDto
{
    public Guid Id { get; set; }
    public string InstanceNo { get; set; } = string.Empty;
    public string ModelCode { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public string ModelVersion { get; set; } = string.Empty;
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public Guid StarterId { get; set; }
    public string? CurrentNodeName { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public sealed class TerminateWorkflowInstanceInput
{
    public string? Comment { get; set; }
}
