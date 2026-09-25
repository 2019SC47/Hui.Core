namespace Hui.Core.Workflow;

public static class WorkflowInstanceStatuses
{
    public const string Running = "running";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Cancelled = "cancelled";
}

public static class WorkflowTaskStatuses
{
    public const string Pending = "pending";
    public const string Completed = "completed";
}

public static class WorkflowActions
{
    public const string Approve = "approve";
    public const string Reject = "reject";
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
