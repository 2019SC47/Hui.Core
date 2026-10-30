using System.Security.Cryptography;
using System.Text;
using Hui.Core.Contract.Entities;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Partner;
using Hui.Core.Partner.Entities;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Contract.Admin;

public sealed class ContractAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IContractAdminService, ITransientDependency
{
    private const int MaxVersionAttachments = 20;

    public async Task<PageResult<ContractDto>> GetContractsAsync(Guid orgId, ContractQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpContract>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x =>
                x.DocumentNo.Contains(keyword!) || x.Title.Contains(keyword!))
            .WhereIF(!string.IsNullOrEmpty(input.CounterpartyType), x => x.CounterpartyType == input.CounterpartyType)
            .WhereIF(!string.IsNullOrEmpty(input.Status), x => x.Status == input.Status)
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = rows.Select(ToContractDto).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<ContractDetailDto?> GetContractAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<ErpContract>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        var versions = await db.Queryable<ErpContractVersion>()
            .Where(x => x.ContractId == row.Id)
            .OrderByDescending(x => x.VersionNo)
            .ToListAsync();
        var versionIds = versions.Select(x => x.Id).ToList();
        var attachments = versionIds.Count == 0
            ? []
            : (await db.Queryable<ContractVersionAttachment>()
                    .Where(x => versionIds.Contains(x.VersionId)).ToListAsync())
                .GroupBy(x => x.VersionId).ToDictionary(x => x.Key, x => x.OrderBy(a => a.SortOrder).ToList());
        return new ContractDetailDto
        {
            Id = row.Id,
            DocumentNo = row.DocumentNo,
            Title = row.Title,
            ContractType = row.ContractType,
            CounterpartyType = row.CounterpartyType,
            CounterpartyId = row.CounterpartyId,
            Status = row.Status,
            StartDate = row.StartDate,
            EndDate = row.EndDate,
            TotalAmount = row.TotalAmount,
            CurrencyCode = row.CurrencyCode,
            CurrentVersionId = row.CurrentVersionId,
            CreatedAt = row.CreatedAt,
            UpdatedAt = row.UpdatedAt,
            Versions = versions.Select(version => new ContractVersionDto
            {
                VersionId = version.Id,
                VersionNo = version.VersionNo,
                Terms = version.Terms,
                Amount = version.Amount,
                Checksum = version.Checksum,
                CreatedBy = version.CreatedBy,
                CreatedAt = version.CreatedAt,
                Attachments = attachments.GetValueOrDefault(version.Id, [])
                    .Select(ToAttachmentDto).ToList()
            }).ToList()
        };
    }

    public async Task SaveVersionAttachmentsAsync(Guid orgId, Guid userId, Guid contractId, Guid versionId, SaveVersionAttachmentsInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        await RequireEmployeeAsync(orgId, userId);
        var contract = await db.Queryable<ErpContract>().Where(x => x.OrgId == orgId && x.Id == contractId).FirstAsync()
            ?? throw new UserFriendlyException("合同不存在。");
        var version = await db.Queryable<ErpContractVersion>()
            .Where(x => x.ContractId == contract.Id && x.Id == versionId).FirstAsync()
            ?? throw new UserFriendlyException("合同版本不存在。");
        var attachments = NormalizeAttachments(input.Attachments);
        var files = await LoadFilesAsync(userId, attachments);
        var now = DateTime.UtcNow;
        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<ContractVersionAttachment>().Where(x => x.VersionId == version.Id).ExecuteCommandAsync();
            if (attachments.Count > 0)
            {
                await db.Insertable(attachments.Select(item =>
                {
                    var file = files[item.FileId];
                    return new ContractVersionAttachment
                    {
                        Id = IdGenerator.New(),
                        OrgId = orgId,
                        ContractId = contract.Id,
                        VersionId = version.Id,
                        FileId = file.Id,
                        FileName = file.OriginalName,
                        FileSize = file.FileSize,
                        SortOrder = item.SortOrder
                    };
                }).ToList()).ExecuteCommandAsync();
            }
            if (ownsTransaction) await unitOfWork.CommitAsync();
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<ContractGrantDto>> GetGrantsAsync(Guid orgId, Guid contractId, ContractGrantQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        await RequireContractAsync(orgId, contractId);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ContractPartnerGrant>()
            .Where(x => x.OrgId == orgId && x.ContractId == contractId)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var now = DateTime.UtcNow;
        var items = rows.Select(row => new ContractGrantDto
        {
            Id = row.Id,
            ContractId = row.ContractId,
            CompanyId = row.CompanyId,
            CompanyName = row.CompanyName,
            Status = row.Status,
            ExpiresAt = row.ExpiresAt,
            Expired = row.ExpiresAt.HasValue && row.ExpiresAt.Value <= now,
            Revision = row.Revision,
            GrantedBy = row.GrantedBy,
            CreatedAt = row.CreatedAt,
            UpdatedAt = row.UpdatedAt
        }).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<ContractGrantCommandResult> SaveGrantAsync(Guid orgId, Guid userId, Guid contractId, SaveContractGrantInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.CompanyId == Guid.Empty) throw new UserFriendlyException("企业不能为空。");
        if (input.ExpiresAt.HasValue && input.ExpiresAt.Value <= DateTime.UtcNow)
            throw new UserFriendlyException("授权到期时间必须晚于当前时间。");
        var hash = Hash(contractId, input.CompanyId, input.ExpiresAt);
        var replay = await db.Queryable<ContractPartnerGrant>()
            .Where(x => x.OrgId == orgId && x.CommandId == input.CommandId).FirstAsync();
        if (replay != null)
        {
            if (replay.ContractId != contractId || replay.ContentHash != hash)
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new() { Id = replay.Id, Revision = replay.Revision, Replayed = true };
        }

        await RequireEmployeeAsync(orgId, userId);
        await RequireContractAsync(orgId, contractId);
        var company = await db.Queryable<PartnerCompany>().Where(x => x.Id == input.CompanyId).FirstAsync()
            ?? throw new UserFriendlyException("企业不存在。");
        if (company.Status != PartnerCompanyStatuses.Active) throw new UserFriendlyException("当前企业未启用。");

        var current = await db.Queryable<ContractPartnerGrant>()
            .Where(x => x.OrgId == orgId && x.ContractId == contractId && x.CompanyId == input.CompanyId).FirstAsync();
        var now = DateTime.UtcNow;
        if (current == null)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("授权已被修改，请刷新后重试。");
            var row = new ContractPartnerGrant
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                ContractId = contractId,
                CompanyId = company.Id,
                CompanyName = company.Name,
                Status = ContractGrantStatuses.Active,
                ExpiresAt = input.ExpiresAt,
                Revision = 1,
                CommandId = input.CommandId,
                ContentHash = hash,
                GrantedBy = userId,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(row).ExecuteCommandAsync();
            return new() { Id = row.Id, Revision = 1, Replayed = false };
        }

        var affected = await db.Updateable<ContractPartnerGrant>().SetColumns(x => new ContractPartnerGrant
        {
            CompanyName = company.Name,
            Status = ContractGrantStatuses.Active,
            ExpiresAt = input.ExpiresAt,
            Revision = x.Revision + 1,
            CommandId = input.CommandId,
            ContentHash = hash,
            GrantedBy = userId,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("授权已被修改，请刷新后重试。");
        return new() { Id = current.Id, Revision = input.ExpectedRevision + 1, Replayed = false };
    }

    public async Task RevokeGrantAsync(Guid orgId, Guid userId, Guid contractId, RevokeContractGrantInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (input.CompanyId == Guid.Empty) throw new UserFriendlyException("企业不能为空。");
        await RequireEmployeeAsync(orgId, userId);
        var current = await db.Queryable<ContractPartnerGrant>()
            .Where(x => x.OrgId == orgId && x.ContractId == contractId && x.CompanyId == input.CompanyId).FirstAsync()
            ?? throw new UserFriendlyException("授权不存在。");
        var now = DateTime.UtcNow;
        var affected = await db.Updateable<ContractPartnerGrant>().SetColumns(x => new ContractPartnerGrant
        {
            Status = ContractGrantStatuses.Revoked,
            Revision = x.Revision + 1,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("授权已被修改，请刷新后重试。");
    }

    private async Task RequireContractAsync(Guid orgId, Guid contractId)
    {
        if (!await db.Queryable<ErpContract>().AnyAsync(x => x.OrgId == orgId && x.Id == contractId))
            throw new UserFriendlyException("合同不存在。");
    }

    private async Task<Dictionary<Guid, FileStorage>> LoadFilesAsync(Guid userId, List<ContractVersionAttachmentInput> attachments)
    {
        if (attachments.Count == 0) return [];
        var ids = attachments.Select(x => x.FileId).ToList();
        var files = await db.Queryable<FileStorage>().Where(x => ids.Contains(x.Id)).ToListAsync();
        if (files.Count != ids.Count || files.Any(x => x.CreatedBy != userId && !x.IsPublic))
            throw new UserFriendlyException("附件不存在或你没有使用权限。");
        return files.ToDictionary(x => x.Id);
    }

    private async Task RequireEmployeeAsync(Guid orgId, Guid userId)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException("你不是当前组织的在职员工。");
    }

    private static List<ContractVersionAttachmentInput> NormalizeAttachments(List<ContractVersionAttachmentInput>? attachments)
    {
        var rows = attachments ?? [];
        if (rows.Count > MaxVersionAttachments) throw new UserFriendlyException("附件不能超过20个。");
        if (rows.Any(x => x.FileId == Guid.Empty)) throw new UserFriendlyException("附件不存在或你没有使用权限。");
        if (rows.Select(x => x.FileId).Distinct().Count() != rows.Count) throw new UserFriendlyException("附件不能重复。");
        if (rows.Any(x => x.SortOrder < 0) || rows.Select(x => x.SortOrder).Distinct().Count() != rows.Count)
            throw new UserFriendlyException("附件排序不正确。");
        return rows.OrderBy(x => x.SortOrder).ToList();
    }

    private static ContractDto ToContractDto(ErpContract row) => new()
    {
        Id = row.Id,
        DocumentNo = row.DocumentNo,
        Title = row.Title,
        ContractType = row.ContractType,
        CounterpartyType = row.CounterpartyType,
        CounterpartyId = row.CounterpartyId,
        Status = row.Status,
        StartDate = row.StartDate,
        EndDate = row.EndDate,
        TotalAmount = row.TotalAmount,
        CurrencyCode = row.CurrencyCode,
        CurrentVersionId = row.CurrentVersionId,
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private static ContractAttachmentDto ToAttachmentDto(ContractVersionAttachment row) => new()
    {
        FileId = row.FileId,
        FileName = row.FileName,
        FileSize = row.FileSize,
        SortOrder = row.SortOrder
    };

    private static string Hash(Guid contractId, Guid companyId, DateTime? expiresAt)
    {
        var body = string.Join('\n', contractId.ToString("N"), companyId.ToString("N"), expiresAt?.ToString("O") ?? "");
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
    }

    private static void RequireOrg(Guid orgId)
    {
        if (orgId == Guid.Empty) throw new UnauthorizedAccessException();
    }
}
