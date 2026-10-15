using System.Text.Json;
using Hui.Core.Paging;

namespace Hui.Core.Workflow;

public sealed class StartWorkflowBusinessInput
{
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public Guid StarterId { get; set; }
    public Guid? OrganizationId { get; set; }
    public Guid CommandId { get; set; }
}

public sealed class StartWorkflowDynamicFormInput
{
    public Guid RecordId { get; set; }
    public Guid StarterId { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class ResumeWorkflowDynamicFormInput
{
    public Guid RecordId { get; set; }
    public Guid StarterId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class WorkflowStartResult
{
    public Guid InstanceId { get; set; }
    public string InstanceNo { get; set; } = string.Empty;
    public Guid ApplicationId { get; set; }
    public Guid ApplicationVersionId { get; set; }
    public Guid? RouteId { get; set; }
    public Guid? PendingTaskId { get; set; }
    public bool Replayed { get; set; }
}

public sealed class WorkflowAssigneeResolution
{
    public string ApprovalMode { get; set; } = "any";
    public List<Guid> UserIds { get; set; } = [];
}

// W2 Runtime 启动入口。Business Bound 的发起只能由业务模块 Application Service 调用本接口，
// 客户端不允许拿 bizType + bizId 直接调通用 Start API（方案 §4.4 / §7）。
public interface IWorkflowRuntime
{
    Task<WorkflowStartResult> StartBusinessAsync(StartWorkflowBusinessInput input);
    Task<WorkflowStartResult> StartDynamicFormAsync(StartWorkflowDynamicFormInput input);
    Task<WorkflowStartResult> ResumeDynamicFormAsync(ResumeWorkflowDynamicFormInput input);
    Task<WorkflowInstanceView?> GetInstanceViewAsync(Guid instanceId, Guid userId);
    Task<List<WorkflowTimelineItem>> GetTimelineAsync(Guid instanceId, Guid userId);
    Task<PageResult<WorkflowInstanceMonitorView>> GetMonitorListAsync(WorkflowInstanceMonitorQuery input);
    Task TerminateInstanceAsync(Guid instanceId, Guid userId, string? comment = null);
    Task ApproveTaskAsync(Guid taskId, Guid userId, string? comment = null);
    Task RejectTaskAsync(Guid taskId, Guid userId, string? comment = null);
    Task ReturnTaskToStarterAsync(Guid taskId, Guid userId, string? comment = null);
}

public sealed class TerminateWorkflowInstanceInput
{
    public string? Comment { get; set; }
}

public sealed class WorkflowTimelineItem
{
    public long Sequence { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string? NodeKey { get; set; }
    public Guid? OperatorUserId { get; set; }
    public string? OperatorName { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? Comment { get; set; }
    public DateTime OccurredAt { get; set; }
}

public sealed class WorkflowInstanceMonitorQuery : PageRequest
{
    public string? Status { get; set; }
    public string? BizType { get; set; }
    public string? BusinessSystemCode { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkflowInstanceMonitorView
{
    public Guid Id { get; set; }
    public string InstanceNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public sealed class WorkflowInstanceView
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }
    public string ApplicationType { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string InstanceNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public Guid StarterId { get; set; }
    public string? StarterName { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public List<WorkflowInstanceTaskView> Tasks { get; set; } = [];
}

public sealed class WorkflowInstanceTaskView
{
    public Guid Id { get; set; }
    public string TaskType { get; set; } = "approval";
    public string TaskName { get; set; } = string.Empty;
    public string ApprovalMode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public List<WorkflowInstanceTaskActorView> Actors { get; set; } = [];
}

public sealed class WorkflowInstanceTaskActorView
{
    public Guid UserId { get; set; }
    public string? UserName { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Action { get; set; }
    public string? Comment { get; set; }
    public DateTime? HandledAt { get; set; }
}

public static class WorkflowNodeApprovalModes
{
    public const string Any = "any";
    public const string All = "all";
}
