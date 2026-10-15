using Hui.Core.Paging;

namespace Hui.Core.Workflow;

public static class WorkItemSources
{
    public const string Workflow = "workflow";
    public const string OaTask = "oa-task";
    public const string ErpPurchaseRequestSourcing = "erp-purchase-request-sourcing";
}

public static class WorkItemKinds
{
    public const string Approval = "approval";
    public const string Task = "task";
    public const string Confirmation = "confirmation";
}

public static class WorkItemStatuses
{
    public const string Open = "open";
    public const string Closed = "closed";
}

public static class WorkItemAssigneeTypes
{
    public const string User = "user";
    public const string Role = "role";
    public const string FixedRole = "fixed-role";
}

public static class WorkItemHandleModes
{
    public const string Dedicated = "dedicated";
    public const string SharedAny = "shared-any";
    public const string Claimable = "claimable";
}

public static class WorkItemClaimStates
{
    public const string Unclaimed = "unclaimed";
    public const string Mine = "mine";
}

public static class WorkItemActionBehaviors
{
    public const string Command = "command";
    public const string Navigate = "navigate";
}

public static class WorkItemActionCodes
{
    public const string Claim = "workitem.claim";
    public const string Release = "workitem.release";
    public const string WorkflowTaskOpen = "workflow.task.open";
    public const string WorkflowApprove = "workflow.approve";
    public const string WorkflowReject = "workflow.reject";
    public const string WorkflowReturnedFormOpen = "workflow.returned-form.open";
    public const string OaTaskComplete = "oa.task.complete";
    public const string ErpPurchaseRequestOpen = "erp.purchase.request.open";
}
public sealed class WorkItemQuery : PageRequest
{
    public string? Source { get; set; }
    public string? Kind { get; set; }
    public string? BusinessSystemCode { get; set; }
    public string? ClaimState { get; set; }
    public string? Keyword { get; set; }
}

public sealed class WorkItemActionDto
{
    public string Code { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Behavior { get; set; } = WorkItemActionBehaviors.Command;
    public bool IsPrimary { get; set; }
    public string? RequiredPermissionCode { get; set; }
    public bool Eligible { get; set; } = true;
    public bool Enabled { get; set; } = true;
    public bool RequiresClaim { get; set; }
    public string? DisabledReason { get; set; }
}

public sealed class WorkItemDto
{
    public Guid Id { get; set; }
    public string Source { get; set; } = string.Empty;
    public string SourceItemId { get; set; } = string.Empty;
    public string Kind { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string? RequiredPermissionCode { get; set; }
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string? ContextType { get; set; }
    public string? ContextId { get; set; }
    public string? ContextCode { get; set; }
    public string? ContextName { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string ActionLabel { get; set; } = string.Empty;
    public List<WorkItemActionDto> Actions { get; set; } = [];
    public string Priority { get; set; } = "normal";
    public int? Revision { get; set; }
    public string? AssignmentType { get; set; }
    public string? HandleMode { get; set; }
    public bool IsClaimed { get; set; }
    public bool ClaimedByMe { get; set; }
    public bool CanClaim { get; set; }
    public bool CanRelease { get; set; }
    public DateTime? ClaimedAt { get; set; }
    public DateTime? DueAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public bool IsOverdue { get; set; }
}

public sealed class WorkItemClaimStateDto
{
    public Guid Id { get; set; }
    public bool IsClaimed { get; set; }
    public bool ClaimedByMe { get; set; }
    public DateTime? ClaimedAt { get; set; }
}

public sealed class WorkItemSummaryDto
{
    public int TotalCount { get; set; }
    public int OverdueCount { get; set; }
    public List<WorkItemKindCountDto> Kinds { get; set; } = [];
}

public sealed class WorkItemKindCountDto
{
    public string Kind { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class WorkItemProjectionInput
{
    public string Source { get; set; } = string.Empty;
    public string SourceItemId { get; set; } = string.Empty;
    public Guid? OrgId { get; set; }
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string? RequiredPermissionCode { get; set; }
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string? ContextType { get; set; }
    public string? ContextId { get; set; }
    public string? ContextCode { get; set; }
    public string? ContextName { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string ActionLabel { get; set; } = string.Empty;
    public List<WorkItemActionDto> Actions { get; set; } = [];
    public string Priority { get; set; } = "normal";
    public int? SourceRevision { get; set; }
    public Dictionary<string, object?> Metadata { get; set; } = [];
    public DateTime? DueAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ObservedAt { get; set; }
    public List<WorkItemAssignmentInput> Assignments { get; set; } = [];
}

public sealed class WorkItemAssignmentInput
{
    public string AssigneeType { get; set; } = WorkItemAssigneeTypes.User;
    public Guid? AssigneeId { get; set; }
    public string? AssigneeCode { get; set; }
    public Guid? OrgId { get; set; }
    public string HandleMode { get; set; } = WorkItemHandleModes.Dedicated;
    public Dictionary<string, object?> Metadata { get; set; } = [];
}

public interface IWorkItemProjectionWriter
{
    Task UpsertAsync(WorkItemProjectionInput input);
    Task UpsertManyAsync(IReadOnlyCollection<WorkItemProjectionInput> inputs);
    Task CloseAsync(string source, string sourceItemId, DateTime? closedAt = null);
    Task CloseManyAsync(string source, IReadOnlyCollection<string> sourceItemIds, DateTime? closedAt = null);
}

public sealed class WorkItemReconcileContext
{
    public bool Full { get; set; }
    public DateTime? ChangedSince { get; set; }
    public DateTime OccurredAt { get; set; }
}

public sealed class WorkItemReconcileResult
{
    public string Source { get; set; } = string.Empty;
    public int ScannedCount { get; set; }
    public int UpsertedCount { get; set; }
    public int ClosedCount { get; set; }
    public List<string> ActiveSourceItemIds { get; set; } = [];
}

public interface IWorkItemReconcileProvider
{
    string Source { get; }
    Task<WorkItemReconcileResult> ReconcileAsync(
        WorkItemReconcileContext context,
        CancellationToken cancellationToken = default);
}

public sealed class WorkItemProviderQuery
{
    public string? Source { get; set; }
    public string? Kind { get; set; }
    public string? BusinessSystemCode { get; set; }
    public string? Keyword { get; set; }
    public int Take { get; set; }
}

public sealed class WorkItemProviderResult
{
    public int TotalCount { get; set; }
    public List<WorkItemDto> Items { get; set; } = [];
}

public interface IWorkItemProvider
{
    Task<WorkItemProviderResult> GetPendingAsync(Guid userId, Guid? orgId, WorkItemProviderQuery query);
}
