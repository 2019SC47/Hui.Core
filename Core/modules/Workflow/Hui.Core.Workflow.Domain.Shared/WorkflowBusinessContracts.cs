using System.Text.Json;

namespace Hui.Core.Workflow;

public interface IWorkflowBusinessHandler
{
    bool CanHandle(string bizType);
    Task HandleStatusChangedAsync(WorkflowBusinessStatusChangedContext context);
}

public sealed class WorkflowBusinessStatusChangedContext
{
    public Guid InstanceId { get; set; }
    public Guid? OperatorUserId { get; set; }
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; }
}

public sealed class WorkflowBusinessContext
{
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public Guid UserId { get; set; }
    public Guid? OrganizationId { get; set; }
}

public sealed class WorkflowBusinessStartContext
{
    public string Title { get; set; } = string.Empty;
    public Guid? OrganizationId { get; set; }
    public Guid? DepartmentId { get; set; }
    public Dictionary<string, JsonElement> Variables { get; set; } = [];
}

public sealed class WorkflowBusinessFormPatchContext
{
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public Guid TaskId { get; set; }
    public Guid UserId { get; set; }
    public JsonElement Patch { get; set; }
}

public interface IWorkflowBusinessBinding
{
    bool CanHandle(string bizType);
    Task ValidateBeforeStartAsync(WorkflowBusinessContext context);
    Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context);
    Task<JsonElement> GetFormDataAsync(string bizType, string bizId);
    Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId);
    Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context);
}

public sealed class WorkflowBusinessLifecycleContext
{
    public Guid EventId { get; set; }
    public long EventSequence { get; set; }
    public Guid InstanceId { get; set; }
    public Guid ApplicationId { get; set; }
    public Guid ApplicationVersionId { get; set; }
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string Purpose { get; set; } = "approval";
    public Guid? OperatorUserId { get; set; }
    public string? Action { get; set; }
    public string? FromNodeKey { get; set; }
    public string? ToNodeKey { get; set; }
    public DateTime OccurredAt { get; set; }
    public Dictionary<string, JsonElement> ProcessVariables { get; set; } = [];
    public Dictionary<string, JsonElement> BusinessSummary { get; set; } = [];
}

public interface IWorkflowBusinessLifecycleHandler
{
    bool CanHandle(string bizType);
    Task OnStartedAsync(WorkflowBusinessLifecycleContext context);
    Task OnReturnedAsync(WorkflowBusinessLifecycleContext context);
    Task OnCompletedAsync(WorkflowBusinessLifecycleContext context);
    Task OnCancelledAsync(WorkflowBusinessLifecycleContext context);
    Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context);
}
