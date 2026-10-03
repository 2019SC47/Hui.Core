using Hui.Core.CloudDisk.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Member;
using Hui.Core.Member.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.System.Configs;
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CloudDisk;

public sealed class CloudDiskService(
    ISqlSugarClient db,
    FtpStorageClient ftp,
    IOptions<StorageFtpOptions> ftpOptions,
    ConfigService configService) : ITransientDependency
{
    private const long DefaultQuotaBytes = 5L * 1024 * 1024 * 1024;
    private const long DefaultSuperMemberQuotaBytes = 100L * 1024 * 1024 * 1024;
    private const string SharePageBaseUrlConfigKey = "cloud_disk.share_page_base_url";
    private readonly StorageFtpOptions _ftpOptions = ftpOptions.Value;

    public async Task<List<DiskEntryDto>> GetListAsync(Guid userId, Guid? parentId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.ParentId == parentId && x.DeletedAt == null)
            .OrderBy(x => x.EntryType == DiskEntryTypes.Folder, OrderByType.Desc)
            .OrderBy(x => x.Name)
            .ToListAsync();
        return rows.Select(ToDto).ToList();
    }

    public async Task<Hui.Core.Paging.PageResult<DiskEntryDto>> GetListPageAsync(Guid userId, DiskEntryQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var entryType = NormalizeEntryType(input.EntryType);
        var query = db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.ParentId == input.ParentId && x.DeletedAt == null)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!))
            .WhereIF(entryType != null, x => x.EntryType == entryType)
            .OrderBy(x => x.EntryType == DiskEntryTypes.Folder, OrderByType.Desc)
            .OrderBy(x => x.Name)
            .OrderBy(x => x.Id);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new Hui.Core.Paging.PageResult<DiskEntryDto>(
            rows.Select(ToDto).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> CreateFolderAsync(CreateDiskFolderInput input, Guid userId)
    {
        await ValidateParentAsync(userId, input.ParentId);
        var name = NormalizeName(input.Name);
        await EnsureNameAvailableAsync(userId, input.ParentId, name, null);

        var id = IdGenerator.New();
        await db.Insertable(new DiskEntry
        {
            Id = id,
            UserId = userId,
            ParentId = input.ParentId,
            EntryType = DiskEntryTypes.Folder,
            Name = name,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> RegisterFileAsync(RegisterDiskFileInput input, Guid userId)
    {
        await ValidateParentAsync(userId, input.ParentId);
        var name = NormalizeName(input.Name);
        await EnsureNameAvailableAsync(userId, input.ParentId, name, null);
        if (string.IsNullOrWhiteSpace(input.FtpServerCode) || string.IsNullOrWhiteSpace(input.FtpPath) || string.IsNullOrWhiteSpace(input.StoredName))
            throw new UserFriendlyException("网盘物理文件信息不完整。");
        await EnsureQuotaAsync(userId, input.FileSize);

        var id = IdGenerator.New();
        await db.Insertable(new DiskEntry
        {
            Id = id,
            UserId = userId,
            ParentId = input.ParentId,
            EntryType = DiskEntryTypes.File,
            Name = name,
            ContentType = input.ContentType,
            FileSize = input.FileSize,
            FileHash = input.FileHash,
            FtpServerCode = input.FtpServerCode.Trim(),
            FtpPath = input.FtpPath.Trim(),
            StoredName = input.StoredName.Trim(),
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<DiskEntryDto> UploadFileAsync(
        Guid? parentId,
        string originalName,
        string? contentType,
        long fileSize,
        Stream content,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        await ValidateParentAsync(userId, parentId);
        var name = NormalizeName(Path.GetFileName(originalName));
        await EnsureNameAvailableAsync(userId, parentId, name, null);

        if (fileSize <= 0) throw new UserFriendlyException("文件不能为空。");
        var maxBytes = Math.Max(1, _ftpOptions.MaxFileSizeMb) * 1024L * 1024L;
        if (fileSize > maxBytes)
            throw new UserFriendlyException($"文件不能超过 {_ftpOptions.MaxFileSizeMb} MB。");
        await EnsureQuotaAsync(userId, fileSize);

        var uploaded = await ftp.UploadAsync(content, name, cancellationToken);
        var entity = new DiskEntry
        {
            Id = IdGenerator.New(),
            UserId = userId,
            ParentId = parentId,
            EntryType = DiskEntryTypes.File,
            Name = name,
            ContentType = string.IsNullOrWhiteSpace(contentType) ? null : contentType.Trim(),
            FileSize = fileSize,
            FileHash = uploaded.FileHash,
            FtpServerCode = uploaded.ServerCode,
            FtpPath = uploaded.FtpPath,
            StoredName = uploaded.StoredName,
            CreatedAt = DateTime.UtcNow
        };

        try
        {
            await db.Insertable(entity).ExecuteCommandAsync();
            return ToDto(entity);
        }
        catch
        {
            await ftp.DeleteAsync(uploaded.FtpPath, uploaded.StoredName);
            throw;
        }
    }

    public async Task<(Stream Stream, string FileName, string ContentType)> OpenReadAsync(Guid id, Guid userId)
    {
        var entry = await GetOwnedEntryAsync(id, userId);
        if (entry.EntryType != DiskEntryTypes.File ||
            string.IsNullOrWhiteSpace(entry.FtpPath) ||
            string.IsNullOrWhiteSpace(entry.StoredName))
            throw new UserFriendlyException("网盘文件不存在。");

        var stream = await ftp.OpenReadAsync(entry.FtpPath, entry.StoredName);
        await db.Updateable<DiskEntry>()
            .SetColumns(x => x.DownloadCount == x.DownloadCount + 1)
            .Where(x => x.Id == entry.Id)
            .ExecuteCommandAsync();
        return (stream, entry.Name, entry.ContentType ?? "application/octet-stream");
    }

    public Task DeleteAsync(Guid id, Guid userId) => RecycleAsync(id, userId);

    public async Task RecycleAsync(Guid id, Guid userId)
    {
        var entry = await GetOwnedEntryAsync(id, userId);
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.DeletedAt == null)
            .ToListAsync();
        var ids = GetSubtreeIds(rows, entry.Id);
        var now = DateTime.UtcNow;
        await db.Updateable<DiskEntry>()
            .SetColumns(x => new DiskEntry { DeletedAt = now, RecycleRootId = entry.Id, UpdatedAt = now })
            .Where(x => x.UserId == userId && ids.Contains(x.Id) && x.DeletedAt == null)
            .ExecuteCommandAsync();
        await db.Deleteable<DiskShare>().Where(x => x.OwnerId == userId && ids.Contains(x.EntryId)).ExecuteCommandAsync();
    }

    public async Task<List<DiskEntryDto>> GetRecycleBinAsync(Guid userId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.DeletedAt != null && x.RecycleRootId == x.Id)
            .OrderBy(x => x.DeletedAt, OrderByType.Desc)
            .ToListAsync();
        return rows.Select(ToDto).ToList();
    }

    public async Task<Hui.Core.Paging.PageResult<DiskEntryDto>> GetRecycleBinPageAsync(Guid userId, DiskRecycleQuery input)
    {
        var query = db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.DeletedAt != null && x.RecycleRootId == x.Id)
            .OrderBy(x => x.DeletedAt, OrderByType.Desc)
            .OrderBy(x => x.Id);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new Hui.Core.Paging.PageResult<DiskEntryDto>(
            rows.Select(ToDto).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task RestoreAsync(Guid id, Guid userId)
    {
        var root = await db.Queryable<DiskEntry>()
            .Where(x => x.Id == id && x.UserId == userId && x.DeletedAt != null && x.RecycleRootId == id)
            .FirstAsync() ?? throw new UserFriendlyException("回收站条目不存在。");
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.RecycleRootId == id)
            .ToListAsync();
        if (rows.Count == 0) throw new UserFriendlyException("回收站条目不存在。");

        Guid? targetParentId = null;
        if (root.ParentId.HasValue && await db.Queryable<DiskEntry>().AnyAsync(x =>
                x.Id == root.ParentId.Value && x.UserId == userId && x.EntryType == DiskEntryTypes.Folder && x.DeletedAt == null))
            targetParentId = root.ParentId;

        await EnsureNameAvailableAsync(userId, targetParentId, root.Name, root.Id);
        var now = DateTime.UtcNow;
        if (root.ParentId != targetParentId)
        {
            await db.Updateable<DiskEntry>()
                .SetColumns(x => new DiskEntry { ParentId = targetParentId })
                .Where(x => x.Id == root.Id && x.UserId == userId)
                .ExecuteCommandAsync();
        }
        await db.Updateable<DiskEntry>()
            .SetColumns(x => new DiskEntry { DeletedAt = null, RecycleRootId = null, UpdatedAt = now })
            .Where(x => x.UserId == userId && x.RecycleRootId == id)
            .ExecuteCommandAsync();
    }

    public async Task PermanentlyDeleteAsync(Guid id, Guid userId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.RecycleRootId == id && x.DeletedAt != null)
            .ToListAsync();
        if (rows.Count == 0 || rows.All(x => x.Id != id)) throw new UserFriendlyException("回收站条目不存在。");
        await DeletePhysicalRowsAsync(rows, userId);
    }

    public async Task EmptyRecycleBinAsync(Guid userId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.DeletedAt != null)
            .ToListAsync();
        if (rows.Count == 0) return;
        await DeletePhysicalRowsAsync(rows, userId);
    }

    public async Task RenameAsync(Guid id, RenameDiskEntryInput input, Guid userId)
    {
        var entry = await GetOwnedEntryAsync(id, userId);
        var name = NormalizeName(input.Name);
        await EnsureNameAvailableAsync(userId, entry.ParentId, name, id);
        await db.Updateable<DiskEntry>()
            .SetColumns(x => new DiskEntry { Name = name, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == id && x.UserId == userId)
            .ExecuteCommandAsync();
    }

    public async Task MoveAsync(Guid id, MoveDiskEntryInput input, Guid userId)
    {
        var entry = await GetOwnedEntryAsync(id, userId);
        if (input.ParentId == id) throw new UserFriendlyException("不能移动到自己下面。");
        await ValidateParentAsync(userId, input.ParentId);

        if (entry.EntryType == DiskEntryTypes.Folder && input.ParentId.HasValue && await IsDescendantAsync(userId, id, input.ParentId.Value))
            throw new UserFriendlyException("不能把文件夹移动到自己的子目录。");

        await EnsureNameAvailableAsync(userId, input.ParentId, entry.Name, id);
        await db.Updateable<DiskEntry>()
            .SetColumns(x => new DiskEntry { ParentId = input.ParentId, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == id && x.UserId == userId)
            .ExecuteCommandAsync();
    }

    public async Task<DiskUsageDto> GetUsageAsync(Guid userId)
    {
        var files = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.EntryType == DiskEntryTypes.File && x.DeletedAt == null)
            .Select(x => new { x.FileSize })
            .ToListAsync();
        var totalBytes = files.Sum(x => x.FileSize ?? 0);
        var quotaBytes = await GetQuotaBytesAsync(userId);
        return new DiskUsageDto
        {
            FileCount = files.Count,
            TotalBytes = totalBytes,
            QuotaBytes = quotaBytes,
            RemainingBytes = Math.Max(0, quotaBytes - totalBytes)
        };
    }

    private async Task EnsureQuotaAsync(Guid userId, long incomingBytes)
    {
        if (incomingBytes <= 0) return;

        var usedBytes = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.EntryType == DiskEntryTypes.File && x.DeletedAt == null)
            .SumAsync(x => x.FileSize ?? 0);
        var quotaBytes = await GetQuotaBytesAsync(userId);
        if (usedBytes + incomingBytes > quotaBytes)
        {
            throw new UserFriendlyException("网盘容量不足。");
        }
    }

    private async Task<long> GetQuotaBytesAsync(Guid userId)
    {
        var quotaOverride = await db.Queryable<DiskUserQuota>()
            .Where(x => x.UserId == userId)
            .FirstAsync();
        if (quotaOverride != null) return quotaOverride.TotalQuotaBytes;

        var now = DateTime.UtcNow;
        var member = await db.Queryable<MemberProfile>()
            .Where(x => x.UserId == userId)
            .Select(x => new { x.Level, x.SuperExpiresAt })
            .FirstAsync();

        var isSuper = member != null && member.Level == MemberLevels.Super &&
            (!member.SuperExpiresAt.HasValue || member.SuperExpiresAt > now);
        return isSuper
            ? await configService.GetLongAsync(
                "cloud_disk.super_member_quota_bytes",
                DefaultSuperMemberQuotaBytes,
                1,
                long.MaxValue)
            : await configService.GetLongAsync(
                "cloud_disk.default_quota_bytes",
                DefaultQuotaBytes,
                1,
                long.MaxValue);
    }

    public async Task<DiskShareDto> CreateShareAsync(CreateDiskShareInput input, Guid userId)
    {
        var entry = await GetOwnedEntryAsync(input.EntryId, userId);
        if (input.ExpireHours is <= 0 or > 8760)
            throw new UserFriendlyException("分享有效期必须在 1 小时到 365 天之间。");

        var now = DateTime.UtcNow;
        var share = new DiskShare
        {
            Id = IdGenerator.New(),
            EntryId = entry.Id,
            OwnerId = userId,
            Token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant(),
            ExpiresAt = input.ExpireHours.HasValue ? now.AddHours(input.ExpireHours.Value) : null,
            CreatedAt = now
        };
        await db.Insertable(share).ExecuteCommandAsync();
        return ToShareDto(share, entry, await GetSharePageBaseUrlAsync());
    }

    public async Task<List<DiskShareDto>> GetSharesAsync(Guid userId)
    {
        var shares = await db.Queryable<DiskShare>()
            .Where(x => x.OwnerId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToListAsync();
        if (shares.Count == 0) return [];
        var entryIds = shares.Select(x => x.EntryId).Distinct().ToList();
        var entries = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && entryIds.Contains(x.Id))
            .ToListAsync();
        var entryMap = entries.ToDictionary(x => x.Id);
        var publicBaseUrl = await GetSharePageBaseUrlAsync();
        return shares.Where(x => entryMap.ContainsKey(x.EntryId))
            .Select(x => ToShareDto(x, entryMap[x.EntryId], publicBaseUrl))
            .ToList();
    }

    public async Task<Hui.Core.Paging.PageResult<DiskShareDto>> GetSharesPageAsync(Guid userId, DiskShareQuery input)
    {
        var query = db.Queryable<DiskShare>()
            .Where(x => x.OwnerId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id);
        RefAsync<int> total = 0;
        var shares = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (shares.Count == 0)
            return new Hui.Core.Paging.PageResult<DiskShareDto>([], total.Value, input.PageIndex, input.PageSize);

        var entryIds = shares.Select(x => x.EntryId).Distinct().ToList();
        var entries = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && entryIds.Contains(x.Id))
            .ToListAsync();
        var entryMap = entries.ToDictionary(x => x.Id);
        var publicBaseUrl = await GetSharePageBaseUrlAsync();
        var items = shares.Where(x => entryMap.ContainsKey(x.EntryId))
            .Select(x => ToShareDto(x, entryMap[x.EntryId], publicBaseUrl))
            .ToList();
        return new Hui.Core.Paging.PageResult<DiskShareDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task RevokeShareAsync(Guid id, Guid userId) =>
        db.Deleteable<DiskShare>().Where(x => x.Id == id && x.OwnerId == userId).ExecuteCommandAsync();

    public async Task<PublicDiskShareDto> GetPublicShareAsync(string token, Guid? parentId)
    {
        var share = await GetValidShareAsync(token);
        await db.Updateable<DiskShare>()
            .SetColumns(x => x.AccessCount == x.AccessCount + 1)
            .Where(x => x.Id == share.Id)
            .ExecuteCommandAsync();
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == share.OwnerId && x.DeletedAt == null)
            .ToListAsync();
        var map = rows.ToDictionary(x => x.Id);
        if (!map.TryGetValue(share.EntryId, out var root)) throw new UserFriendlyException("分享内容已不存在。");

        var entries = new List<DiskEntry>();
        if (root.EntryType == DiskEntryTypes.Folder)
        {
            var browseParentId = parentId ?? root.Id;
            if (!IsWithinShare(map, root.Id, browseParentId)) throw new UserFriendlyException("分享目录不存在。");
            entries = rows.Where(x => x.ParentId == browseParentId)
                .OrderByDescending(x => x.EntryType == DiskEntryTypes.Folder)
                .ThenBy(x => x.Name)
                .ToList();
        }

        return new PublicDiskShareDto
        {
            Token = share.Token,
            Root = ToPublicDto(root, share.Token),
            Entries = entries.Select(x => ToPublicDto(x, share.Token)).ToList(),
            ExpiresAt = share.ExpiresAt
        };
    }

    public async Task<(Stream Stream, string FileName, string ContentType)> OpenSharedReadAsync(string token, Guid entryId)
    {
        var share = await GetValidShareAsync(token);
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == share.OwnerId && x.DeletedAt == null)
            .ToListAsync();
        var map = rows.ToDictionary(x => x.Id);
        if (!map.TryGetValue(entryId, out var entry) || !IsWithinShare(map, share.EntryId, entryId))
            throw new UserFriendlyException("分享文件不存在。");
        if (entry.EntryType != DiskEntryTypes.File || string.IsNullOrWhiteSpace(entry.FtpPath) || string.IsNullOrWhiteSpace(entry.StoredName))
            throw new UserFriendlyException("分享文件不存在。");
        var stream = await ftp.OpenReadAsync(entry.FtpPath, entry.StoredName);
        await db.Updateable<DiskEntry>()
            .SetColumns(x => x.DownloadCount == x.DownloadCount + 1)
            .Where(x => x.Id == entry.Id)
            .ExecuteCommandAsync();
        await db.Updateable<DiskShare>()
            .SetColumns(x => x.AccessCount == x.AccessCount + 1)
            .Where(x => x.Id == share.Id)
            .ExecuteCommandAsync();
        return (stream, entry.Name, entry.ContentType ?? "application/octet-stream");
    }

    private async Task<DiskEntry> GetOwnedEntryAsync(Guid id, Guid userId) =>
        await db.Queryable<DiskEntry>().Where(x => x.Id == id && x.UserId == userId && x.DeletedAt == null).FirstAsync()
        ?? throw new UserFriendlyException("网盘条目不存在。");

    private static string? NormalizeEntryType(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var entryType = value.Trim().ToLowerInvariant();
        if (entryType is not (DiskEntryTypes.Folder or DiskEntryTypes.File))
            throw new UserFriendlyException("网盘条目类型无效。");
        return entryType;
    }

    private async Task ValidateParentAsync(Guid userId, Guid? parentId)
    {
        if (!parentId.HasValue) return;
        if (!await db.Queryable<DiskEntry>().AnyAsync(x =>
            x.Id == parentId.Value && x.UserId == userId && x.EntryType == DiskEntryTypes.Folder && x.DeletedAt == null))
            throw new UserFriendlyException("目标目录不存在。");
    }

    private async Task EnsureNameAvailableAsync(Guid userId, Guid? parentId, string name, Guid? excludeId)
    {
        if (await db.Queryable<DiskEntry>()
                .Where(x => x.UserId == userId && x.ParentId == parentId && x.Name == name && x.DeletedAt == null)
                .WhereIF(excludeId.HasValue, x => x.Id != excludeId!.Value)
                .AnyAsync())
            throw new UserFriendlyException("当前目录下已存在同名条目。");
    }

    private async Task<bool> IsDescendantAsync(Guid userId, Guid rootId, Guid candidateId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.EntryType == DiskEntryTypes.Folder && x.DeletedAt == null)
            .ToListAsync();
        var map = rows.ToDictionary(x => x.Id);
        if (!map.TryGetValue(candidateId, out var current)) return false;
        var visited = new HashSet<Guid>();
        while (current.ParentId.HasValue)
        {
            if (current.ParentId == rootId) return true;
            if (!visited.Add(current.Id)) return true;
            if (!map.TryGetValue(current.ParentId.Value, out var parent)) break;
            current = parent;
        }
        return false;
    }

    private async Task DeletePhysicalRowsAsync(List<DiskEntry> rows, Guid userId)
    {
        var ids = rows.Select(x => x.Id).ToList();
        await db.Deleteable<DiskShare>().Where(x => x.OwnerId == userId && ids.Contains(x.EntryId)).ExecuteCommandAsync();
        await db.Deleteable<DiskEntry>().Where(x => x.UserId == userId && ids.Contains(x.Id)).ExecuteCommandAsync();
        foreach (var file in rows.Where(x => x.EntryType == DiskEntryTypes.File))
        {
            if (!string.IsNullOrWhiteSpace(file.FtpPath) && !string.IsNullOrWhiteSpace(file.StoredName))
                await ftp.DeleteAsync(file.FtpPath, file.StoredName);
        }
    }

    private async Task<DiskShare> GetValidShareAsync(string token)
    {
        var normalized = token.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalized)) throw new UserFriendlyException("分享链接无效。");
        var share = await db.Queryable<DiskShare>().Where(x => x.Token == normalized).FirstAsync();
        if (share == null || (share.ExpiresAt.HasValue && share.ExpiresAt.Value <= DateTime.UtcNow))
            throw new UserFriendlyException("分享链接不存在或已过期。");
        return share;
    }

    private static HashSet<Guid> GetSubtreeIds(List<DiskEntry> rows, Guid rootId)
    {
        var ids = new HashSet<Guid> { rootId };
        var queue = new Queue<Guid>();
        queue.Enqueue(rootId);
        while (queue.Count > 0)
        {
            var parentId = queue.Dequeue();
            foreach (var child in rows.Where(x => x.ParentId == parentId))
            {
                if (!ids.Add(child.Id)) continue;
                if (child.EntryType == DiskEntryTypes.Folder) queue.Enqueue(child.Id);
            }
        }
        return ids;
    }

    private static bool IsWithinShare(Dictionary<Guid, DiskEntry> map, Guid rootId, Guid entryId)
    {
        if (!map.TryGetValue(rootId, out var root) || !map.TryGetValue(entryId, out var current)) return false;
        if (rootId == entryId) return true;
        if (root.EntryType != DiskEntryTypes.Folder) return false;
        var visited = new HashSet<Guid>();
        while (current.ParentId.HasValue)
        {
            if (current.ParentId.Value == rootId) return true;
            if (!visited.Add(current.Id) || !map.TryGetValue(current.ParentId.Value, out current)) break;
        }
        return false;
    }

    private static string NormalizeName(string name)
    {
        var value = name.Trim();
        if (string.IsNullOrWhiteSpace(value)) throw new UserFriendlyException("名称不能为空。");
        return value;
    }

    private static DiskEntryDto ToDto(DiskEntry x) => new()
    {
        Id = x.Id,
        ParentId = x.ParentId,
        EntryType = x.EntryType,
        Name = x.Name,
        ContentType = x.ContentType,
        FileSize = x.FileSize,
        FileHash = x.FileHash,
        ContentUrl = x.EntryType == DiskEntryTypes.File ? $"/api/v1/disk/files/{x.Id}/content" : null,
        DownloadCount = x.DownloadCount,
        DeletedAt = x.DeletedAt,
        CreatedAt = x.CreatedAt,
        UpdatedAt = x.UpdatedAt
    };

    private static DiskEntryDto ToPublicDto(DiskEntry x, string token)
    {
        var dto = ToDto(x);
        dto.ContentUrl = x.EntryType == DiskEntryTypes.File
            ? $"/api/v1/disk/public/{token}/files/{x.Id}/content"
            : null;
        return dto;
    }

    private async Task<string?> GetSharePageBaseUrlAsync()
    {
        var value = await configService.GetValueAsync(SharePageBaseUrlConfigKey);
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            return null;
        return value!.TrimEnd('/');
    }

    private static DiskShareDto ToShareDto(DiskShare share, DiskEntry entry, string? publicBaseUrl) => new()
    {
        Id = share.Id,
        EntryId = share.EntryId,
        EntryName = entry.Name,
        EntryType = entry.EntryType,
        AccessCount = share.AccessCount,
        Token = share.Token,
        ShareUrl = BuildShareUrl(share.Token, publicBaseUrl),
        ExpiresAt = share.ExpiresAt,
        CreatedAt = share.CreatedAt
    };

    private static string BuildShareUrl(string token, string? publicBaseUrl)
    {
        var path = $"/disk/share/{token}";
        return string.IsNullOrWhiteSpace(publicBaseUrl) ? path : publicBaseUrl + path;
    }
}
