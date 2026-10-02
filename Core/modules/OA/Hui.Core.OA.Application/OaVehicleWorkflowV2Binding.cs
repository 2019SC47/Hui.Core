using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaVehicleWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) => bizType == OaWorkflowBizTypes.Vehicle;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = OaWorkflowBizTypes.Vehicle,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "vehicleId", Label = "意向车辆", DataType = WorkflowDataTypes.Guid },
            new() { Key = "startAt", Label = "开始时间", DataType = WorkflowDataTypes.DateTime },
            new() { Key = "endAt", Label = "结束时间", DataType = WorkflowDataTypes.DateTime },
            new() { Key = "destination", Label = "目的地", DataType = WorkflowDataTypes.String },
            new() { Key = "passengerCount", Label = "乘车人数", DataType = WorkflowDataTypes.Number },
            new() { Key = "purpose", Label = "用车事由", DataType = WorkflowDataTypes.String }
        ],
        Variables =
        [
            new() { Key = "applicantUserId", Label = "申请人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "departmentId", Label = "申请部门", DataType = WorkflowDataTypes.Guid },
            new() { Key = "passengerCount", Label = "乘车人数", DataType = WorkflowDataTypes.Number, Dynamic = true }
        ],
        SummaryFields =
        [
            new() { Key = "requestNo", Label = "申请单号" },
            new() { Key = "destination", Label = "目的地" },
            new() { Key = "period", Label = "用车时间" },
            new() { Key = "passengerCount", Label = "乘车人数" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        if (request.EndAt <= request.StartAt) throw new UserFriendlyException("用车结束时间必须晚于开始时间。");
        if (request.VehicleId.HasValue)
        {
            var vehicle = await db.Queryable<OaVehicle>()
                .Where(x => x.Id == request.VehicleId.Value && x.OrgId == request.OrgId && x.Enabled)
                .FirstAsync() ?? throw new UserFriendlyException("意向车辆不存在或已停用。");
            if (vehicle.Capacity < request.PassengerCount) throw new UserFriendlyException("意向车辆核载人数不足。");
        }
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 用车申请",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
                ["passengerCount"] = JsonSerializer.SerializeToElement(request.PassengerCount)
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        var row = await GetRowAsync(bizId);
        return JsonSerializer.SerializeToElement(new
        {
            vehicleId = row.VehicleId,
            startAt = row.StartAt,
            endAt = row.EndAt,
            destination = row.Destination,
            passengerCount = row.PassengerCount,
            purpose = row.Purpose
        });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        var row = await GetRowAsync(bizId);
        return new()
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["destination"] = JsonSerializer.SerializeToElement(row.Destination),
            ["period"] = JsonSerializer.SerializeToElement($"{row.StartAt:yyyy-MM-dd HH:mm} ~ {row.EndAt:yyyy-MM-dd HH:mm}"),
            ["passengerCount"] = JsonSerializer.SerializeToElement(row.PassengerCount)
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("用车申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var changed = await db.Updateable<OaVehicleRequest>()
            .SetColumns(x => new OaVehicleRequest
            {
                Status = OaRequestStatuses.Pending,
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
            .ExecuteCommandAsync();
        if (changed != 1) throw new UserFriendlyException("用车申请已被其他人提交或状态已变化，请刷新后重试。");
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

    private async Task<OaVehicleRequest> LoadAsync(WorkflowBusinessContext context, bool requireSubmittable)
    {
        if (!Guid.TryParse(context.BizId, out var id)) throw new UserFriendlyException("用车申请 ID 无效。");
        var row = await db.Queryable<OaVehicleRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == context.UserId)
            .FirstAsync() ?? throw new UserFriendlyException("用车申请不存在或无权操作。");
        if (requireSubmittable && row.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前用车申请状态不能提交。");
        return row;
    }

    private async Task<OaVehicleRequest> GetRowAsync(string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("用车申请 ID 无效。");
        return await db.Queryable<OaVehicleRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("用车申请不存在。");
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<OaVehicleRequest>()
            .SetColumns(x => new OaVehicleRequest
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaVehicleRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaVehicleRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
