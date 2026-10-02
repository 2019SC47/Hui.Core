using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaAssetLoanService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    OaRequestWorkflowBridge workflowBridge) : ITransientDependency
{
    public async Task<List<OaAssetOptionDto>> GetOptionsAsync(Guid userId)
    {
        var employee = await GetEmployeeAsync(userId);
        return await db.Queryable<OaAsset>()
            .Where(x => x.OrgId == employee.OrgId && x.Enabled)
            .OrderBy(x => x.AssetNo)
            .Select(x => new OaAssetOptionDto
            {
                Id = x.Id,
                AssetNo = x.AssetNo,
                Name = x.Name,
                Specification = x.Specification
            }).ToListAsync();
    }

    public async Task<PageResult<OaAssetLoanDto>> GetListAsync(Guid userId, OaAssetLoanQuery input)
    {
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaAssetLoan, OaAsset>((loan, asset) =>
                new object[] { JoinType.Inner, loan.AssetId == asset.Id })
            .Where((loan, asset) => loan.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, (loan, asset) => loan.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus),
                (loan, asset) => loan.ExecutionStatus == executionStatus)
            .OrderBy((loan, asset) => loan.CreatedAt, OrderByType.Desc)
            .Select((loan, asset) => new OaAssetLoanDto
            {
                Id = loan.Id,
                RequestNo = loan.RequestNo,
                AssetId = loan.AssetId,
                AssetNo = asset.AssetNo,
                AssetName = asset.Name,
                Specification = asset.Specification,
                Purpose = loan.Purpose,
                ExpectedReturnAt = loan.ExpectedReturnAt,
                Status = loan.Status,
                ExecutionStatus = loan.ExecutionStatus,
                WorkflowInstanceId = loan.WorkflowInstanceId,
                SubmittedAt = loan.SubmittedAt,
                ApprovedAt = loan.ApprovedAt,
                CanceledAt = loan.CanceledAt,
                BorrowedAt = loan.BorrowedAt,
                BorrowedByUserId = loan.BorrowedByUserId,
                ReturnedAt = loan.ReturnedAt,
                ReturnedByUserId = loan.ReturnedByUserId,
                Revision = loan.Revision,
                CreatedAt = loan.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaAssetLoanDto?> GetAsync(Guid userId, Guid id) =>
        await db.Queryable<OaAssetLoan, OaAsset>((loan, asset) =>
                new object[] { JoinType.Inner, loan.AssetId == asset.Id })
            .Where((loan, asset) => loan.Id == id && loan.ApplicantUserId == userId)
            .Select((loan, asset) => new OaAssetLoanDto
            {
                Id = loan.Id,
                RequestNo = loan.RequestNo,
                AssetId = loan.AssetId,
                AssetNo = asset.AssetNo,
                AssetName = asset.Name,
                Specification = asset.Specification,
                Purpose = loan.Purpose,
                ExpectedReturnAt = loan.ExpectedReturnAt,
                Status = loan.Status,
                ExecutionStatus = loan.ExecutionStatus,
                WorkflowInstanceId = loan.WorkflowInstanceId,
                SubmittedAt = loan.SubmittedAt,
                ApprovedAt = loan.ApprovedAt,
                CanceledAt = loan.CanceledAt,
                BorrowedAt = loan.BorrowedAt,
                BorrowedByUserId = loan.BorrowedByUserId,
                ReturnedAt = loan.ReturnedAt,
                ReturnedByUserId = loan.ReturnedByUserId,
                Revision = loan.Revision,
                CreatedAt = loan.CreatedAt
            }).FirstAsync();

    public async Task<Guid> SaveAsync(Guid userId, SaveOaAssetLoanInput input)
    {
        if (input.AssetId == Guid.Empty) throw new UserFriendlyException("资产不能为空。");
        if (input.ExpectedReturnAt <= DateTime.UtcNow) throw new UserFriendlyException("预计归还时间必须晚于当前时间。");
        var purpose = input.Purpose.Trim();
        if (string.IsNullOrWhiteSpace(purpose)) throw new UserFriendlyException("借用用途不能为空。");

        var employee = await GetEmployeeAsync(userId);
        if (!await db.Queryable<OaAsset>().AnyAsync(x =>
                x.Id == input.AssetId && x.OrgId == employee.OrgId && x.Enabled))
            throw new UserFriendlyException("资产不存在、不属于当前组织或已停用。");

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaAssetLoan>()
                .SetColumns(x => new OaAssetLoan
                {
                    AssetId = input.AssetId,
                    Purpose = purpose,
                    ExpectedReturnAt = input.ExpectedReturnAt,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.ApplicantUserId == userId && x.OrgId == employee.OrgId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.ExecutionStatus == OaAssetLoanExecutionStatuses.Pending &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("资产借用申请不存在、状态不可编辑或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaAssetLoan
        {
            Id = id,
            OrgId = employee.OrgId,
            RequestNo = BuildRequestNo(id, now),
            ApplicantUserId = userId,
            EmployeeId = employee.Id,
            DepartmentId = employee.DeptId,
            AssetId = input.AssetId,
            Purpose = purpose,
            ExpectedReturnAt = input.ExpectedReturnAt,
            Status = OaRequestStatuses.Draft,
            ExecutionStatus = OaAssetLoanExecutionStatuses.Pending,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitAsync(Guid userId, Guid id, SubmitOaAssetLoanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<OaAssetLoan>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("资产借用申请不存在。");
        if (request.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected && request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("资产借用申请已被其他人修改，请刷新后重试。");
        return await workflowBridge.StartAsync(
            OaWorkflowBizTypes.AssetLoan,
            id,
            userId,
            request.OrgId,
            input.CommandId);
    }

    public async Task CancelAsync(Guid userId, Guid id)
    {
        var row = await db.Queryable<OaAssetLoan>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("资产借用申请不存在。");
        if (row.ExecutionStatus != OaAssetLoanExecutionStatuses.Pending)
            throw new UserFriendlyException("已借出或已归还的资产借用申请不能撤销。");
        if (row.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected)
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaAssetLoan>()
                .SetColumns(x => new OaAssetLoan
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.ExecutionStatus == OaAssetLoanExecutionStatuses.Pending)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("资产借用申请状态已变化，请刷新后重试。");
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前资产借用申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    public async Task BorrowAsync(Guid userId, Guid id, ConfirmOaAssetLoanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("借出命令ID不能为空。");
        var employee = await GetEmployeeAsync(userId);
        await unitOfWork.BeginAsync();
        try
        {
            var loan = await db.Queryable<OaAssetLoan>()
                .Where(x => x.Id == id && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("资产借用申请不存在。");
            if (loan.BorrowCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (loan.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("资产借用申请已被其他人修改，请刷新后重试。");
            if (loan.Status != OaRequestStatuses.Approved || loan.ExecutionStatus != OaAssetLoanExecutionStatuses.Pending)
                throw new UserFriendlyException("当前资产借用申请不能办理借出。");
            if (loan.ExpectedReturnAt <= DateTime.UtcNow)
                throw new UserFriendlyException("预计归还时间已过，不能办理借出。");

            var asset = await db.Queryable<OaAsset>()
                .Where(x => x.Id == loan.AssetId && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("资产不存在。");
            if (!asset.Enabled) throw new UserFriendlyException("资产已停用，不能办理借出。");
            if (asset.CustodianEmployeeId != employee.Id) throw new UserFriendlyException("只有资产保管员可以确认借出。");
            if (await db.Queryable<OaAssetLoan>().AnyAsync(x =>
                    x.Id != id && x.OrgId == employee.OrgId && x.BorrowCommandId == input.CommandId))
                throw new UserFriendlyException("借出命令ID已用于其他申请。");
            if (await db.Queryable<OaAssetLoan>().AnyAsync(x =>
                    x.Id != id && x.AssetId == loan.AssetId &&
                    x.ExecutionStatus == OaAssetLoanExecutionStatuses.Borrowed))
                throw new UserFriendlyException("该资产当前已被借出。");

            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaAssetLoan>()
                .SetColumns(x => new OaAssetLoan
                {
                    ExecutionStatus = OaAssetLoanExecutionStatuses.Borrowed,
                    BorrowedAt = now,
                    BorrowedByUserId = userId,
                    BorrowCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Revision == input.ExpectedRevision &&
                            x.Status == OaRequestStatuses.Approved &&
                            x.ExecutionStatus == OaAssetLoanExecutionStatuses.Pending)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("资产借用申请状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ReturnAsync(Guid userId, Guid id, ConfirmOaAssetLoanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("归还命令ID不能为空。");
        var employee = await GetEmployeeAsync(userId);
        await unitOfWork.BeginAsync();
        try
        {
            var loan = await db.Queryable<OaAssetLoan>()
                .Where(x => x.Id == id && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("资产借用申请不存在。");
            if (loan.ReturnCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (loan.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("资产借用申请已被其他人修改，请刷新后重试。");
            if (loan.Status != OaRequestStatuses.Approved || loan.ExecutionStatus != OaAssetLoanExecutionStatuses.Borrowed)
                throw new UserFriendlyException("当前资产借用申请不能办理归还。");

            var asset = await db.Queryable<OaAsset>()
                .Where(x => x.Id == loan.AssetId && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("资产不存在。");
            if (asset.CustodianEmployeeId != employee.Id) throw new UserFriendlyException("只有资产保管员可以确认归还。");
            if (await db.Queryable<OaAssetLoan>().AnyAsync(x =>
                    x.Id != id && x.OrgId == employee.OrgId && x.ReturnCommandId == input.CommandId))
                throw new UserFriendlyException("归还命令ID已用于其他申请。");

            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaAssetLoan>()
                .SetColumns(x => new OaAssetLoan
                {
                    ExecutionStatus = OaAssetLoanExecutionStatuses.Returned,
                    ReturnedAt = now,
                    ReturnedByUserId = userId,
                    ReturnCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Revision == input.ExpectedRevision &&
                            x.Status == OaRequestStatuses.Approved &&
                            x.ExecutionStatus == OaAssetLoanExecutionStatuses.Borrowed)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("资产借用申请状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<SEmployee> GetEmployeeAsync(Guid userId) =>
        await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");

    private static string BuildRequestNo(Guid id, DateTime now) =>
        $"OAASSET{now:yyyyMMdd}{id:N}"[..24].ToUpperInvariant();
}
