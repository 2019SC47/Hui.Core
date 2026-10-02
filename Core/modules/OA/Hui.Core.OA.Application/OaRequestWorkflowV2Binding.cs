using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaRequestWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) =>
        bizType is OaWorkflowBizTypes.Leave or OaWorkflowBizTypes.Trip or OaWorkflowBizTypes.Expense or OaWorkflowBizTypes.Overtime;

    public WorkflowBusinessContract GetContract(string bizType) => bizType switch
    {
        OaWorkflowBizTypes.Leave => new WorkflowBusinessContract
        {
            BizType = bizType,
            ContractVersion = "1",
            Fields =
            [
                Field("leaveType", "请假类型", WorkflowDataTypes.String),
                Field("startAt", "开始时间", WorkflowDataTypes.DateTime),
                Field("endAt", "结束时间", WorkflowDataTypes.DateTime),
                Field("durationHours", "请假时长", WorkflowDataTypes.Decimal),
                Field("reason", "请假原因", WorkflowDataTypes.String)
            ],
            Variables = CommonVariables(
                Variable("leaveType", "请假类型", WorkflowDataTypes.String, dynamic: true),
                Variable("durationHours", "请假时长", WorkflowDataTypes.Decimal, dynamic: true)),
            SummaryFields =
            [
                Summary("requestNo", "申请单号"),
                Summary("leaveType", "请假类型"),
                Summary("durationHours", "请假时长")
            ]
        },
        OaWorkflowBizTypes.Trip => new WorkflowBusinessContract
        {
            BizType = bizType,
            ContractVersion = "1",
            Fields =
            [
                Field("destination", "出差地点", WorkflowDataTypes.String),
                Field("startAt", "开始时间", WorkflowDataTypes.DateTime),
                Field("endAt", "结束时间", WorkflowDataTypes.DateTime),
                Field("reason", "出差原因", WorkflowDataTypes.String),
                Field("estimatedAmount", "预计金额", WorkflowDataTypes.Decimal)
            ],
            Variables = CommonVariables(
                Variable("destination", "出差地点", WorkflowDataTypes.String, dynamic: true),
                Variable("estimatedAmount", "预计金额", WorkflowDataTypes.Decimal, dynamic: true)),
            SummaryFields =
            [
                Summary("requestNo", "申请单号"),
                Summary("destination", "出差地点"),
                Summary("estimatedAmount", "预计金额")
            ]
        },
        OaWorkflowBizTypes.Expense => new WorkflowBusinessContract
        {
            BizType = bizType,
            ContractVersion = "1",
            Fields =
            [
                Field("expenseType", "报销类型", WorkflowDataTypes.String),
                Field("totalAmount", "报销总额", WorkflowDataTypes.Decimal),
                Field("reason", "报销原因", WorkflowDataTypes.String),
                Field("items.expenseDate", "费用日期", WorkflowDataTypes.Date, true),
                Field("items.expenseType", "费用类型", WorkflowDataTypes.String, true),
                Field("items.amount", "费用金额", WorkflowDataTypes.Decimal, true),
                Field("items.description", "费用说明", WorkflowDataTypes.String, true)
            ],
            Variables = CommonVariables(
                Variable("expenseType", "报销类型", WorkflowDataTypes.String, dynamic: true),
                Variable("totalAmount", "报销总额", WorkflowDataTypes.Decimal, dynamic: true),
                Variable("itemCount", "明细行数", WorkflowDataTypes.Number, dynamic: true)),
            SummaryFields =
            [
                Summary("requestNo", "申请单号"),
                Summary("expenseType", "报销类型"),
                Summary("totalAmount", "报销总额"),
                Summary("itemCount", "明细行数")
            ]
        },
        OaWorkflowBizTypes.Overtime => new WorkflowBusinessContract
        {
            BizType = bizType,
            ContractVersion = "1",
            Fields =
            [
                Field("startAt", "开始时间", WorkflowDataTypes.DateTime),
                Field("endAt", "结束时间", WorkflowDataTypes.DateTime),
                Field("durationMinutes", "加班分钟数", WorkflowDataTypes.Number),
                Field("settlementType", "结算方式", WorkflowDataTypes.String),
                Field("reason", "加班事由", WorkflowDataTypes.String)
            ],
            Variables = CommonVariables(
                Variable("durationMinutes", "加班分钟数", WorkflowDataTypes.Number, dynamic: true),
                Variable("settlementType", "结算方式", WorkflowDataTypes.String, dynamic: true)),
            SummaryFields =
            [
                Summary("requestNo", "申请单号"),
                Summary("durationMinutes", "加班分钟数"),
                Summary("settlementType", "结算方式")
            ]
        },
        _ => throw new UserFriendlyException("OA Workflow Business Contract 不支持该业务类型。")
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        _ = await LoadRequestAsync(context.BizType, context.BizId, context.UserId, requireSubmittable: true);
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadRequestAsync(context.BizType, context.BizId, context.UserId, requireSubmittable: true);
        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == context.UserId && x.State == 1)
            .FirstAsync();

        return new WorkflowBusinessStartContext
        {
            Title = request.Title,
            OrganizationId = employee?.OrgId ?? context.OrganizationId,
            DepartmentId = employee?.DeptId,
            Variables = request.Variables
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("OA 业务 ID 无效。");
        return bizType switch
        {
            OaWorkflowBizTypes.Leave => await BuildLeaveFormDataAsync(id),
            OaWorkflowBizTypes.Trip => await BuildTripFormDataAsync(id),
            OaWorkflowBizTypes.Expense => await BuildExpenseFormDataAsync(id),
            OaWorkflowBizTypes.Overtime => await BuildOvertimeFormDataAsync(id),
            _ => throw new UserFriendlyException("OA Workflow Business Binding 不支持该业务类型。")
        };
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("OA 业务 ID 无效。");
        return bizType switch
        {
            OaWorkflowBizTypes.Leave => await BuildLeaveSummaryAsync(id),
            OaWorkflowBizTypes.Trip => await BuildTripSummaryAsync(id),
            OaWorkflowBizTypes.Expense => await BuildExpenseSummaryAsync(id),
            OaWorkflowBizTypes.Overtime => await BuildOvertimeSummaryAsync(id),
            _ => throw new UserFriendlyException("OA Workflow Business Binding 不支持该业务类型。")
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context)
    {
        if (context.Patch.ValueKind == JsonValueKind.Object && !context.Patch.EnumerateObject().Any())
            return Task.CompletedTask;
        throw new UserFriendlyException("OA 请假、出差、加班和报销第一版审批节点不允许直接修改业务字段。");
    }

    public Task OnStartedAsync(WorkflowBusinessLifecycleContext context) =>
        UpdateLifecycleAsync(context, OaRequestStatuses.Pending, setApprovedAt: false, setCanceledAt: false, setSubmittedAt: true);

    public Task OnReturnedAsync(WorkflowBusinessLifecycleContext context)
    {
        var returnedToStarter = string.Equals(context.Action, "returnToStarter", StringComparison.OrdinalIgnoreCase);
        return UpdateLifecycleAsync(
            context,
            returnedToStarter ? OaRequestStatuses.Rejected : OaRequestStatuses.Pending,
            setApprovedAt: false,
            setCanceledAt: false);
    }

    public Task OnCompletedAsync(WorkflowBusinessLifecycleContext context) =>
        context.Action == WorkflowActions.Reject
            ? UpdateLifecycleAsync(context, OaRequestStatuses.Rejected, setApprovedAt: false, setCanceledAt: false)
            : UpdateLifecycleAsync(context, OaRequestStatuses.Approved, setApprovedAt: true, setCanceledAt: false);

    public Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        UpdateLifecycleAsync(context, OaRequestStatuses.Canceled, setApprovedAt: false, setCanceledAt: true);

    public Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        UpdateLifecycleAsync(context, OaRequestStatuses.Canceled, setApprovedAt: false, setCanceledAt: true);

    private async Task<OaWorkflowRequestData> LoadRequestAsync(string bizType, string bizId, Guid userId, bool requireSubmittable)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("OA 业务 ID 无效。");
        OaWorkflowRequestData? data;
        if (bizType == OaWorkflowBizTypes.Leave)
        {
            var row = await db.Queryable<OaLeaveRequest>()
                .Where(x => x.Id == id && x.ApplicantUserId == userId)
                .FirstAsync();
            data = row == null ? null : new OaWorkflowRequestData
            {
                Status = row.Status,
                Title = $"请假申请 {row.RequestNo}",
                Variables = new Dictionary<string, JsonElement>
                {
                    ["applicantUserId"] = JsonSerializer.SerializeToElement(row.ApplicantUserId),
                    ["departmentId"] = JsonSerializer.SerializeToElement(row.DepartmentId),
                    ["leaveType"] = JsonSerializer.SerializeToElement(row.LeaveType),
                    ["durationHours"] = JsonSerializer.SerializeToElement(row.DurationHours)
                }
            };
        }
        else if (bizType == OaWorkflowBizTypes.Trip)
        {
            var row = await db.Queryable<OaTripRequest>()
                .Where(x => x.Id == id && x.ApplicantUserId == userId)
                .FirstAsync();
            data = row == null ? null : new OaWorkflowRequestData
            {
                Status = row.Status,
                Title = $"出差申请 {row.RequestNo}",
                Variables = new Dictionary<string, JsonElement>
                {
                    ["applicantUserId"] = JsonSerializer.SerializeToElement(row.ApplicantUserId),
                    ["departmentId"] = JsonSerializer.SerializeToElement(row.DepartmentId),
                    ["destination"] = JsonSerializer.SerializeToElement(row.Destination),
                    ["estimatedAmount"] = JsonSerializer.SerializeToElement(row.EstimatedAmount)
                }
            };
        }
        else if (bizType == OaWorkflowBizTypes.Expense)
        {
            data = await BuildExpenseStartDataAsync(id, userId);
        }
        else if (bizType == OaWorkflowBizTypes.Overtime)
        {
            var row = await db.Queryable<OaOvertimeRequest>()
                .Where(x => x.Id == id && x.ApplicantUserId == userId)
                .FirstAsync();
            data = row == null ? null : new OaWorkflowRequestData
            {
                Status = row.Status,
                Title = $"加班申请 {row.RequestNo}",
                Variables = new Dictionary<string, JsonElement>
                {
                    ["applicantUserId"] = JsonSerializer.SerializeToElement(row.ApplicantUserId),
                    ["departmentId"] = JsonSerializer.SerializeToElement(row.DepartmentId),
                    ["durationMinutes"] = JsonSerializer.SerializeToElement(row.DurationMinutes),
                    ["settlementType"] = JsonSerializer.SerializeToElement(row.SettlementType)
                }
            };
        }
        else
        {
            throw new UserFriendlyException("OA Workflow Business Binding 不支持该业务类型。");
        }

        if (data == null) throw new UserFriendlyException("OA 申请不存在或无权操作。");
        if (requireSubmittable && data.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前申请状态不能提交。");
        return data;
    }

    private async Task<OaWorkflowRequestData?> BuildExpenseStartDataAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<OaExpenseRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync();
        if (row == null) return null;
        var itemCount = await db.Queryable<OaExpenseItem>().Where(x => x.RequestId == id).CountAsync();
        return new OaWorkflowRequestData
        {
            Status = row.Status,
            Title = $"报销申请 {row.RequestNo}",
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(row.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(row.DepartmentId),
                ["expenseType"] = JsonSerializer.SerializeToElement(row.ExpenseType),
                ["totalAmount"] = JsonSerializer.SerializeToElement(row.TotalAmount),
                ["itemCount"] = JsonSerializer.SerializeToElement(itemCount)
            }
        };
    }

    private async Task<JsonElement> BuildLeaveFormDataAsync(Guid id)
    {
        var row = await db.Queryable<OaLeaveRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("请假申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            leaveType = row.LeaveType,
            startAt = row.StartAt,
            endAt = row.EndAt,
            durationHours = row.DurationHours,
            reason = row.Reason
        });
    }

    private async Task<JsonElement> BuildTripFormDataAsync(Guid id)
    {
        var row = await db.Queryable<OaTripRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("出差申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            destination = row.Destination,
            startAt = row.StartAt,
            endAt = row.EndAt,
            reason = row.Reason,
            estimatedAmount = row.EstimatedAmount
        });
    }

    private async Task<JsonElement> BuildExpenseFormDataAsync(Guid id)
    {
        var row = await db.Queryable<OaExpenseRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("报销申请不存在。");
        var items = await db.Queryable<OaExpenseItem>()
            .Where(x => x.RequestId == id)
            .OrderBy(x => x.ExpenseDate)
            .ToListAsync();
        return JsonSerializer.SerializeToElement(new
        {
            expenseType = row.ExpenseType,
            totalAmount = row.TotalAmount,
            reason = row.Reason,
            items = items.Select(x => new
            {
                expenseDate = x.ExpenseDate,
                expenseType = x.ExpenseType,
                amount = x.Amount,
                description = x.Description
            }).ToList()
        });
    }

    private async Task<JsonElement> BuildOvertimeFormDataAsync(Guid id)
    {
        var row = await db.Queryable<OaOvertimeRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("加班申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            startAt = row.StartAt,
            endAt = row.EndAt,
            durationMinutes = row.DurationMinutes,
            settlementType = row.SettlementType,
            reason = row.Reason
        });
    }

    private async Task<Dictionary<string, JsonElement>> BuildLeaveSummaryAsync(Guid id)
    {
        var row = await db.Queryable<OaLeaveRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("请假申请不存在。");
        return new Dictionary<string, JsonElement>
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["leaveType"] = JsonSerializer.SerializeToElement(row.LeaveType),
            ["durationHours"] = JsonSerializer.SerializeToElement(row.DurationHours)
        };
    }

    private async Task<Dictionary<string, JsonElement>> BuildTripSummaryAsync(Guid id)
    {
        var row = await db.Queryable<OaTripRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("出差申请不存在。");
        return new Dictionary<string, JsonElement>
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["destination"] = JsonSerializer.SerializeToElement(row.Destination),
            ["estimatedAmount"] = JsonSerializer.SerializeToElement(row.EstimatedAmount)
        };
    }

    private async Task<Dictionary<string, JsonElement>> BuildExpenseSummaryAsync(Guid id)
    {
        var row = await db.Queryable<OaExpenseRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("报销申请不存在。");
        var itemCount = await db.Queryable<OaExpenseItem>().Where(x => x.RequestId == id).CountAsync();
        return new Dictionary<string, JsonElement>
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["expenseType"] = JsonSerializer.SerializeToElement(row.ExpenseType),
            ["totalAmount"] = JsonSerializer.SerializeToElement(row.TotalAmount),
            ["itemCount"] = JsonSerializer.SerializeToElement(itemCount)
        };
    }

    private async Task<Dictionary<string, JsonElement>> BuildOvertimeSummaryAsync(Guid id)
    {
        var row = await db.Queryable<OaOvertimeRequest>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("加班申请不存在。");
        return new Dictionary<string, JsonElement>
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["durationMinutes"] = JsonSerializer.SerializeToElement(row.DurationMinutes),
            ["settlementType"] = JsonSerializer.SerializeToElement(row.SettlementType)
        };
    }

    private Task UpdateLifecycleAsync(
        WorkflowBusinessLifecycleContext context,
        short status,
        bool setApprovedAt,
        bool setCanceledAt,
        bool setSubmittedAt = false)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        return context.BizType switch
        {
            OaWorkflowBizTypes.Leave => UpdateLeaveLifecycleAsync(id, context, status, setApprovedAt, setCanceledAt),
            OaWorkflowBizTypes.Trip => UpdateTripLifecycleAsync(id, context, status, setApprovedAt, setCanceledAt),
            OaWorkflowBizTypes.Expense => UpdateExpenseLifecycleAsync(id, context, status, setApprovedAt, setCanceledAt),
            OaWorkflowBizTypes.Overtime => UpdateOvertimeLifecycleAsync(id, context, status, setApprovedAt, setCanceledAt, setSubmittedAt),
            _ => Task.CompletedTask
        };
    }

    private Task UpdateLeaveLifecycleAsync(Guid id, WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        var update = db.Updateable<OaLeaveRequest>().SetColumns(x => new OaLeaveRequest
        {
            Status = status,
            WorkflowInstanceId = context.InstanceId,
            UpdatedAt = context.OccurredAt
        }).Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaLeaveRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaLeaveRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }

    private Task UpdateTripLifecycleAsync(Guid id, WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        var update = db.Updateable<OaTripRequest>().SetColumns(x => new OaTripRequest
        {
            Status = status,
            WorkflowInstanceId = context.InstanceId,
            UpdatedAt = context.OccurredAt
        }).Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaTripRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaTripRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }

    private Task UpdateExpenseLifecycleAsync(Guid id, WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        var update = db.Updateable<OaExpenseRequest>().SetColumns(x => new OaExpenseRequest
        {
            Status = status,
            WorkflowInstanceId = context.InstanceId,
            UpdatedAt = context.OccurredAt
        }).Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaExpenseRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaExpenseRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }

    private Task UpdateOvertimeLifecycleAsync(Guid id, WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled, bool submitted)
    {
        var update = db.Updateable<OaOvertimeRequest>().SetColumns(x => new OaOvertimeRequest
        {
            Status = status,
            WorkflowInstanceId = context.InstanceId,
            Revision = x.Revision + 1,
            UpdatedAt = context.OccurredAt
        }).Where(x => x.Id == id);
        if (submitted) update = update.SetColumns(x => new OaOvertimeRequest { SubmittedAt = context.OccurredAt });
        if (approved) update = update.SetColumns(x => new OaOvertimeRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaOvertimeRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }

    private static List<WorkflowBusinessVariableContract> CommonVariables(params WorkflowBusinessVariableContract[] extra) =>
    [
        Variable("applicantUserId", "申请人", WorkflowDataTypes.Guid),
        Variable("departmentId", "申请部门", WorkflowDataTypes.Guid),
        .. extra
    ];

    private static WorkflowBusinessFieldContract Field(string key, string label, string type, bool collection = false) =>
        new()
        {
            Key = key,
            Label = label,
            DataType = type,
            Collection = collection,
            TaskEditable = false
        };

    private static WorkflowBusinessVariableContract Variable(string key, string label, string type, bool dynamic = false) =>
        new() { Key = key, Label = label, DataType = type, Dynamic = dynamic };

    private static WorkflowBusinessSummaryFieldContract Summary(string key, string label) =>
        new() { Key = key, Label = label };

    private sealed class OaWorkflowRequestData
    {
        public short Status { get; set; }
        public string Title { get; set; } = string.Empty;
        public Dictionary<string, JsonElement> Variables { get; set; } = [];
    }
}
