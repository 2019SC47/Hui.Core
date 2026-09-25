using Hui.Core.CloudDisk.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Storage.Files;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CloudDisk;

public sealed class CloudDiskService(
    ISqlSugarClient db,
    FtpStorageClient ftp,
    IOptions<StorageFtpOptions> ftpOptions) : ITransientDependency
{
    private readonly StorageFtpOptions _ftpOptions = ftpOptions.Value;

    public async Task<List<DiskEntryDto>> GetListAsync(Guid userId, Guid? parentId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.ParentId == parentId)
            .OrderBy(x => x.EntryType)
            .OrderBy(x => x.Name)
            .ToListAsync();
        return rows.Select(ToDto).ToList();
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
        return (stream, entry.Name, entry.ContentType ?? "application/octet-stream");
    }

    public async Task DeleteAsync(Guid id, Guid userId)
    {
        var entry = await GetOwnedEntryAsync(id, userId);
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId)
            .ToListAsync();

        var ids = new HashSet<Guid> { entry.Id };
        if (entry.EntryType == DiskEntryTypes.Folder)
        {
            var pending = new Queue<Guid>();
            pending.Enqueue(entry.Id);
            while (pending.Count > 0)
            {
                var currentParentId = pending.Dequeue();
                foreach (var child in rows.Where(x => x.ParentId == currentParentId))
                {
                    if (!ids.Add(child.Id)) continue;
                    if (child.EntryType == DiskEntryTypes.Folder) pending.Enqueue(child.Id);
                }
            }
        }

        var files = rows.Where(x => ids.Contains(x.Id) && x.EntryType == DiskEntryTypes.File).ToList();
        await db.Deleteable<DiskEntry>().Where(x => ids.Contains(x.Id) && x.UserId == userId).ExecuteCommandAsync();

        foreach (var file in files)
        {
            if (!string.IsNullOrWhiteSpace(file.FtpPath) && !string.IsNullOrWhiteSpace(file.StoredName))
                await ftp.DeleteAsync(file.FtpPath, file.StoredName);
        }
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
            .Where(x => x.UserId == userId && x.EntryType == DiskEntryTypes.File)
            .Select(x => new { x.FileSize })
            .ToListAsync();
        return new DiskUsageDto
        {
            FileCount = files.Count,
            TotalBytes = files.Sum(x => x.FileSize ?? 0)
        };
    }

    private async Task<DiskEntry> GetOwnedEntryAsync(Guid id, Guid userId) =>
        await db.Queryable<DiskEntry>().Where(x => x.Id == id && x.UserId == userId).FirstAsync()
        ?? throw new UserFriendlyException("网盘条目不存在。");

    private async Task ValidateParentAsync(Guid userId, Guid? parentId)
    {
        if (!parentId.HasValue) return;
        if (!await db.Queryable<DiskEntry>().AnyAsync(x =>
            x.Id == parentId.Value && x.UserId == userId && x.EntryType == DiskEntryTypes.Folder))
            throw new UserFriendlyException("目标目录不存在。");
    }

    private async Task EnsureNameAvailableAsync(Guid userId, Guid? parentId, string name, Guid? excludeId)
    {
        if (await db.Queryable<DiskEntry>().AnyAsync(x =>
            x.UserId == userId && x.ParentId == parentId && x.Name == name && (!excludeId.HasValue || x.Id != excludeId.Value)))
            throw new UserFriendlyException("当前目录下已存在同名条目。");
    }

    private async Task<bool> IsDescendantAsync(Guid userId, Guid rootId, Guid candidateId)
    {
        var rows = await db.Queryable<DiskEntry>()
            .Where(x => x.UserId == userId && x.EntryType == DiskEntryTypes.Folder)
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
        CreatedAt = x.CreatedAt,
        UpdatedAt = x.UpdatedAt
    };
}
