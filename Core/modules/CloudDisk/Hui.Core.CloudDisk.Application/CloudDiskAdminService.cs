using Hui.Core.CloudDisk.Entities;
using Hui.Core.Paging;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CloudDisk;

public sealed class CloudDiskAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    FtpStorageClient ftp,
    CloudDiskService diskService) : ITransientDependency
{
    public async Task<PageResult<CloudDiskAdminFileDto>> GetFilesAsync(CloudDiskAdminFileQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var extension = NormalizeExtension(input.Extension);
        var userId = input.UserId.GetValueOrDefault();
        var minSizeBytes = input.MinSizeBytes.GetValueOrDefault();
        var query = db.Queryable<DiskEntry>()
            .Where(x => x.EntryType == DiskEntryTypes.File)
            .WhereIF(!input.IncludeDeleted, x => x.DeletedAt == null)
            .WhereIF(input.UserId.HasValue, x => x.UserId == userId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(extension), x => x.Name.EndsWith(extension!))
            .WhereIF(input.MinSizeBytes.HasValue, x => (x.FileSize ?? 0) >= minSizeBytes)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (rows.Count == 0) return new PageResult<CloudDiskAdminFileDto>([], total.Value, input.PageIndex, input.PageSize);

        var userIds = rows.Select(x => x.UserId).Distinct().ToList();
        var users = await db.Queryable<SUser>().Where(x => userIds.Contains(x.Id)).Select(x => new { x.Id, x.Account }).ToListAsync();
        var userMap = users.ToDictionary(x => x.Id, x => x.Account);
        var entryIds = rows.Select(x => x.Id).ToList();
        var shares = await db.Queryable<DiskShare>().Where(x => entryIds.Contains(x.EntryId)).ToListAsync();
        var shareMap = shares.GroupBy(x => x.EntryId).ToDictionary(x => x.Key, x => x.ToList());
        var now = DateTime.UtcNow;

        var items = rows.Select(x =>
        {
            var entryShares = shareMap.GetValueOrDefault(x.Id) ?? [];
            return new CloudDiskAdminFileDto
            {
                Id = x.Id,
                UserId = x.UserId,
                UserAccount = userMap.GetValueOrDefault(x.UserId) ?? string.Empty,
                FileName = x.Name,
                FileSize = x.FileSize ?? 0,
                Extension = Path.GetExtension(x.Name).ToLowerInvariant(),
                ContentType = x.ContentType,
                DownloadCount = x.DownloadCount,
                ShareCount = entryShares.Count,
                IsPublic = entryShares.Any(s => !s.ExpiresAt.HasValue || s.ExpiresAt > now),
                DeletedAt = x.DeletedAt,
                CreatedAt = x.CreatedAt
            };
        }).ToList();
        return new PageResult<CloudDiskAdminFileDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<(Stream Stream, string FileName, string ContentType)> OpenFileAsync(Guid id)
    {
        var entry = await db.Queryable<DiskEntry>()
            .Where(x => x.Id == id && x.EntryType == DiskEntryTypes.File)
            .FirstAsync() ?? throw new UserFriendlyException("网盘文件不存在。");
        if (string.IsNullOrWhiteSpace(entry.FtpPath) || string.IsNullOrWhiteSpace(entry.StoredName))
            throw new UserFriendlyException("网盘文件存储信息不完整。");

        var stream = await ftp.OpenReadAsync(entry.FtpPath, entry.StoredName);
        await db.Updateable<DiskEntry>()
            .SetColumns(x => x.DownloadCount == x.DownloadCount + 1)
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        return (stream, entry.Name, entry.ContentType ?? "application/octet-stream");
    }

    public async Task DeleteFileAsync(Guid id)
    {
        var entry = await db.Queryable<DiskEntry>()
            .Where(x => x.Id == id && x.EntryType == DiskEntryTypes.File)
            .FirstAsync();
        if (entry == null) return;

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<DiskShare>().Where(x => x.EntryId == id).ExecuteCommandAsync();
            await db.Deleteable<DiskEntry>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        if (!string.IsNullOrWhiteSpace(entry.FtpPath) && !string.IsNullOrWhiteSpace(entry.StoredName))
            await ftp.DeleteAsync(entry.FtpPath, entry.StoredName);
    }

    public async Task<PageResult<CloudDiskAdminShareDto>> GetSharesAsync(CloudDiskAdminShareQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var now = DateTime.UtcNow;
        List<Guid>? entryIds = null;
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            entryIds = await db.Queryable<DiskEntry>()
                .Where(x => x.Name.Contains(keyword!))
                .Select(x => x.Id)
                .ToListAsync();
            if (entryIds.Count == 0) return new PageResult<CloudDiskAdminShareDto>([], 0, input.PageIndex, input.PageSize);
        }

        var ownerId = input.UserId.GetValueOrDefault();
        var query = db.Queryable<DiskShare>()
            .WhereIF(input.UserId.HasValue, x => x.OwnerId == ownerId)
            .WhereIF(entryIds != null, x => entryIds!.Contains(x.EntryId))
            .WhereIF(input.IsExpired == true, x => x.ExpiresAt.HasValue && x.ExpiresAt <= now)
            .WhereIF(input.IsExpired == false, x => !x.ExpiresAt.HasValue || x.ExpiresAt > now)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id);

        RefAsync<int> total = 0;
        var shares = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (shares.Count == 0) return new PageResult<CloudDiskAdminShareDto>([], total.Value, input.PageIndex, input.PageSize);

        var pageEntryIds = shares.Select(x => x.EntryId).Distinct().ToList();
        var entries = await db.Queryable<DiskEntry>().Where(x => pageEntryIds.Contains(x.Id)).ToListAsync();
        var entryMap = entries.ToDictionary(x => x.Id);
        var userIds = shares.Select(x => x.OwnerId).Distinct().ToList();
        var users = await db.Queryable<SUser>().Where(x => userIds.Contains(x.Id)).Select(x => new { x.Id, x.Account }).ToListAsync();
        var userMap = users.ToDictionary(x => x.Id, x => x.Account);

        var items = shares.Select(x =>
        {
            entryMap.TryGetValue(x.EntryId, out var entry);
            return new CloudDiskAdminShareDto
            {
                Id = x.Id,
                UserId = x.OwnerId,
                UserAccount = userMap.GetValueOrDefault(x.OwnerId) ?? string.Empty,
                FileId = x.EntryId,
                FileName = entry?.Name ?? "[内容已删除]",
                EntryType = entry?.EntryType ?? string.Empty,
                Token = x.Token,
                ExpireAt = x.ExpiresAt,
                AccessCount = x.AccessCount,
                Status = x.ExpiresAt.HasValue && x.ExpiresAt <= now ? "expired" : "active",
                CreatedAt = x.CreatedAt
            };
        }).ToList();
        return new PageResult<CloudDiskAdminShareDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task RevokeShareAsync(Guid id) =>
        db.Deleteable<DiskShare>().Where(x => x.Id == id).ExecuteCommandAsync();

    public async Task<CloudDiskUserQuotaDto> GetUserQuotaAsync(Guid userId)
    {
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId)) throw new UserFriendlyException("用户不存在。");
        var quota = await db.Queryable<DiskUserQuota>().Where(x => x.UserId == userId).FirstAsync();
        var usage = await diskService.GetUsageAsync(userId);
        return new CloudDiskUserQuotaDto
        {
            UserId = userId,
            TotalQuotaBytes = usage.QuotaBytes,
            UsedBytes = usage.TotalBytes,
            RemainingBytes = usage.RemainingBytes,
            IsOverride = quota != null,
            Remark = quota?.Remark
        };
    }

    public async Task<CloudDiskUserQuotaDto> SetUserQuotaAsync(Guid userId, SetCloudDiskUserQuotaInput input, Guid adminUserId)
    {
        if (input.TotalQuotaBytes <= 0) throw new UserFriendlyException("网盘配额必须大于 0。");
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId)) throw new UserFriendlyException("用户不存在。");
        var remark = string.IsNullOrWhiteSpace(input.Remark) ? null : input.Remark.Trim();
        if (remark?.Length > 500) throw new UserFriendlyException("配额备注不能超过 500 个字符。");

        var now = DateTime.UtcNow;
        var current = await db.Queryable<DiskUserQuota>().Where(x => x.UserId == userId).FirstAsync();
        if (current == null)
        {
            await db.Insertable(new DiskUserQuota
            {
                UserId = userId,
                TotalQuotaBytes = input.TotalQuotaBytes,
                Remark = remark,
                UpdatedBy = adminUserId,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<DiskUserQuota>()
                .SetColumns(x => new DiskUserQuota
                {
                    TotalQuotaBytes = input.TotalQuotaBytes,
                    Remark = remark,
                    UpdatedBy = adminUserId,
                    UpdatedAt = now
                })
                .Where(x => x.UserId == userId)
                .ExecuteCommandAsync();
        }
        return await GetUserQuotaAsync(userId);
    }

    public async Task<CloudDiskUserQuotaDto> ClearUserQuotaAsync(Guid userId)
    {
        await db.Deleteable<DiskUserQuota>().Where(x => x.UserId == userId).ExecuteCommandAsync();
        return await GetUserQuotaAsync(userId);
    }

    private static string? NormalizeExtension(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var extension = value.Trim().ToLowerInvariant();
        return extension.StartsWith('.') ? extension : "." + extension;
    }
}
