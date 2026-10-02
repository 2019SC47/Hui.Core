using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaSealRequestService(
    ISqlSugarClient db,
    OaRequestWorkflowBridge workflowBridge) : ITransientDependency
{
    public async Task<List<OaSealOptionDto>> GetSealOptionsAsync(Guid userId)
    {
        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");
        return await db.Queryable<OaSeal>()
            .Where(x => x.OrgId == employee.OrgId && x.Enabled)
            .OrderBy(x => x.Code)
            .Select(x => new OaSealOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToListAsync();
    }

    public async Task<PageResult<OaSealRequestDto>> GetListAsync(Guid userId, OaSealRequestQuery input)
    {
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaSealRequest, OaSeal>((request, seal) =>
                new object[] { JoinType.Inner, request.SealId == seal.Id })
            .Where((request, seal) => request.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, (request, seal) => request.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus),
                (request, seal) => request.ExecutionStatus == executionStatus)
            .OrderBy((request, seal) => request.CreatedAt, OrderByType.Desc)
            .Select((request, seal) => new OaSealRequestDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                SealId = request.SealId,
                SealCode = seal.Code,
                SealName = seal.Name,
                DocumentTitle = request.DocumentTitle,
                Copies = request.Copies,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                UsedAt = request.UsedAt,
                UsedBy = request.UsedBy,
                ActualCopies = request.ActualCopies,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaSealRequestDto?> GetAsync(Guid userId, Guid id) =>
        await db.Queryable<OaSealRequest, OaSeal>((request, seal) =>
                new object[] { JoinType.Inner, request.SealId == seal.Id })
            .Where((request, seal) => request.Id == id && request.ApplicantUserId == userId)
            .Select((request, seal) => new OaSealRequestDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                SealId = request.SealId,
                SealCode = seal.Code,
                SealName = seal.Name,
                DocumentTitle = request.DocumentTitle,
                Copies = request.Copies,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                UsedAt = request.UsedAt,
                UsedBy = request.UsedBy,
                ActualCopies = request.ActualCopies,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).FirstAsync();

    public async Task<Guid> SaveAsync(Guid userId, SaveOaSealRequestInput input)
    {
        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");

        if (!await db.Queryable<OaSeal>()
                .AnyAsync(x => x.Id == input.SealId && x.OrgId == employee.OrgId && x.Enabled))
            throw new UserFriendlyException("印章不存在、不属于当前组织或已停用。");

        var title = input.DocumentTitle.Trim();
        var purpose = input.Purpose.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("用印文件标题不能为空。");
        if (string.IsNullOrWhiteSpace(purpose)) throw new UserFriendlyException("用印事由不能为空。");
        if (input.Copies <= 0) throw new UserFriendlyException("用印份数必须大于零。");

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaSealRequest>()
                .SetColumns(x => new OaSealRequest
                {
                    SealId = input.SealId,
                    DocumentTitle = title,
                    Copies = input.Copies,
                    Purpose = purpose,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.ApplicantUserId == userId && x.OrgId == employee.OrgId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("用印申请不存在、状态不可编辑或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaSealRequest
        {
            Id = id,
            OrgId = employee.OrgId,
            RequestNo = BuildRequestNo(id, now),
            ApplicantUserId = userId,
            EmployeeId = employee.Id,
            DepartmentId = employee.DeptId,
            SealId = input.SealId,
            DocumentTitle = title,
            Copies = input.Copies,
            Purpose = purpose,
            Status = OaRequestStatuses.Draft,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitAsync(Guid userId, Guid id, SubmitOaSealRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<OaSealRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("用印申请不存在。");
        if (request.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前用印申请状态不能提交审批。");
        if (request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("用印申请已被其他人修改，请刷新后重试。");
        return await workflowBridge.StartAsync(
            OaWorkflowBizTypes.Seal,
            id,
            userId,
            request.OrgId,
            input.CommandId);
    }

    public async Task CancelAsync(Guid userId, Guid id)
    {
        var row = await db.Queryable<OaSealRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("用印申请不存在。");
        if (row.ExecutionStatus == "EXECUTED") throw new UserFriendlyException("已执行用印的申请不能撤销。");
        if (row.Status == OaRequestStatuses.Draft)
        {
            await db.Updateable<OaSealRequest>()
                .SetColumns(x => new OaSealRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = DateTime.UtcNow,
                    Revision = x.Revision + 1,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Draft)
                .ExecuteCommandAsync();
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前用印申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    private static string BuildRequestNo(Guid id, DateTime now) =>
        $"OASEAL{now:yyyyMMdd}{id:N}"[..24].ToUpperInvariant();
}
