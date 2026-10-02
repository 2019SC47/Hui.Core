using System.Text.Json;
using Hui.Core.Paging;

namespace Hui.Core.Workflow;

public sealed class StartWorkflowInput
{
    public string ModelCode { get; set; } = string.Empty;
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Priority { get; set; } = WorkflowPriorities.Normal;
    public Dictionary<string, JsonElement> Variables { get; set; } = [];
}

public sealed class WorkflowTaskQuery : PageRequest
{
    public string? Category { get; set; }
    public string? Priority { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowTaskDto
{
    public Guid Id { get; set; }
    public Guid InstanceId { get; set; }
    public string TaskNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public Guid StarterId { get; set; }
    public string StarterName { get; set; } = string.Empty;
    public string? StarterAvatar { get; set; }
    public string CurrentStep { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Action { get; set; }
    public string? Comment { get; set; }
    public string? FieldPermissions { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
}

public sealed class WorkflowInstanceDto
{
    public Guid Id { get; set; }
    public string InstanceNo { get; set; } = string.Empty;
    public string ModelVersion { get; set; } = string.Empty;
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public Guid StarterId { get; set; }
    public string StarterName { get; set; } = string.Empty;
    public string? StarterAvatar { get; set; }
    public string? CurrentNodeId { get; set; }
    public string? CurrentNodeName { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public sealed class HandleWorkflowTaskInput
{
    public string? Comment { get; set; }
}

public sealed class CancelWorkflowInput
{
    public string? Comment { get; set; }
}

public interface IWorkflowService
{
    Task<Guid> StartAsync(StartWorkflowInput input, Guid userId);
    Task<PageResult<WorkflowTaskDto>> GetPendingAsync(WorkflowTaskQuery input, Guid userId);
    Task<PageResult<WorkflowInstanceDto>> GetInitiatedAsync(WorkflowTaskQuery input, Guid userId);
    Task<PageResult<WorkflowTaskDto>> GetCompletedAsync(WorkflowTaskQuery input, Guid userId);
    Task ApproveAsync(Guid taskId, HandleWorkflowTaskInput input, Guid userId);
    Task RejectAsync(Guid taskId, HandleWorkflowTaskInput input, Guid userId);
    Task CancelAsync(Guid instanceId, Guid userId, string? comment = null);
}
