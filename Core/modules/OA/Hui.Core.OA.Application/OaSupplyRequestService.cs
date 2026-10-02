using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaSupplyRequestService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    OaRequestWorkflowBridge workflowBridge) : ITransientDependency
{
    public async Task<List<OaSupplyOptionDto>> GetOptionsAsync(Guid userId)
    {
        var employee = await GetEmployeeAsync(userId);
        return await db.Queryable<OaSupply>()
            .Where(x => x.OrgId == employee.OrgId && x.Enabled)
            .OrderBy(x => x.Code)
            .Select(x => new OaSupplyOptionDto
            {
                Id = x.Id,
                Code = x.Code,
                Name = x.Name,
                Unit = x.Unit,
                BalanceQty = x.BalanceQty
            }).ToListAsync();
    }

    public async Task<PageResult<OaSupplyRequestDto>> GetListAsync(Guid userId, OaSupplyRequestQuery input)
    {
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaSupplyRequest>()
            .Where(x => x.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus), x => x.ExecutionStatus == executionStatus)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaSupplyRequestDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                Purpose = x.Purpose,
                Status = x.Status,
                ExecutionStatus = x.ExecutionStatus,
                WorkflowInstanceId = x.WorkflowInstanceId,
                SubmittedAt = x.SubmittedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt,
                IssuedAt = x.IssuedAt,
                IssuedBy = x.IssuedBy,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaSupplyRequestDto?> GetAsync(Guid userId, Guid id)
    {
        var dto = await db.Queryable<OaSupplyRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .Select(x => new OaSupplyRequestDto
            {
                Id = x.Id,
                RequestNo = x.RequestNo,
                Purpose = x.Purpose,
                Status = x.Status,
                ExecutionStatus = x.ExecutionStatus,
                WorkflowInstanceId = x.WorkflowInstanceId,
                SubmittedAt = x.SubmittedAt,
                ApprovedAt = x.ApprovedAt,
                CanceledAt = x.CanceledAt,
                IssuedAt = x.IssuedAt,
                IssuedBy = x.IssuedBy,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt
            }).FirstAsync();
        if (dto == null) return null;
        dto.Items = await LoadItemsAsync(id);
        return dto;
    }

    public async Task<Guid> SaveAsync(Guid userId, SaveOaSupplyRequestInput input)
    {
        if (input.Items.Count is 0 or > 200) throw new UserFriendlyException("领用明细不能为空且最多 200 行。");
        if (input.Items.Any(x => x.Quantity <= 0)) throw new UserFriendlyException("领用数量必须大于零。");
        if (input.Items.Select(x => x.SupplyId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("同一办公用品只能填写一行。");
        var purpose = input.Purpose.Trim();
        if (string.IsNullOrWhiteSpace(purpose)) throw new UserFriendlyException("领用事由不能为空。");

        var employee = await GetEmployeeAsync(userId);
        var supplyIds = input.Items.Select(x => x.SupplyId).ToList();
        var validCount = await db.Queryable<OaSupply>()
            .CountAsync(x => x.OrgId == employee.OrgId && x.Enabled && supplyIds.Contains(x.Id));
        if (validCount != supplyIds.Count) throw new UserFriendlyException("领用明细包含不存在、跨组织或已停用的办公用品。");

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var changed = await db.Updateable<OaSupplyRequest>()
                    .SetColumns(x => new OaSupplyRequest
                    {
                        Purpose = purpose,
                        Revision = x.Revision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.ApplicantUserId == userId && x.OrgId == employee.OrgId &&
                                (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                                x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("领用申请不存在、状态不可编辑或版本已变化。");
                await db.Deleteable<OaSupplyRequestItem>().Where(x => x.RequestId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new OaSupplyRequest
                {
                    Id = id,
                    OrgId = employee.OrgId,
                    RequestNo = BuildRequestNo(id, now),
                    ApplicantUserId = userId,
                    EmployeeId = employee.Id,
                    DepartmentId = employee.DeptId,
                    Purpose = purpose,
                    Status = OaRequestStatuses.Draft,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            await db.Insertable(input.Items.Select((item, index) => new OaSupplyRequestItem
            {
                Id = IdGenerator.New(),
                RequestId = id,
                LineNo = index + 1,
                SupplyId = item.SupplyId,
                Quantity = item.Quantity
            }).ToList()).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> SubmitAsync(Guid userId, Guid id, SubmitOaSupplyRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<OaSupplyRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("领用申请不存在。");
        if (request.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前领用申请状态不能提交审批。");
        if (request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("领用申请已被其他人修改，请刷新后重试。");
        if (!await db.Queryable<OaSupplyRequestItem>().AnyAsync(x => x.RequestId == id))
            throw new UserFriendlyException("领用申请明细为空，不能提交审批。");
        return await workflowBridge.StartAsync(OaWorkflowBizTypes.Supply, id, userId, request.OrgId, input.CommandId);
    }

    public async Task CancelAsync(Guid userId, Guid id)
    {
        var row = await db.Queryable<OaSupplyRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("领用申请不存在。");
        if (row.ExecutionStatus == "ISSUED") throw new UserFriendlyException("已发放的领用申请不能撤销。");
        if (row.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected)
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaSupplyRequest>()
                .SetColumns(x => new OaSupplyRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("领用申请状态已变化，请刷新后重试。");
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前领用申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    private async Task<SEmployee> GetEmployeeAsync(Guid userId) =>
        await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");

    private Task<List<OaSupplyRequestItemDto>> LoadItemsAsync(Guid requestId) =>
        db.Queryable<OaSupplyRequestItem, OaSupply>((item, supply) =>
                new object[] { JoinType.Inner, item.SupplyId == supply.Id })
            .Where((item, supply) => item.RequestId == requestId)
            .OrderBy((item, supply) => item.LineNo)
            .Select((item, supply) => new OaSupplyRequestItemDto
            {
                Id = item.Id,
                LineNo = item.LineNo,
                SupplyId = item.SupplyId,
                SupplyCode = supply.Code,
                SupplyName = supply.Name,
                Unit = supply.Unit,
                Quantity = item.Quantity,
                IssuedQuantity = item.IssuedQuantity
            }).ToListAsync();

    private static string BuildRequestNo(Guid id, DateTime now) =>
        $"OASUP{now:yyyyMMdd}{id:N}"[..24].ToUpperInvariant();
}
