using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaVisitorRequestService(
    ISqlSugarClient db,
    OaRequestWorkflowBridge workflowBridge) : ITransientDependency
{
    public async Task<List<OaVisitorHostOptionDto>> GetHostsAsync(Guid userId)
    {
        var employee = await GetEmployeeAsync(userId);
        return await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == employee.OrgId && x.State == 1)
            .OrderBy(x => x.Name)
            .Select(x => new OaVisitorHostOptionDto { Id = x.Id, Name = x.Name })
            .ToListAsync();
    }

    public async Task<PageResult<OaVisitorRequestDto>> GetListAsync(Guid userId, OaVisitorRequestQuery input)
    {
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaVisitorRequest, SEmployee>((request, host) =>
                new object[] { JoinType.Inner, request.HostEmployeeId == host.Id })
            .Where((request, host) => request.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, (request, host) => request.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus), (request, host) => request.ExecutionStatus == executionStatus)
            .OrderBy((request, host) => request.CreatedAt, OrderByType.Desc)
            .Select((request, host) => new OaVisitorRequestDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                VisitorName = request.VisitorName,
                Contact = request.Contact,
                HostEmployeeId = request.HostEmployeeId,
                HostEmployeeName = host.Name,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                ArrivedAt = request.ArrivedAt,
                LeftAt = request.LeftAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaVisitorRequestDto?> GetAsync(Guid userId, Guid id) =>
        await db.Queryable<OaVisitorRequest, SEmployee>((request, host) =>
                new object[] { JoinType.Inner, request.HostEmployeeId == host.Id })
            .Where((request, host) => request.Id == id && request.ApplicantUserId == userId)
            .Select((request, host) => new OaVisitorRequestDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                VisitorName = request.VisitorName,
                Contact = request.Contact,
                HostEmployeeId = request.HostEmployeeId,
                HostEmployeeName = host.Name,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                ArrivedAt = request.ArrivedAt,
                LeftAt = request.LeftAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).FirstAsync();

    public async Task<Guid> SaveAsync(Guid userId, SaveOaVisitorRequestInput input)
    {
        Validate(input);
        var employee = await GetEmployeeAsync(userId);
        if (!await db.Queryable<SEmployee>().AnyAsync(x =>
                x.Id == input.HostEmployeeId && x.OrgId == employee.OrgId && x.State == 1))
            throw new UserFriendlyException("受访人不是当前组织有效员工。");

        var visitorName = input.VisitorName.Trim();
        var contact = string.IsNullOrWhiteSpace(input.Contact) ? null : input.Contact.Trim();
        var purpose = input.Purpose.Trim();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaVisitorRequest>()
                .SetColumns(x => new OaVisitorRequest
                {
                    VisitorName = visitorName,
                    Contact = contact,
                    HostEmployeeId = input.HostEmployeeId,
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    Purpose = purpose,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.ApplicantUserId == userId && x.OrgId == employee.OrgId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.ExecutionStatus == OaVisitorExecutionStatuses.Pending &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("访客申请不存在、状态不可编辑或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaVisitorRequest
        {
            Id = id,
            OrgId = employee.OrgId,
            RequestNo = BuildRequestNo(id, now),
            ApplicantUserId = userId,
            EmployeeId = employee.Id,
            DepartmentId = employee.DeptId,
            VisitorName = visitorName,
            Contact = contact,
            HostEmployeeId = input.HostEmployeeId,
            StartAt = input.StartAt,
            EndAt = input.EndAt,
            Purpose = purpose,
            Status = OaRequestStatuses.Draft,
            ExecutionStatus = OaVisitorExecutionStatuses.Pending,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitAsync(Guid userId, Guid id, SubmitOaVisitorRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<OaVisitorRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("访客申请不存在。");
        if (request.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected && request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("访客申请已被其他人修改，请刷新后重试。");
        return await workflowBridge.StartAsync(OaWorkflowBizTypes.Visitor, id, userId, request.OrgId, input.CommandId);
    }

    public async Task CancelAsync(Guid userId, Guid id)
    {
        var row = await db.Queryable<OaVisitorRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("访客申请不存在。");
        if (row.ExecutionStatus != OaVisitorExecutionStatuses.Pending)
            throw new UserFriendlyException("访客已到访或离开，不能撤销申请。");
        if (row.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected)
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaVisitorRequest>()
                .SetColumns(x => new OaVisitorRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.ExecutionStatus == OaVisitorExecutionStatuses.Pending)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("访客申请状态已变化，请刷新后重试。");
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前访客申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    private async Task<SEmployee> GetEmployeeAsync(Guid userId) =>
        await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");

    private static void Validate(SaveOaVisitorRequestInput input)
    {
        if (input.HostEmployeeId == Guid.Empty) throw new UserFriendlyException("受访人不能为空。");
        if (input.EndAt <= input.StartAt) throw new UserFriendlyException("访客结束时间必须晚于开始时间。");
        if (input.EndAt <= DateTime.UtcNow) throw new UserFriendlyException("访客结束时间必须晚于当前时间。");
        if (string.IsNullOrWhiteSpace(input.VisitorName)) throw new UserFriendlyException("访客姓名不能为空。");
        if (string.IsNullOrWhiteSpace(input.Purpose)) throw new UserFriendlyException("来访事由不能为空。");
    }

    private static string BuildRequestNo(Guid id, DateTime now) =>
        $"OAVIS{now:yyyyMMdd}{id:N}"[..24].ToUpperInvariant();
}
