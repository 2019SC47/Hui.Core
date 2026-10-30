using Hui.Core.Contract.Entities;
using Hui.Core.ERP.Entities;
using Hui.Core.Paging;
using Hui.Core.Partner;
using Hui.Core.Partner.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Application.Services;

namespace Hui.Core.Contract.Partner;

public class PartnerContractService(ISqlSugarClient db) : ApplicationService, IPartnerContractService
{
    public async Task<PageResult<PartnerContractDto>> GetListAsync(Guid userId, Guid companyId, PartnerContractQuery input)
    {
        var company = await ValidateAccessAsync(userId, companyId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var keyword = input.Keyword?.Trim();
        var now = DateTime.UtcNow;
        RefAsync<int> total = 0;
        var rows = await GetVisibleQuery(companyId, now)
            .WhereIF(!string.IsNullOrEmpty(keyword), x =>
                x.DocumentNo.Contains(keyword!) || x.Title.Contains(keyword!))
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = rows.Select(row => new PartnerContractDto
        {
            Id = row.Id,
            DocumentNo = row.DocumentNo,
            Title = row.Title,
            Status = row.Status,
            StartDate = row.StartDate,
            EndDate = row.EndDate,
            CompanyId = company.Id,
            CompanyName = company.Name
        }).ToList();
        await FillCurrentVersionAsync(items);
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<PartnerContractDetailDto> GetDetailAsync(Guid userId, Guid companyId, Guid id)
    {
        var company = await ValidateAccessAsync(userId, companyId);
        var now = DateTime.UtcNow;
        var row = await GetVisibleQuery(companyId, now)
            .Where(x => x.Id == id)
            .FirstAsync() ?? throw new UserFriendlyException("合同不存在或无权访问。");
        var hasGrant = await HasActiveGrantAsync(id, companyId, now);
        var versions = await db.Queryable<ErpContractVersion>()
            .Where(x => x.ContractId == row.Id)
            .WhereIF(!hasGrant, x => x.Id == row.CurrentVersionId)
            .OrderByDescending(x => x.VersionNo)
            .ToListAsync();
        var versionIds = versions.Select(x => x.Id).ToList();
        var attachments = versionIds.Count == 0
            ? []
            : (await db.Queryable<ContractVersionAttachment>()
                    .Where(x => versionIds.Contains(x.VersionId)).ToListAsync())
                .GroupBy(x => x.VersionId).ToDictionary(
                    x => x.Key, x => x.OrderBy(a => a.SortOrder).ToList());
        return new PartnerContractDetailDto
        {
            Id = row.Id,
            DocumentNo = row.DocumentNo,
            Title = row.Title,
            Status = row.Status,
            StartDate = row.StartDate,
            EndDate = row.EndDate,
            CompanyId = company.Id,
            CompanyName = company.Name,
            Versions = versions.Select(version => new PartnerContractVersionDto
            {
                VersionId = version.Id,
                VersionNo = version.VersionNo,
                CreatedAt = version.CreatedAt,
                Attachments = attachments.GetValueOrDefault(version.Id, [])
                    .Select(a => new PartnerAttachmentDto
                    {
                        FileId = a.FileId,
                        FileName = a.FileName,
                        FileSize = a.FileSize,
                        SortOrder = a.SortOrder
                    }).ToList()
            }).ToList()
        };
    }

    private ISugarQueryable<ErpContract> GetVisibleQuery(Guid companyId, DateTime now) =>
        db.Queryable<ErpContract>()
            .Where(x => x.CounterpartyId == companyId ||
                SqlFunc.Subqueryable<ContractPartnerGrant>()
                    .Where(g => g.ContractId == x.Id && g.CompanyId == companyId &&
                        g.Status == ContractGrantStatuses.Active &&
                        (g.ExpiresAt == null || g.ExpiresAt > now))
                    .Any());

    private async Task<bool> HasActiveGrantAsync(Guid contractId, Guid companyId, DateTime now) =>
        await db.Queryable<ContractPartnerGrant>()
            .AnyAsync(x => x.ContractId == contractId && x.CompanyId == companyId &&
                x.Status == ContractGrantStatuses.Active &&
                (x.ExpiresAt == null || x.ExpiresAt > now));

    private async Task FillCurrentVersionAsync(List<PartnerContractDto> items)
    {
        var contractRows = await db.Queryable<ErpContract>()
            .Where(x => items.Select(i => i.Id).Contains(x.Id))
            .Select(x => new { x.Id, x.CurrentVersionId })
            .ToListAsync();
        var currentVersionIds = contractRows.Where(x => x.CurrentVersionId.HasValue)
            .Select(x => x.CurrentVersionId!.Value).Distinct().ToList();
        if (currentVersionIds.Count == 0) return;
        var versionNos = (await db.Queryable<ErpContractVersion>()
                .Where(x => currentVersionIds.Contains(x.Id))
                .Select(x => new { x.Id, x.VersionNo }).ToListAsync())
            .ToDictionary(x => x.Id, x => x.VersionNo);
        var counts = (await db.Queryable<ContractVersionAttachment>()
                .Where(x => currentVersionIds.Contains(x.VersionId)).ToListAsync())
            .GroupBy(x => x.VersionId).ToDictionary(x => x.Key, x => x.Count());
        foreach (var item in items)
        {
            var row = contractRows.FirstOrDefault(x => x.Id == item.Id);
            if (row?.CurrentVersionId.HasValue != true) continue;
            item.VersionNo = versionNos.GetValueOrDefault(row.CurrentVersionId!.Value);
            item.AttachmentCount = counts.GetValueOrDefault(row.CurrentVersionId.Value);
        }
    }

    private async Task<PartnerCompany> ValidateAccessAsync(Guid userId, Guid companyId)
    {
        if (companyId == Guid.Empty || userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (!await db.Queryable<PartnerCompanyMember>()
                .AnyAsync(x => x.UserId == userId && x.CompanyId == companyId && x.Status == PartnerMemberStatuses.Active))
            throw new UserFriendlyException("你不是该企业的有效成员。");
        var company = await db.Queryable<PartnerCompany>()
                .Where(x => x.Id == companyId && x.Status == PartnerCompanyStatuses.Active).FirstAsync()
            ?? throw new UserFriendlyException("当前企业未启用。");
        return company;
    }
}
