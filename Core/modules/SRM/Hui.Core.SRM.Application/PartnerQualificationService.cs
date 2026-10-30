using Hui.Core.Paging;
using Hui.Core.Partner;
using Hui.Core.Partner.Entities;
using Hui.Core.SRM.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Application.Services;

namespace Hui.Core.SRM.Partner;

public class PartnerQualificationService(ISqlSugarClient db) : ApplicationService, IPartnerQualificationService
{
    public async Task<PageResult<PartnerQualificationDto>> GetListAsync(Guid userId, Guid companyId, PartnerQualificationQuery input)
    {
        await ValidateAccessAsync(userId, companyId);
        if (!string.IsNullOrEmpty(input.ExpireState) && !SrmExpireStates.All.Contains(input.ExpireState))
            throw new UserFriendlyException("过期状态不正确。");
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var keyword = input.Keyword?.Trim();
        var now = DateTime.UtcNow;
        var expiryLimit = now.AddDays(SrmExpireStates.ExpiringDays);
        RefAsync<int> total = 0;
        var rows = await GetVisibleQuery(companyId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x =>
                x.Name.Contains(keyword!) || x.Category.Contains(keyword!))
            .WhereIF(input.ExpireState == SrmExpireStates.Expired,
                x => x.ValidUntil != null && x.ValidUntil < now)
            .WhereIF(input.ExpireState == SrmExpireStates.Expiring,
                x => x.ValidUntil != null && x.ValidUntil >= now && x.ValidUntil <= expiryLimit)
            .WhereIF(input.ExpireState == SrmExpireStates.Valid,
                x => x.ValidUntil != null && x.ValidUntil > expiryLimit)
            .WhereIF(input.ExpireState == SrmExpireStates.None, x => x.ValidUntil == null)
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .Select(x => new PartnerQualificationDto
            {
                Id = x.Id,
                Name = x.Name,
                Category = x.Category,
                EffectiveFrom = x.EffectiveFrom,
                ValidUntil = x.ValidUntil,
                ExpireState = "",
                AttachmentCount = SqlFunc.Subqueryable<SrmQualificationAttachment>()
                    .Where(a => a.QualificationId == x.Id).Count(),
                UpdatedAt = x.UpdatedAt
            })
            .ToPageListAsync(pageIndex, pageSize, total);
        foreach (var item in rows) item.ExpireState = SrmExpireStates.Of(item.ValidUntil, now);
        return new(rows, total.Value, pageIndex, pageSize);
    }

    public async Task<PartnerQualificationDetailDto> GetDetailAsync(Guid userId, Guid companyId, Guid id)
    {
        await ValidateAccessAsync(userId, companyId);
        var row = await GetVisibleQuery(companyId)
            .Where(x => x.Id == id)
            .Select(x => new PartnerQualificationDetailDto
            {
                Id = x.Id,
                Name = x.Name,
                Category = x.Category,
                EffectiveFrom = x.EffectiveFrom,
                ValidUntil = x.ValidUntil,
                ExpireState = "",
                AttachmentCount = SqlFunc.Subqueryable<SrmQualificationAttachment>()
                    .Where(a => a.QualificationId == x.Id).Count(),
                UpdatedAt = x.UpdatedAt
            })
            .FirstAsync() ?? throw new UserFriendlyException("资质不存在或无权访问。");
        row.ExpireState = SrmExpireStates.Of(row.ValidUntil, DateTime.UtcNow);
        row.Attachments = await db.Queryable<SrmQualificationAttachment>()
            .Where(x => x.QualificationId == row.Id)
            .OrderBy(x => x.SortOrder)
            .Select(x => new PartnerAttachmentDto
            {
                FileId = x.FileId,
                FileName = x.FileName,
                FileSize = x.FileSize,
                SortOrder = x.SortOrder
            })
            .ToListAsync();
        return row;
    }

    private ISugarQueryable<SrmQualification> GetVisibleQuery(Guid companyId) =>
        db.Queryable<SrmQualification>()
            .Where(x => x.Status == SrmQualificationStatuses.Active)
            .Where(x => SqlFunc.Subqueryable<PartnerCompanyBinding>()
                .Where(b => b.CompanyId == companyId && b.BindingType == PartnerBindingTypes.Supplier &&
                    b.Status == "active" && b.OrgId == x.OrgId && b.BusinessId == x.SupplierId)
                .Any());

    private async Task ValidateAccessAsync(Guid userId, Guid companyId)
    {
        if (companyId == Guid.Empty || userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (!await db.Queryable<PartnerCompanyMember>()
                .AnyAsync(x => x.UserId == userId && x.CompanyId == companyId && x.Status == PartnerMemberStatuses.Active))
            throw new UserFriendlyException("你不是该企业的有效成员。");
        if (!await db.Queryable<PartnerCompany>()
                .AnyAsync(x => x.Id == companyId && x.Status == PartnerCompanyStatuses.Active))
            throw new UserFriendlyException("当前企业未启用。");
        if (!await db.Queryable<PartnerCompanyBinding>()
                .AnyAsync(x => x.CompanyId == companyId && x.BindingType == PartnerBindingTypes.Supplier && x.Status == "active"))
            throw new UserFriendlyException("当前企业未绑定任何有效供应商身份。");
    }
}
