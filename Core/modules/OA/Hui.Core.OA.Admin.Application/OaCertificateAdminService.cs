using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaCertificateAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<OaCertificateAdminDto>> GetListAsync(Guid orgId, OaCertificateAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaCertificate, SEmployee>((certificate, keeper) =>
                new object[] { JoinType.Inner, certificate.KeeperEmployeeId == keeper.Id })
            .Where((certificate, keeper) => certificate.OrgId == orgId)
            .WhereIF(input.Enabled.HasValue, (certificate, keeper) => certificate.Enabled == input.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (certificate, keeper) =>
                certificate.Code.Contains(keyword!) || certificate.Name.Contains(keyword!) || keeper.Name.Contains(keyword!))
            .OrderBy((certificate, keeper) => certificate.Code)
            .Select((certificate, keeper) => new OaCertificateAdminDto
            {
                Id = certificate.Id,
                Code = certificate.Code,
                Name = certificate.Name,
                KeeperEmployeeId = certificate.KeeperEmployeeId,
                KeeperName = keeper.Name,
                ExpiresOn = certificate.ExpiresOn,
                Enabled = certificate.Enabled,
                Revision = certificate.Revision,
                CreatedAt = certificate.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (rows.Count > 0)
        {
            var certificateIds = rows.Select(x => x.Id).ToList();
            var borrowedIds = (await db.Queryable<OaCertificateLoan>()
                .Where(x => x.OrgId == orgId && certificateIds.Contains(x.CertificateId) &&
                    x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Borrowed)
                .Select(x => x.CertificateId)
                .Distinct()
                .ToListAsync()).ToHashSet();
            foreach (var row in rows)
                row.IsOnLoan = borrowedIds.Contains(row.Id);
        }
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveOaCertificateInput input)
    {
        var code = input.Code.Trim().ToUpperInvariant();
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name))
            throw new UserFriendlyException("证照编码和名称不能为空。");
        if (!await db.Queryable<SEmployee>().AnyAsync(x =>
                x.Id == input.KeeperEmployeeId && x.OrgId == orgId && x.State == 1))
            throw new UserFriendlyException("证照保管人不是当前组织有效员工。");

        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<OaCertificate>().AnyAsync(x => x.Id != id && x.OrgId == orgId && x.Code == code))
            throw new UserFriendlyException("证照编码已存在。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var current = await db.Queryable<OaCertificate>()
                    .Where(x => x.Id == id && x.OrgId == orgId)
                    .TranLock(DbLockType.Wait)
                    .FirstAsync() ?? throw new UserFriendlyException("证照不存在。");
                if (current.Revision != input.ExpectedRevision)
                    throw new UserFriendlyException("证照已被其他人修改，请刷新后重试。");

                var hasActiveLoan = await db.Queryable<OaCertificateLoan>().AnyAsync(x =>
                    x.CertificateId == id && x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Borrowed);
                if (hasActiveLoan && (!input.Enabled || current.KeeperEmployeeId != input.KeeperEmployeeId))
                    throw new UserFriendlyException("证照借出期间不能停用或更换保管人。");

                var changed = await db.Updateable<OaCertificate>()
                    .SetColumns(x => new OaCertificate
                    {
                        Code = code,
                        Name = name,
                        KeeperEmployeeId = input.KeeperEmployeeId,
                        ExpiresOn = input.ExpiresOn,
                        Enabled = input.Enabled,
                        Revision = x.Revision + 1,
                        UpdatedBy = userId,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("证照已被其他人修改，请刷新后重试。");
            }
            else
            {
                await db.Insertable(new OaCertificate
                {
                    Id = id,
                    OrgId = orgId,
                    Code = code,
                    Name = name,
                    KeeperEmployeeId = input.KeeperEmployeeId,
                    ExpiresOn = input.ExpiresOn,
                    Enabled = input.Enabled,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
