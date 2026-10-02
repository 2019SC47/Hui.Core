using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaCertificateLoanService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    OaRequestWorkflowBridge workflowBridge) : ITransientDependency
{
    public async Task<List<OaCertificateOptionDto>> GetOptionsAsync(Guid userId)
    {
        var employee = await GetEmployeeAsync(userId);
        var today = DateTime.UtcNow.Date;
        return await db.Queryable<OaCertificate>()
            .Where(x => x.OrgId == employee.OrgId && x.Enabled && (x.ExpiresOn == null || x.ExpiresOn >= today))
            .OrderBy(x => x.Code)
            .Select(x => new OaCertificateOptionDto
            {
                Id = x.Id,
                Code = x.Code,
                Name = x.Name,
                ExpiresOn = x.ExpiresOn
            }).ToListAsync();
    }

    public async Task<PageResult<OaCertificateLoanDto>> GetListAsync(Guid userId, OaCertificateLoanQuery input)
    {
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaCertificateLoan, OaCertificate>((loan, certificate) =>
                new object[] { JoinType.Inner, loan.CertificateId == certificate.Id })
            .Where((loan, certificate) => loan.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, (loan, certificate) => loan.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus),
                (loan, certificate) => loan.ExecutionStatus == executionStatus)
            .OrderBy((loan, certificate) => loan.CreatedAt, OrderByType.Desc)
            .Select((loan, certificate) => new OaCertificateLoanDto
            {
                Id = loan.Id,
                RequestNo = loan.RequestNo,
                CertificateId = loan.CertificateId,
                CertificateCode = certificate.Code,
                CertificateName = certificate.Name,
                ExpiresOn = certificate.ExpiresOn,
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

    public async Task<OaCertificateLoanDto?> GetAsync(Guid userId, Guid id) =>
        await db.Queryable<OaCertificateLoan, OaCertificate>((loan, certificate) =>
                new object[] { JoinType.Inner, loan.CertificateId == certificate.Id })
            .Where((loan, certificate) => loan.Id == id && loan.ApplicantUserId == userId)
            .Select((loan, certificate) => new OaCertificateLoanDto
            {
                Id = loan.Id,
                RequestNo = loan.RequestNo,
                CertificateId = loan.CertificateId,
                CertificateCode = certificate.Code,
                CertificateName = certificate.Name,
                ExpiresOn = certificate.ExpiresOn,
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

    public async Task<Guid> SaveAsync(Guid userId, SaveOaCertificateLoanInput input)
    {
        if (input.CertificateId == Guid.Empty) throw new UserFriendlyException("证照不能为空。");
        if (input.ExpectedReturnAt <= DateTime.UtcNow) throw new UserFriendlyException("预计归还时间必须晚于当前时间。");

        var employee = await GetEmployeeAsync(userId);
        var today = DateTime.UtcNow.Date;
        var certificate = await db.Queryable<OaCertificate>()
            .Where(x => x.Id == input.CertificateId && x.OrgId == employee.OrgId && x.Enabled)
            .FirstAsync() ?? throw new UserFriendlyException("证照不存在、不属于当前组织或已停用。");
        if (certificate.ExpiresOn.HasValue && certificate.ExpiresOn.Value < today)
            throw new UserFriendlyException("证照已过期，不能申请借用。");

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaCertificateLoan>()
                .SetColumns(x => new OaCertificateLoan
                {
                    CertificateId = input.CertificateId,
                    ExpectedReturnAt = input.ExpectedReturnAt,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.ApplicantUserId == userId && x.OrgId == employee.OrgId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Pending &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("证照借用申请不存在、状态不可编辑或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaCertificateLoan
        {
            Id = id,
            OrgId = employee.OrgId,
            RequestNo = BuildRequestNo(id, now),
            ApplicantUserId = userId,
            EmployeeId = employee.Id,
            DepartmentId = employee.DeptId,
            CertificateId = input.CertificateId,
            ExpectedReturnAt = input.ExpectedReturnAt,
            Status = OaRequestStatuses.Draft,
            ExecutionStatus = OaCertificateLoanExecutionStatuses.Pending,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitAsync(Guid userId, Guid id, SubmitOaCertificateLoanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<OaCertificateLoan>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("证照借用申请不存在。");
        if (request.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected && request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("证照借用申请已被其他人修改，请刷新后重试。");
        return await workflowBridge.StartAsync(
            OaWorkflowBizTypes.CertificateLoan,
            id,
            userId,
            request.OrgId,
            input.CommandId);
    }

    public async Task CancelAsync(Guid userId, Guid id)
    {
        var row = await db.Queryable<OaCertificateLoan>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("证照借用申请不存在。");
        if (row.ExecutionStatus != OaCertificateLoanExecutionStatuses.Pending)
            throw new UserFriendlyException("已借出或已归还的证照借用申请不能撤销。");
        if (row.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected)
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaCertificateLoan>()
                .SetColumns(x => new OaCertificateLoan
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Pending)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("证照借用申请状态已变化，请刷新后重试。");
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前证照借用申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    public async Task BorrowAsync(Guid userId, Guid id, ConfirmOaCertificateLoanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("借出命令ID不能为空。");
        var employee = await GetEmployeeAsync(userId);
        await unitOfWork.BeginAsync();
        try
        {
            var loan = await db.Queryable<OaCertificateLoan>()
                .Where(x => x.Id == id && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("证照借用申请不存在。");
            if (loan.BorrowCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (loan.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("证照借用申请已被其他人修改，请刷新后重试。");
            if (loan.Status != OaRequestStatuses.Approved || loan.ExecutionStatus != OaCertificateLoanExecutionStatuses.Pending)
                throw new UserFriendlyException("当前证照借用申请不能办理借出。");
            if (loan.ExpectedReturnAt <= DateTime.UtcNow)
                throw new UserFriendlyException("预计归还时间已过，不能办理借出。");

            var certificate = await db.Queryable<OaCertificate>()
                .Where(x => x.Id == loan.CertificateId && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("证照不存在。");
            if (!certificate.Enabled) throw new UserFriendlyException("证照已停用，不能办理借出。");
            if (certificate.KeeperEmployeeId != employee.Id) throw new UserFriendlyException("只有证照保管员可以确认借出。");
            if (certificate.ExpiresOn.HasValue && certificate.ExpiresOn.Value < DateTime.UtcNow.Date)
                throw new UserFriendlyException("证照已过期，不能办理借出。");
            if (await db.Queryable<OaCertificateLoan>().AnyAsync(x =>
                    x.Id != id && x.OrgId == employee.OrgId && x.BorrowCommandId == input.CommandId))
                throw new UserFriendlyException("借出命令ID已用于其他申请。");
            if (await db.Queryable<OaCertificateLoan>().AnyAsync(x =>
                    x.Id != id && x.CertificateId == loan.CertificateId &&
                    x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Borrowed))
                throw new UserFriendlyException("该证照当前已被借出。");

            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaCertificateLoan>()
                .SetColumns(x => new OaCertificateLoan
                {
                    ExecutionStatus = OaCertificateLoanExecutionStatuses.Borrowed,
                    BorrowedAt = now,
                    BorrowedByUserId = userId,
                    BorrowCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Revision == input.ExpectedRevision &&
                            x.Status == OaRequestStatuses.Approved &&
                            x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Pending)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("证照借用申请状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ReturnAsync(Guid userId, Guid id, ConfirmOaCertificateLoanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("归还命令ID不能为空。");
        var employee = await GetEmployeeAsync(userId);
        await unitOfWork.BeginAsync();
        try
        {
            var loan = await db.Queryable<OaCertificateLoan>()
                .Where(x => x.Id == id && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("证照借用申请不存在。");
            if (loan.ReturnCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (loan.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("证照借用申请已被其他人修改，请刷新后重试。");
            if (loan.Status != OaRequestStatuses.Approved || loan.ExecutionStatus != OaCertificateLoanExecutionStatuses.Borrowed)
                throw new UserFriendlyException("当前证照借用申请不能办理归还。");

            var certificate = await db.Queryable<OaCertificate>()
                .Where(x => x.Id == loan.CertificateId && x.OrgId == employee.OrgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("证照不存在。");
            if (certificate.KeeperEmployeeId != employee.Id) throw new UserFriendlyException("只有证照保管员可以确认归还。");
            if (await db.Queryable<OaCertificateLoan>().AnyAsync(x =>
                    x.Id != id && x.OrgId == employee.OrgId && x.ReturnCommandId == input.CommandId))
                throw new UserFriendlyException("归还命令ID已用于其他申请。");

            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaCertificateLoan>()
                .SetColumns(x => new OaCertificateLoan
                {
                    ExecutionStatus = OaCertificateLoanExecutionStatuses.Returned,
                    ReturnedAt = now,
                    ReturnedByUserId = userId,
                    ReturnCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Revision == input.ExpectedRevision &&
                            x.Status == OaRequestStatuses.Approved &&
                            x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Borrowed)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("证照借用申请状态已变化，请刷新后重试。");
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
        $"OACERT{now:yyyyMMdd}{id:N}"[..24].ToUpperInvariant();
}
