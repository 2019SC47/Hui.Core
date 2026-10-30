using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaAssetAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<OaAssetAdminDto>> GetListAsync(Guid orgId, OaAssetAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaAsset, SEmployee>((asset, custodian) =>
                new object[] { JoinType.Inner, asset.CustodianEmployeeId == custodian.Id })
            .Where((asset, custodian) => asset.OrgId == orgId)
            .WhereIF(input.Enabled.HasValue, (asset, custodian) => asset.Enabled == input.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (asset, custodian) =>
                asset.AssetNo.Contains(keyword!) || asset.Name.Contains(keyword!) || custodian.Name.Contains(keyword!))
            .OrderBy((asset, custodian) => asset.AssetNo)
            .Select((asset, custodian) => new OaAssetAdminDto
            {
                Id = asset.Id,
                AssetNo = asset.AssetNo,
                Name = asset.Name,
                Specification = asset.Specification,
                CustodianEmployeeId = asset.CustodianEmployeeId,
                CustodianName = custodian.Name,
                Enabled = asset.Enabled,
                Revision = asset.Revision,
                CreatedAt = asset.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (rows.Count > 0)
        {
            var assetIds = rows.Select(x => x.Id).ToList();
            var borrowedIds = (await db.Queryable<OaAssetLoan>()
                .Where(x => x.OrgId == orgId && assetIds.Contains(x.AssetId) &&
                    x.ExecutionStatus == OaAssetLoanExecutionStatuses.Borrowed)
                .Select(x => x.AssetId)
                .Distinct()
                .ToListAsync()).ToHashSet();
            foreach (var row in rows)
                row.IsOnLoan = borrowedIds.Contains(row.Id);
        }
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveOaAssetInput input)
    {
        var assetNo = input.AssetNo.Trim().ToUpperInvariant();
        var name = input.Name.Trim();
        var specification = input.Specification?.Trim();
        if (string.IsNullOrWhiteSpace(assetNo) || string.IsNullOrWhiteSpace(name))
            throw new UserFriendlyException("资产编号和名称不能为空。");
        if (!await db.Queryable<SEmployee>().AnyAsync(x =>
                x.Id == input.CustodianEmployeeId && x.OrgId == orgId && x.State == 1))
            throw new UserFriendlyException("资产保管人不是当前组织有效员工。");

        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<OaAsset>().AnyAsync(x => x.Id != id && x.OrgId == orgId && x.AssetNo == assetNo))
            throw new UserFriendlyException("资产编号已存在。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var current = await db.Queryable<OaAsset>()
                    .Where(x => x.Id == id && x.OrgId == orgId)
                    .TranLock(DbLockType.Wait)
                    .FirstAsync() ?? throw new UserFriendlyException("资产不存在。");
                if (current.Revision != input.ExpectedRevision)
                    throw new UserFriendlyException("资产已被其他人修改，请刷新后重试。");

                var hasActiveLoan = await db.Queryable<OaAssetLoan>().AnyAsync(x =>
                    x.AssetId == id && x.ExecutionStatus == OaAssetLoanExecutionStatuses.Borrowed);
                if (hasActiveLoan && (!input.Enabled || current.CustodianEmployeeId != input.CustodianEmployeeId))
                    throw new UserFriendlyException("资产借出期间不能停用或更换保管人。");

                var changed = await db.Updateable<OaAsset>()
                    .SetColumns(x => new OaAsset
                    {
                        AssetNo = assetNo,
                        Name = name,
                        Specification = specification,
                        CustodianEmployeeId = input.CustodianEmployeeId,
                        Enabled = input.Enabled,
                        Revision = x.Revision + 1,
                        UpdatedBy = userId,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("资产已被其他人修改，请刷新后重试。");
            }
            else
            {
                await db.Insertable(new OaAsset
                {
                    Id = id,
                    OrgId = orgId,
                    AssetNo = assetNo,
                    Name = name,
                    Specification = specification,
                    CustodianEmployeeId = input.CustodianEmployeeId,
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
