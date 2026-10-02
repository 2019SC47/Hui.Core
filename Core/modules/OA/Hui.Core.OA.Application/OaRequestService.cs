using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaRequestService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    OaRequestWorkflowBridge workflowBridge,
    StorageService storageService) : ITransientDependency
{
    public async Task<PageResult<OaLeaveDto>> GetLeavesAsync(OaRequestQuery input, Guid userId)
    {
        var query = db.Queryable<OaLeaveRequest>()
            .Where(x => x.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaLeaveDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                LeaveType = x.LeaveType,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                DurationHours = x.DurationHours,
                Reason = x.Reason,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                CreatedAt = x.CreatedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaLeaveDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaLeaveDto?> GetLeaveAsync(Guid id, Guid userId) =>
        await db.Queryable<OaLeaveRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .Select(x => new OaLeaveDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                LeaveType = x.LeaveType,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                DurationHours = x.DurationHours,
                Reason = x.Reason,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                CreatedAt = x.CreatedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt
            }).FirstAsync();

    public async Task<Guid> SaveLeaveAsync(SaveOaLeaveInput input, Guid userId)
    {
        ValidateTimeRange(input.StartAt, input.EndAt);
        if (input.DurationHours <= 0) throw new UserFriendlyException("请假时长必须大于 0。");
        var employee = await GetEmployeeAsync(userId);
        var departmentId = employee?.DeptId;
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var affected = await db.Updateable<OaLeaveRequest>()
                .SetColumns(x => new OaLeaveRequest
                {
                    LeaveType = input.LeaveType.Trim().ToUpperInvariant(),
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    DurationHours = input.DurationHours,
                    Reason = input.Reason.Trim(),
                    DepartmentId = departmentId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("请假申请不存在或当前状态不能编辑。");
            return id;
        }

        await db.Insertable(new OaLeaveRequest
        {
            Id = id,
            RequestNo = BuildRequestNo("LV", id, now),
            ApplicantUserId = userId,
            DepartmentId = departmentId,
            LeaveType = input.LeaveType.Trim().ToUpperInvariant(),
            StartAt = input.StartAt,
            EndAt = input.EndAt,
            DurationHours = input.DurationHours,
            Reason = input.Reason.Trim(),
            Status = OaRequestStatuses.Draft,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitLeaveAsync(Guid id, Guid userId)
    {
        return await workflowBridge.StartAsync(OaWorkflowBizTypes.Leave, id, userId);
    }

    public async Task CancelLeaveAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<OaLeaveRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync();
        if (row == null) throw new UserFriendlyException("请假申请不存在。");
        await CancelRequestAsync(row.Status, row.WorkflowInstanceId, userId,
            () => db.Updateable<OaLeaveRequest>()
                .SetColumns(x => new OaLeaveRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Draft)
                .ExecuteCommandAsync());
    }

    public async Task<PageResult<OaTripDto>> GetTripsAsync(OaRequestQuery input, Guid userId)
    {
        var query = db.Queryable<OaTripRequest>()
            .Where(x => x.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaTripDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                Destination = x.Destination,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                Reason = x.Reason,
                EstimatedAmount = x.EstimatedAmount,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                CreatedAt = x.CreatedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaTripDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaTripDto?> GetTripAsync(Guid id, Guid userId) =>
        await db.Queryable<OaTripRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .Select(x => new OaTripDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                Destination = x.Destination,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                Reason = x.Reason,
                EstimatedAmount = x.EstimatedAmount,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                CreatedAt = x.CreatedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt
            }).FirstAsync();

    public async Task<Guid> SaveTripAsync(SaveOaTripInput input, Guid userId)
    {
        ValidateTimeRange(input.StartAt, input.EndAt);
        var employee = await GetEmployeeAsync(userId);
        var departmentId = employee?.DeptId;
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var affected = await db.Updateable<OaTripRequest>()
                .SetColumns(x => new OaTripRequest
                {
                    Destination = input.Destination.Trim(),
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    Reason = input.Reason.Trim(),
                    EstimatedAmount = input.EstimatedAmount,
                    DepartmentId = departmentId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("出差申请不存在或当前状态不能编辑。");
            return id;
        }

        await db.Insertable(new OaTripRequest
        {
            Id = id,
            RequestNo = BuildRequestNo("TR", id, now),
            ApplicantUserId = userId,
            DepartmentId = departmentId,
            Destination = input.Destination.Trim(),
            StartAt = input.StartAt,
            EndAt = input.EndAt,
            Reason = input.Reason.Trim(),
            EstimatedAmount = input.EstimatedAmount,
            Status = OaRequestStatuses.Draft,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitTripAsync(Guid id, Guid userId)
    {
        return await workflowBridge.StartAsync(OaWorkflowBizTypes.Trip, id, userId);
    }

    public async Task CancelTripAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<OaTripRequest>().Where(x => x.Id == id && x.ApplicantUserId == userId).FirstAsync();
        if (row == null) throw new UserFriendlyException("出差申请不存在。");
        await CancelRequestAsync(row.Status, row.WorkflowInstanceId, userId,
            () => db.Updateable<OaTripRequest>()
                .SetColumns(x => new OaTripRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Draft)
                .ExecuteCommandAsync());
    }

    public async Task<PageResult<OaOvertimeDto>> GetOvertimesAsync(OaRequestQuery input, Guid userId)
    {
        var query = db.Queryable<OaOvertimeRequest>()
            .Where(x => x.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaOvertimeDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                DurationMinutes = x.DurationMinutes,
                SettlementType = x.SettlementType,
                Reason = x.Reason,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                SubmittedAt = x.SubmittedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaOvertimeDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaOvertimeDto?> GetOvertimeAsync(Guid id, Guid userId) =>
        await db.Queryable<OaOvertimeRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .Select(x => new OaOvertimeDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                DurationMinutes = x.DurationMinutes,
                SettlementType = x.SettlementType,
                Reason = x.Reason,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                SubmittedAt = x.SubmittedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt
            }).FirstAsync();

    public async Task<Guid> SaveOvertimeAsync(SaveOaOvertimeInput input, Guid userId)
    {
        ValidateTimeRange(input.StartAt, input.EndAt);
        if (input.DurationMinutes <= 0 || input.DurationMinutes > (input.EndAt - input.StartAt).TotalMinutes)
            throw new UserFriendlyException("加班时长必须大于 0 且不能超过申请时间范围。");
        var settlementType = input.SettlementType.Trim().ToUpperInvariant();
        if (settlementType is not OaOvertimeSettlementTypes.TimeOff and not OaOvertimeSettlementTypes.Payment)
            throw new UserFriendlyException("加班结算方式只支持调休或加班费。");
        var reason = input.Reason.Trim();
        if (string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("加班事由不能为空。");

        var employee = await GetEmployeeAsync(userId) ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var affected = await db.Updateable<OaOvertimeRequest>()
                .SetColumns(x => new OaOvertimeRequest
                {
                    OrgId = employee.OrgId,
                    EmployeeId = employee.Id,
                    DepartmentId = employee.DeptId,
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    DurationMinutes = input.DurationMinutes,
                    SettlementType = settlementType,
                    Reason = reason,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (affected != 1) throw new UserFriendlyException("加班申请不存在、状态不可编辑或版本已变化。");
            return id;
        }

        await db.Insertable(new OaOvertimeRequest
        {
            Id = id,
            OrgId = employee.OrgId,
            RequestNo = BuildRequestNo("OT", id, now),
            ApplicantUserId = userId,
            EmployeeId = employee.Id,
            DepartmentId = employee.DeptId,
            StartAt = input.StartAt,
            EndAt = input.EndAt,
            DurationMinutes = input.DurationMinutes,
            SettlementType = settlementType,
            Reason = reason,
            Status = OaRequestStatuses.Draft,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitOvertimeAsync(Guid id, SubmitOaOvertimeInput input, Guid userId)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var row = await db.Queryable<OaOvertimeRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("加班申请不存在。");
        if (row.Status is (OaRequestStatuses.Draft or OaRequestStatuses.Rejected) && row.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("加班申请已被其他人修改，请刷新后重试。");
        return await workflowBridge.StartAsync(OaWorkflowBizTypes.Overtime, id, userId, row.OrgId, input.CommandId);
    }

    public async Task CancelOvertimeAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<OaOvertimeRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("加班申请不存在。");
        if (row.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected)
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaOvertimeRequest>()
                .SetColumns(x => new OaOvertimeRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("加班申请状态已变化，请刷新后重试。");
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前加班申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    public async Task<PageResult<OaExpenseDto>> GetExpensesAsync(OaRequestQuery input, Guid userId)
    {
        var query = db.Queryable<OaExpenseRequest>()
            .Where(x => x.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaExpenseDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                ExpenseType = x.ExpenseType,
                TotalAmount = x.TotalAmount,
                Reason = x.Reason,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                CreatedAt = x.CreatedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaExpenseDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaExpenseDto?> GetExpenseAsync(Guid id, Guid userId)
    {
        var dto = await db.Queryable<OaExpenseRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .Select(x => new OaExpenseDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                ExpenseType = x.ExpenseType,
                TotalAmount = x.TotalAmount,
                Reason = x.Reason,
                Status = x.Status,
                WorkflowInstanceId = x.WorkflowInstanceId,
                CreatedAt = x.CreatedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt
            }).FirstAsync();
        if (dto == null) return null;
        dto.Items = await db.Queryable<OaExpenseItem>()
            .Where(x => x.RequestId == id)
            .OrderBy(x => x.ExpenseDate)
            .Select(x => new OaExpenseItemDto
            {
                Id = x.Id,
                ExpenseDate = x.ExpenseDate,
                ExpenseType = x.ExpenseType,
                Amount = x.Amount,
                Description = x.Description
            }).ToListAsync();
        var relations = await storageService.GetRelationsAsync(OaStorageBizTypes.Expense, id);
        dto.Attachments = relations
            .Where(x => x.File != null)
            .Select(x => new OaAttachmentDto
            {
                RelationId = x.Id,
                FileId = x.FileId,
                FileName = x.File!.OriginalName,
                ContentType = x.File.ContentType,
                FileSize = x.File.FileSize,
                ContentUrl = x.File.ContentUrl
            })
            .ToList();
        return dto;
    }

    public async Task<Guid> SaveExpenseAsync(SaveOaExpenseInput input, Guid userId)
    {
        if (input.Items.Count == 0) throw new UserFriendlyException("报销明细不能为空。");
        if (input.Items.Any(x => x.Amount <= 0)) throw new UserFriendlyException("报销金额必须大于 0。");
        var employee = await GetEmployeeAsync(userId);
        var departmentId = employee?.DeptId;
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var totalAmount = input.Items.Sum(x => x.Amount);

        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var affected = await db.Updateable<OaExpenseRequest>()
                    .SetColumns(x => new OaExpenseRequest
                    {
                        ExpenseType = input.ExpenseType.Trim().ToUpperInvariant(),
                        TotalAmount = totalAmount,
                        Reason = input.Reason.Trim(),
                        DepartmentId = departmentId,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                                (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
                    .ExecuteCommandAsync();
                if (affected == 0) throw new UserFriendlyException("报销申请不存在或当前状态不能编辑。");
                await db.Deleteable<OaExpenseItem>().Where(x => x.RequestId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new OaExpenseRequest
                {
                    Id = id,
                    RequestNo = BuildRequestNo("EX", id, now),
                    ApplicantUserId = userId,
                    DepartmentId = departmentId,
                    ExpenseType = input.ExpenseType.Trim().ToUpperInvariant(),
                    TotalAmount = totalAmount,
                    Reason = input.Reason.Trim(),
                    Status = OaRequestStatuses.Draft,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            var items = input.Items.Select(x => new OaExpenseItem
            {
                Id = IdGenerator.New(),
                RequestId = id,
                ExpenseDate = x.ExpenseDate,
                ExpenseType = x.ExpenseType.Trim().ToUpperInvariant(),
                Amount = x.Amount,
                Description = Normalize(x.Description)
            }).ToList();
            await db.Insertable(items).ExecuteCommandAsync();
            await storageService.SyncRelationsAsync(OaStorageBizTypes.Expense, id, input.FileIds, userId);
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> SubmitExpenseAsync(Guid id, Guid userId)
    {
        return await workflowBridge.StartAsync(OaWorkflowBizTypes.Expense, id, userId);
    }

    public async Task CancelExpenseAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<OaExpenseRequest>().Where(x => x.Id == id && x.ApplicantUserId == userId).FirstAsync();
        if (row == null) throw new UserFriendlyException("报销申请不存在。");
        await CancelRequestAsync(row.Status, row.WorkflowInstanceId, userId,
            () => db.Updateable<OaExpenseRequest>()
                .SetColumns(x => new OaExpenseRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Draft)
                .ExecuteCommandAsync());
    }

    private async Task<SEmployee?> GetEmployeeAsync(Guid userId) =>
        await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync();

    private async Task CancelRequestAsync(short status, Guid? workflowInstanceId, Guid userId, Func<Task> cancelDraft)
    {
        if (status == OaRequestStatuses.Draft)
        {
            await cancelDraft();
            return;
        }
        if (status != OaRequestStatuses.Pending || !workflowInstanceId.HasValue)
            throw new UserFriendlyException("当前申请状态不能撤销。");
        await workflowBridge.CancelAsync(workflowInstanceId.Value, userId);
    }

    private static void ValidateTimeRange(DateTime startAt, DateTime endAt)
    {
        if (endAt <= startAt) throw new UserFriendlyException("结束时间必须晚于开始时间。");
    }

    private static string BuildRequestNo(string prefix, Guid id, DateTime now) =>
        $"OA{prefix}{now:yyyyMMdd}{id:N}"[..22].ToUpperInvariant();

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
