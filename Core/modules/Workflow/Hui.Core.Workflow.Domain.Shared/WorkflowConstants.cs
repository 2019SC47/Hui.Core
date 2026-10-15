namespace Hui.Core.Workflow;

public static class WorkflowApplicationTypes
{
    public const string Dynamic = "dynamic";
    public const string Business = "business";
}

public static class WorkflowInstanceStatuses
{
    public const string Running = "running";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Cancelled = "cancelled";
    public const string Terminated = "terminated";
}

public static class WorkflowTaskStatuses
{
    public const string Pending = "pending";
    public const string Completed = "completed";
    public const string Rejected = "rejected";
    public const string Returned = "returned";
    public const string Cancelled = "cancelled";
}

public static class WorkflowActions
{
    public const string Approve = "approve";
    public const string Reject = "reject";
    public const string ReturnToStarter = "returnToStarter";
    public const string Resubmit = "resubmit";
}

public static class WorkflowTaskActorTypes
{
    public const string Approver = "approver";
    public const string Starter = "starter";
}

public static class WorkflowAssigneeTypes
{
    public const string User = "user";
    public const string Role = "role";
}

public static class WorkflowPriorities
{
    public const string Normal = "normal";
    public const string Urgent = "urgent";
    public const string Critical = "critical";
}

public static class WorkflowFormRecordStatuses
{
    public const string Draft = "draft";
    public const string Submitted = "submitted";
    public const string Cancelled = "cancelled";
}

public static class WorkflowStorageBizTypes
{
    public const string DynamicFormRecord = "workflow-form-record";
}
