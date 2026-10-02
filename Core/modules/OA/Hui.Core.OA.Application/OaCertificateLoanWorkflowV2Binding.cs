using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaCertificateLoanWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) => bizType == OaWorkflowBizTypes.CertificateLoan;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = OaWorkflowBizTypes.CertificateLoan,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "certificateId", Label = "证照", DataType = WorkflowDataTypes.Guid },
            new() { Key = "expectedReturnAt", Label = "预计归还时间", DataType = WorkflowDataTypes.DateTime }
        ],
        Variables =
        [
            new() { Key = "applicantUserId", Label = "申请人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "departmentId", Label = "申请部门", DataType = WorkflowDataTypes.Guid },
            new() { Key = "certificateId", Label = "证照", DataType = WorkflowDataTypes.Guid },
            new() { Key = "expectedReturnAt", Label = "预计归还时间", DataType = WorkflowDataTypes.DateTime, Dynamic = true }
        ],
        SummaryFields =
        [
            new() { Key = "requestNo", Label = "申请单号" },
            new() { Key = "certificateName", Label = "证照" },
            new() { Key = "expectedReturnAt", Label = "预计归还时间" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        var today = DateTime.UtcNow.Date;
        var certificate = await db.Queryable<OaCertificate>()
            .Where(x => x.Id == request.CertificateId && x.OrgId == request.OrgId && x.Enabled)
            .FirstAsync() ?? throw new UserFriendlyException("申请借用的证照不存在或已停用。");
        if (certificate.ExpiresOn.HasValue && certificate.ExpiresOn.Value < today)
            throw new UserFriendlyException("申请借用的证照已过期。");
        if (request.ExpectedReturnAt <= DateTime.UtcNow)
            throw new UserFriendlyException("预计归还时间必须晚于当前时间。");
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 证照借用申请",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
                ["certificateId"] = JsonSerializer.SerializeToElement(request.CertificateId),
                ["expectedReturnAt"] = JsonSerializer.SerializeToElement(request.ExpectedReturnAt)
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("证照借用申请 ID 无效。");
        var row = await db.Queryable<OaCertificateLoan>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("证照借用申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            certificateId = row.CertificateId,
            expectedReturnAt = row.ExpectedReturnAt
        });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("证照借用申请 ID 无效。");
        var row = await db.Queryable<OaCertificateLoan, OaCertificate>((loan, certificate) =>
                new object[] { JoinType.Inner, loan.CertificateId == certificate.Id })
            .Where((loan, certificate) => loan.Id == id)
            .Select((loan, certificate) => new { loan.RequestNo, loan.ExpectedReturnAt, CertificateName = certificate.Name })
            .FirstAsync() ?? throw new UserFriendlyException("证照借用申请不存在。");
        return new()
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["certificateName"] = JsonSerializer.SerializeToElement(row.CertificateName),
            ["expectedReturnAt"] = JsonSerializer.SerializeToElement(row.ExpectedReturnAt)
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("证照借用申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var changed = await db.Updateable<OaCertificateLoan>()
            .SetColumns(x => new OaCertificateLoan
            {
                Status = OaRequestStatuses.Pending,
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
            .ExecuteCommandAsync();
        if (changed != 1) throw new UserFriendlyException("证照借用申请已被其他人提交或状态已变化，请刷新后重试。");
    }

    public Task OnReturnedAsync(WorkflowBusinessLifecycleContext context)
    {
        var status = string.Equals(context.Action, "returnToStarter", StringComparison.OrdinalIgnoreCase)
            ? OaRequestStatuses.Rejected
            : OaRequestStatuses.Pending;
        return TransitAsync(context, status, false, false);
    }

    public Task OnCompletedAsync(WorkflowBusinessLifecycleContext context) =>
        context.Action == WorkflowActions.Reject
            ? TransitAsync(context, OaRequestStatuses.Rejected, false, false)
            : TransitAsync(context, OaRequestStatuses.Approved, true, false);

    public Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        TransitAsync(context, OaRequestStatuses.Canceled, false, true);

    public Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        TransitAsync(context, OaRequestStatuses.Canceled, false, true);

    private async Task<OaCertificateLoan> LoadAsync(WorkflowBusinessContext context, bool requireSubmittable)
    {
        if (!Guid.TryParse(context.BizId, out var id)) throw new UserFriendlyException("证照借用申请 ID 无效。");
        var row = await db.Queryable<OaCertificateLoan>()
            .Where(x => x.Id == id && x.ApplicantUserId == context.UserId)
            .FirstAsync() ?? throw new UserFriendlyException("证照借用申请不存在或无权操作。");
        if (requireSubmittable && row.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前证照借用申请状态不能提交。");
        return row;
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<OaCertificateLoan>()
            .SetColumns(x => new OaCertificateLoan
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaCertificateLoan { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaCertificateLoan { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
