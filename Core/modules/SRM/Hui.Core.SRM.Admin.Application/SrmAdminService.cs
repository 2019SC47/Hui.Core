using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.SRM.Entities;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.SRM.Admin;

public sealed class SrmAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ISrmAdminService, ITransientDependency
{
    private const int MaxAttachments = 10;

    public async Task<PageResult<SrmQualificationDto>> GetQualificationsAsync(Guid orgId, SrmQualificationQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var keyword = input.Keyword?.Trim();
        if (!string.IsNullOrEmpty(input.ExpireState) && !SrmExpireStates.All.Contains(input.ExpireState))
            throw new UserFriendlyException("过期状态不正确。");
        var now = DateTime.UtcNow;
        var expiryLimit = now.AddDays(SrmExpireStates.ExpiringDays);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SrmQualification>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.SupplierId.HasValue, x => x.SupplierId == input.SupplierId!.Value)
            .WhereIF(!string.IsNullOrEmpty(keyword), x =>
                x.Name.Contains(keyword!) || x.Category.Contains(keyword!) ||
                x.SupplierCode.Contains(keyword!) || x.SupplierName.Contains(keyword!))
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
            .ToPageListAsync(pageIndex, pageSize, total);
        var qualificationIds = rows.Select(x => x.Id).ToList();
        var attachmentCounts = qualificationIds.Count == 0
            ? []
            : (await db.Queryable<SrmQualificationAttachment>()
                    .Where(x => qualificationIds.Contains(x.QualificationId)).ToListAsync())
                .GroupBy(x => x.QualificationId).ToDictionary(x => x.Key, x => x.Count());
        var names = await LoadNamesAsync(orgId, rows.Select(x => x.CreatedBy).Distinct().ToList());
        var items = rows.Select(row => new SrmQualificationDto
        {
            Id = row.Id,
            SupplierId = row.SupplierId,
            SupplierCode = row.SupplierCode,
            SupplierName = row.SupplierName,
            Category = row.Category,
            Name = row.Name,
            Status = row.Status,
            EffectiveFrom = row.EffectiveFrom,
            ValidUntil = row.ValidUntil,
            ExpireState = SrmExpireStates.Of(row.ValidUntil, now),
            Remark = row.Remark,
            Revision = row.Revision,
            AttachmentCount = attachmentCounts.GetValueOrDefault(row.Id),
            CreatedBy = row.CreatedBy,
            CreatedByName = names.GetValueOrDefault(row.CreatedBy),
            CreatedAt = row.CreatedAt,
            UpdatedAt = row.UpdatedAt
        }).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<SrmQualificationDetailDto?> GetQualificationAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<SrmQualification>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        var attachments = await db.Queryable<SrmQualificationAttachment>()
            .Where(x => x.QualificationId == row.Id)
            .OrderBy(x => x.SortOrder)
            .ToListAsync();
        var names = await LoadNamesAsync(orgId, [row.CreatedBy]);
        var now = DateTime.UtcNow;
        return new SrmQualificationDetailDto
        {
            Id = row.Id,
            SupplierId = row.SupplierId,
            SupplierCode = row.SupplierCode,
            SupplierName = row.SupplierName,
            Category = row.Category,
            Name = row.Name,
            Status = row.Status,
            EffectiveFrom = row.EffectiveFrom,
            ValidUntil = row.ValidUntil,
            ExpireState = SrmExpireStates.Of(row.ValidUntil, now),
            Remark = row.Remark,
            Revision = row.Revision,
            AttachmentCount = attachments.Count,
            CreatedBy = row.CreatedBy,
            CreatedByName = names.GetValueOrDefault(row.CreatedBy),
            CreatedAt = row.CreatedAt,
            UpdatedAt = row.UpdatedAt,
            Attachments = attachments.Select(ToAttachmentDto).ToList()
        };
    }

    public async Task<SrmQualificationCommandResult> SaveQualificationAsync(Guid orgId, Guid userId, SaveQualificationInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        var category = RequireText(input.Category, "类别不能为空。", "类别过长。", 50);
        var name = RequireText(input.Name, "资质名称不能为空。", "资质名称过长。", 200);
        var remark = Optional(input.Remark, "备注过长。");
        if (input.ValidUntil.HasValue && input.ValidUntil.Value < input.EffectiveFrom)
            throw new UserFriendlyException("有效期止必须不早于生效日期。");
        var attachments = NormalizeAttachments(input.Attachments);
        var hash = Hash(input.Id.HasValue ? "update" : "create", input.SupplierId, category, name, input.EffectiveFrom, input.ValidUntil, remark, attachments);
        var replay = await db.Queryable<SrmQualification>()
            .Where(x => x.OrgId == orgId && x.CommandId == input.CommandId).FirstAsync();
        if (replay != null)
        {
            if (replay.ContentHash != hash || (input.Id.HasValue && replay.Id != input.Id.Value))
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new() { Id = replay.Id, Revision = replay.Revision, Replayed = true };
        }

        await RequireEmployeeAsync(orgId, userId);
        var files = await LoadFilesAsync(userId, attachments);
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("资质已被修改，请刷新后重试。");
            var supplier = await db.Queryable<ErpSupplier>()
                .Where(x => x.OrgId == orgId && x.Id == input.SupplierId).FirstAsync();
            if (supplier == null) throw new UserFriendlyException("供应商不存在。");
            if (await db.Queryable<SrmQualification>()
                    .AnyAsync(x => x.OrgId == orgId && x.SupplierId == input.SupplierId && x.Name == name))
                throw new UserFriendlyException("该供应商已存在同名资质记录。");
            var row = new SrmQualification
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                SupplierId = supplier.Id,
                SupplierCode = supplier.Code,
                SupplierName = supplier.Name,
                Category = category,
                Name = name,
                Status = SrmQualificationStatuses.Active,
                EffectiveFrom = input.EffectiveFrom,
                ValidUntil = input.ValidUntil,
                Remark = remark,
                CommandId = input.CommandId,
                ContentHash = hash,
                Revision = 1,
                CreatedBy = userId,
                CreatedAt = now
            };
            var ownsTransaction = !unitOfWork.IsActive;
            if (ownsTransaction) await unitOfWork.BeginAsync();
            try
            {
                await db.Insertable(row).ExecuteCommandAsync();
                await InsertAttachmentsAsync(orgId, row.Id, attachments, files);
                if (ownsTransaction) await unitOfWork.CommitAsync();
            }
            catch
            {
                if (ownsTransaction) await unitOfWork.RollbackAsync();
                throw;
            }
            return new() { Id = row.Id, Revision = 1, Replayed = false };
        }

        var current = await db.Queryable<SrmQualification>()
            .Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
            ?? throw new UserFriendlyException("资质不存在。");
        if (current.SupplierId != input.SupplierId) throw new UserFriendlyException("供应商不能修改。");
        if (await db.Queryable<SrmQualification>()
                .AnyAsync(x => x.OrgId == orgId && x.SupplierId == input.SupplierId && x.Name == name && x.Id != current.Id))
            throw new UserFriendlyException("该供应商已存在同名资质记录。");
        var affected = await db.Updateable<SrmQualification>().SetColumns(x => new SrmQualification
        {
            Category = category,
            Name = name,
            EffectiveFrom = input.EffectiveFrom,
            ValidUntil = input.ValidUntil,
            Remark = remark,
            CommandId = input.CommandId,
            ContentHash = hash,
            Revision = x.Revision + 1,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("资质已被修改，请刷新后重试。");
        var ownsUpdateTransaction = !unitOfWork.IsActive;
        if (ownsUpdateTransaction) await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<SrmQualificationAttachment>().Where(x => x.QualificationId == current.Id).ExecuteCommandAsync();
            await InsertAttachmentsAsync(orgId, current.Id, attachments, files);
            if (ownsUpdateTransaction) await unitOfWork.CommitAsync();
        }
        catch
        {
            if (ownsUpdateTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
        return new() { Id = current.Id, Revision = input.ExpectedRevision + 1, Replayed = false };
    }

    public async Task<PageResult<SrmReviewDraftDto>> GetReviewDraftsAsync(Guid orgId, SrmReviewDraftQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SrmReviewDraft>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.SupplierId.HasValue, x => x.SupplierId == input.SupplierId!.Value)
            .WhereIF(!string.IsNullOrEmpty(keyword), x =>
                x.Summary.Contains(keyword!) || x.SupplierCode.Contains(keyword!) || x.SupplierName.Contains(keyword!))
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var names = await LoadNamesAsync(orgId, rows.Select(x => x.ReviewerUserId).Distinct().ToList());
        var items = rows.Select(MapDraft).ToList();
        foreach (var item in items) item.ReviewerName = names.GetValueOrDefault(item.ReviewerUserId);
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<SrmReviewDraftDto?> GetReviewDraftAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<SrmReviewDraft>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        var names = await LoadNamesAsync(orgId, [row.ReviewerUserId]);
        var dto = MapDraft(row);
        dto.ReviewerName = names.GetValueOrDefault(row.ReviewerUserId);
        return dto;
    }

    public async Task<SrmReviewDraftDto> SaveReviewDraftAsync(Guid orgId, Guid userId, SaveReviewDraftInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        await RequireEmployeeAsync(orgId, userId);
        var summary = RequireText(input.Summary, "评审内容不能为空。", "评审内容过长。", 2000);
        var conclusion = Optional(input.Conclusion, "评审结论过长。");
        if (conclusion != null && !SrmReviewConclusions.All.Contains(conclusion))
            throw new UserFriendlyException("评审结论不正确。");
        var supplier = await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId && x.Id == input.SupplierId).FirstAsync();
        if (supplier == null) throw new UserFriendlyException("供应商不存在。");
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("评审草稿已被修改，请刷新后重试。");
            if (await db.Queryable<SrmReviewDraft>().AnyAsync(x => x.OrgId == orgId && x.SupplierId == supplier.Id))
                throw new UserFriendlyException("该供应商已存在评审草稿，请刷新后编辑。");
            var row = new SrmReviewDraft
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                SupplierId = supplier.Id,
                SupplierCode = supplier.Code,
                SupplierName = supplier.Name,
                ReviewerUserId = userId,
                Summary = summary,
                Conclusion = conclusion,
                Revision = 0,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(row).ExecuteCommandAsync();
            return MapDraft(row);
        }

        var current = await db.Queryable<SrmReviewDraft>()
            .Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
            ?? throw new UserFriendlyException("评审草稿不存在。");
        if (current.SupplierId != input.SupplierId) throw new UserFriendlyException("供应商不能修改。");
        var affected = await db.Updateable<SrmReviewDraft>().SetColumns(x => new SrmReviewDraft
        {
            Summary = summary,
            Conclusion = conclusion,
            Revision = x.Revision + 1,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("评审草稿已被修改，请刷新后重试。");
        return (await GetReviewDraftAsync(orgId, current.Id))!;
    }

    public async Task<List<SrmSupplierOptionDto>> GetSupplierOptionsAsync(Guid orgId, string? keyword)
    {
        RequireOrg(orgId);
        var text = keyword?.Trim();
        var rows = await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(text), x => x.Code.Contains(text!) || x.Name.Contains(text!))
            .OrderBy(x => x.Code)
            .Take(50)
            .Select(x => new SrmSupplierOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToListAsync();
        return rows;
    }

    private SrmReviewDraftDto MapDraft(SrmReviewDraft row) => new()
    {
        Id = row.Id,
        SupplierId = row.SupplierId,
        SupplierCode = row.SupplierCode,
        SupplierName = row.SupplierName,
        ReviewerUserId = row.ReviewerUserId,
        Summary = row.Summary,
        Conclusion = row.Conclusion,
        Revision = row.Revision,
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private async Task<Dictionary<Guid, FileStorage>> LoadFilesAsync(Guid userId, List<SrmAttachmentInput> attachments)
    {
        if (attachments.Count == 0) return [];
        var ids = attachments.Select(x => x.FileId).ToList();
        var files = await db.Queryable<FileStorage>().Where(x => ids.Contains(x.Id)).ToListAsync();
        if (files.Count != ids.Count || files.Any(x => x.CreatedBy != userId && !x.IsPublic))
            throw new UserFriendlyException("附件不存在或你没有使用权限。");
        return files.ToDictionary(x => x.Id);
    }

    private async Task InsertAttachmentsAsync(Guid orgId, Guid qualificationId, List<SrmAttachmentInput> attachments, Dictionary<Guid, FileStorage> files)
    {
        if (attachments.Count == 0) return;
        var rows = attachments.Select(input =>
        {
            var file = files[input.FileId];
            return new SrmQualificationAttachment
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                QualificationId = qualificationId,
                FileId = file.Id,
                FileName = file.OriginalName,
                FileSize = file.FileSize,
                SortOrder = input.SortOrder
            };
        }).ToList();
        await db.Insertable(rows).ExecuteCommandAsync();
    }

    private async Task RequireEmployeeAsync(Guid orgId, Guid userId)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException("你不是当前组织的在职员工。");
    }

    private async Task<Dictionary<Guid, string>> LoadNamesAsync(Guid orgId, List<Guid> userIds)
    {
        if (userIds.Count == 0) return [];
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        return employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
    }

    private static List<SrmAttachmentInput> NormalizeAttachments(List<SrmAttachmentInput>? attachments)
    {
        var rows = attachments ?? [];
        if (rows.Count > MaxAttachments) throw new UserFriendlyException("附件不能超过10个。");
        if (rows.Any(x => x.FileId == Guid.Empty)) throw new UserFriendlyException("附件不存在或你没有使用权限。");
        if (rows.Select(x => x.FileId).Distinct().Count() != rows.Count) throw new UserFriendlyException("附件不能重复。");
        if (rows.Any(x => x.SortOrder < 0) || rows.Select(x => x.SortOrder).Distinct().Count() != rows.Count)
            throw new UserFriendlyException("附件排序不正确。");
        return rows.OrderBy(x => x.SortOrder).ToList();
    }

    private static string RequireText(string? value, string emptyMessage, string lengthMessage, int maxLength)
    {
        var text = value?.Trim() ?? "";
        if (text.Length == 0) throw new UserFriendlyException(emptyMessage);
        if (text.Length > maxLength) throw new UserFriendlyException(lengthMessage);
        return text;
    }

    private static string? Optional(string? value, string lengthMessage)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > 500) throw new UserFriendlyException(lengthMessage);
        return text;
    }

    private static SrmAttachmentDto ToAttachmentDto(SrmQualificationAttachment row) => new()
    {
        FileId = row.FileId,
        FileName = row.FileName,
        FileSize = row.FileSize,
        SortOrder = row.SortOrder
    };

    private static string Hash(string action, Guid supplierId, string category, string name,
        DateTime effectiveFrom, DateTime? validUntil, string? remark, List<SrmAttachmentInput> attachments)
    {
        var body = string.Join('\n', new[]
        {
            action,
            supplierId.ToString("N"),
            category,
            name,
            effectiveFrom.ToString("O"),
            validUntil?.ToString("O") ?? "",
            remark ?? "",
            string.Join(",", attachments.Select(x => x.FileId.ToString("N") + ":" + x.SortOrder))
        });
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
    }

    private static void RequireOrg(Guid orgId)
    {
        if (orgId == Guid.Empty) throw new UnauthorizedAccessException();
    }
}
