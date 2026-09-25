using Hui.Core.CloudDisk.Entities;
using Hui.Core.Identifiers;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CloudDisk;

public sealed class CloudDiskService(ISqlSugarClient db) : ITransientDependency
{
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
        CreatedAt = x.CreatedAt,
        UpdatedAt = x.UpdatedAt
    };
}
