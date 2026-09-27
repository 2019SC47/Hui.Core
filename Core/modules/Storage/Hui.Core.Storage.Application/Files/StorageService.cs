using Hui.Core.Identifiers;
using Hui.Core.Storage.Entities;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Storage.Files;

public sealed class StorageService(
    ISqlSugarClient db,
    FtpStorageClient ftp,
    IOptions<StorageFtpOptions> ftpOptions,
    ILogger<StorageService> logger) : ITransientDependency
{
    private readonly StorageFtpOptions _ftpOptions = ftpOptions.Value;

    public async Task<FileStorageDto> UploadAsync(
        Stream content,
        string originalName,
        string? contentType,
        long fileSize,
        bool isPublic,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (fileSize <= 0) throw new UserFriendlyException("文件不能为空。");
        var maxBytes = Math.Max(1, _ftpOptions.MaxFileSizeMb) * 1024L * 1024L;
        if (fileSize > maxBytes)
            throw new UserFriendlyException($"文件不能超过 {_ftpOptions.MaxFileSizeMb} MB。");

        var safeName = Path.GetFileName(originalName?.Trim());
        if (string.IsNullOrWhiteSpace(safeName)) throw new UserFriendlyException("文件名不能为空。");

        var uploaded = await ftp.UploadAsync(content, safeName, cancellationToken);
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        try
        {
            var entity = new FileStorage
            {
                Id = id,
                OriginalName = safeName,
                StoredName = uploaded.StoredName,
                Extension = Path.GetExtension(safeName).TrimStart('.').ToLowerInvariant(),
                ContentType = string.IsNullOrWhiteSpace(contentType) ? null : contentType.Trim(),
                FileSize = fileSize,
                FileHash = uploaded.FileHash,
                FtpServerCode = uploaded.ServerCode,
                FtpPath = uploaded.FtpPath,
                IsPublic = isPublic,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(entity).ExecuteCommandAsync();
            return ToDto(entity);
        }
        catch
        {
            await ftp.DeleteAsync(uploaded.FtpPath, uploaded.StoredName);
            throw;
        }
    }

    public async Task<FileStorage> GetFileAsync(Guid id)
    {
        var file = await db.Queryable<FileStorage>().FirstAsync(x => x.Id == id);
        return file ?? throw new UserFriendlyException("文件不存在。");
    }

    public Task<Stream> OpenReadAsync(FileStorage file) => ftp.OpenReadAsync(file.FtpPath, file.StoredName);

    public async Task<Guid> RegisterPhysicalFileAsync(RegisterPhysicalFileInput input, Guid? userId)
    {
        if (string.IsNullOrWhiteSpace(input.OriginalName) ||
            string.IsNullOrWhiteSpace(input.StoredName) ||
            string.IsNullOrWhiteSpace(input.FtpServerCode) ||
            string.IsNullOrWhiteSpace(input.FtpPath))
            throw new UserFriendlyException("物理文件信息不完整。");

        var id = IdGenerator.New();
        await db.Insertable(new FileStorage
        {
            Id = id,
            OriginalName = input.OriginalName.Trim(),
            StoredName = input.StoredName.Trim(),
            Extension = input.Extension?.Trim(),
            ContentType = input.ContentType?.Trim(),
            FileSize = input.FileSize,
            FileHash = input.FileHash?.Trim(),
            FtpServerCode = input.FtpServerCode.Trim(),
            FtpPath = input.FtpPath.Trim(),
            IsPublic = input.IsPublic,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> AttachAsync(AttachFileInput input, Guid? userId)
    {
        if (!await db.Queryable<FileStorage>().AnyAsync(x => x.Id == input.FileId))
            throw new UserFriendlyException("物理文件记录不存在。");

        var bizType = input.BizType.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(bizType)) throw new UserFriendlyException("bizType 不能为空。");

        var existing = await db.Queryable<FileRelation>().FirstAsync(x =>
            x.FileId == input.FileId && x.BizType == bizType && x.BizId == input.BizId && x.BizSubId == input.BizSubId);
        if (existing != null) return existing.Id;

        var id = IdGenerator.New();
        await db.Insertable(new FileRelation
        {
            Id = id,
            FileId = input.FileId,
            BizType = bizType,
            BizId = input.BizId,
            BizSubId = input.BizSubId,
            DisplayName = input.DisplayName,
            Sort = input.Sort,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<List<FileRelationDto>> GetRelationsAsync(string bizType, Guid bizId, Guid? bizSubId = null)
    {
        var normalized = bizType.Trim().ToLowerInvariant();
        var relations = await db.Queryable<FileRelation>()
            .Where(x => x.BizType == normalized && x.BizId == bizId)
            .WhereIF(bizSubId.HasValue, x => x.BizSubId == bizSubId)
            .OrderBy(x => x.Sort)
            .ToListAsync();
        if (relations.Count == 0) return [];

        var fileIds = relations.Select(x => x.FileId).Distinct().ToList();
        var files = await db.Queryable<FileStorage>().Where(x => fileIds.Contains(x.Id)).ToListAsync();
        var fileMap = files.ToDictionary(x => x.Id);
        return relations.Select(x => new FileRelationDto
        {
            Id = x.Id,
            FileId = x.FileId,
            BizType = x.BizType,
            BizId = x.BizId,
            BizSubId = x.BizSubId,
            DisplayName = x.DisplayName,
            Sort = x.Sort,
            File = fileMap.TryGetValue(x.FileId, out var file) ? ToDto(file) : null
        }).ToList();
    }

    public Task DetachAsync(Guid relationId) =>
        db.Deleteable<FileRelation>().Where(x => x.Id == relationId).ExecuteCommandAsync();

    public async Task SyncRelationsAsync(string bizType, Guid bizId, IReadOnlyCollection<Guid> fileIds, Guid userId)
    {
        var normalized = bizType.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalized)) throw new UserFriendlyException("bizType 不能为空。");

        var ids = fileIds.Where(x => x != Guid.Empty).Distinct().ToList();
        if (ids.Count > 0)
        {
            var files = await db.Queryable<FileStorage>()
                .Where(x => ids.Contains(x.Id))
                .Select(x => new { x.Id, x.CreatedBy })
                .ToListAsync();
            if (files.Count != ids.Count)
                throw new UserFriendlyException("存在无效文件。");
            if (files.Any(x => x.CreatedBy != userId))
                throw new UserFriendlyException("只能关联自己上传的文件。");
        }

        await db.Deleteable<FileRelation>()
            .Where(x => x.BizType == normalized && x.BizId == bizId && x.BizSubId == null)
            .ExecuteCommandAsync();

        if (ids.Count == 0) return;
        var now = DateTime.UtcNow;
        await db.Insertable(ids.Select((fileId, index) => new FileRelation
        {
            Id = IdGenerator.New(),
            FileId = fileId,
            BizType = normalized,
            BizId = bizId,
            Sort = index,
            CreatedBy = userId,
            CreatedAt = now
        }).ToList()).ExecuteCommandAsync();
    }

    public async Task SyncRelationGroupsAsync(
        string bizType,
        Guid bizId,
        IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> fileIdsBySubId,
        Guid userId)
    {
        var normalized = bizType.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalized)) throw new UserFriendlyException("bizType 不能为空。");

        var groups = fileIdsBySubId
            .Where(x => x.Key != Guid.Empty)
            .ToDictionary(
                x => x.Key,
                x => x.Value.Where(id => id != Guid.Empty).Distinct().ToList());
        var allFileIds = groups.Values.SelectMany(x => x).Distinct().ToList();
        if (allFileIds.Count > 0)
        {
            var files = await db.Queryable<FileStorage>()
                .Where(x => allFileIds.Contains(x.Id))
                .Select(x => new { x.Id, x.CreatedBy })
                .ToListAsync();
            if (files.Count != allFileIds.Count)
                throw new UserFriendlyException("存在无效文件。");
            if (files.Any(x => x.CreatedBy != userId))
                throw new UserFriendlyException("只能关联自己上传的文件。");
        }

        await db.Deleteable<FileRelation>()
            .Where(x => x.BizType == normalized && x.BizId == bizId && x.BizSubId != null)
            .ExecuteCommandAsync();

        if (allFileIds.Count == 0) return;
        var now = DateTime.UtcNow;
        var rows = groups.SelectMany(group => group.Value.Select((fileId, index) => new FileRelation
        {
            Id = IdGenerator.New(),
            FileId = fileId,
            BizType = normalized,
            BizId = bizId,
            BizSubId = group.Key,
            Sort = index,
            CreatedBy = userId,
            CreatedAt = now
        })).ToList();
        if (rows.Count > 0) await db.Insertable(rows).ExecuteCommandAsync();
    }

    public Task RemoveRelationsAsync(string bizType, Guid bizId)
    {
        var normalized = bizType.Trim().ToLowerInvariant();
        return db.Deleteable<FileRelation>()
            .Where(x => x.BizType == normalized && x.BizId == bizId)
            .ExecuteCommandAsync();
    }

    public async Task<int> CleanupOrphansAsync(TimeSpan minimumAge, int batchSize, CancellationToken cancellationToken)
    {
        var cutoff = DateTime.UtcNow - minimumAge;
        var limit = Math.Clamp(batchSize, 1, 1000);
        var files = await db.Queryable<FileStorage>()
            .Where(x => x.CreatedAt < cutoff &&
                !SqlFunc.Subqueryable<FileRelation>().Where(r => r.FileId == x.Id).Any())
            .OrderBy(x => x.CreatedAt)
            .Take(limit)
            .ToListAsync();
        if (files.Count == 0) return 0;

        var deletedIds = new List<Guid>();
        foreach (var file in files)
        {
            cancellationToken.ThrowIfCancellationRequested();
            try
            {
                await ftp.DeleteAsync(file.FtpPath, file.StoredName);
                deletedIds.Add(file.Id);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Cleanup orphan storage file failed: {FileId}", file.Id);
            }
        }

        if (deletedIds.Count > 0)
        {
            await db.Deleteable<FileStorage>()
                .Where(x => deletedIds.Contains(x.Id))
                .ExecuteCommandAsync();
        }
        return deletedIds.Count;
    }

    public static bool TryGetFileIdFromContentUrl(string? contentUrl, out Guid fileId)
    {
        fileId = Guid.Empty;
        if (string.IsNullOrWhiteSpace(contentUrl)) return false;

        var path = contentUrl.Trim();
        if (Uri.TryCreate(path, UriKind.Absolute, out var uri)) path = uri.AbsolutePath;
        var queryIndex = path.IndexOf('?');
        if (queryIndex >= 0) path = path[..queryIndex];

        const string prefix = "/api/v1/storage/files/";
        const string suffix = "/content";
        var prefixIndex = path.IndexOf(prefix, StringComparison.OrdinalIgnoreCase);
        if (prefixIndex < 0 || !path.EndsWith(suffix, StringComparison.OrdinalIgnoreCase)) return false;

        var start = prefixIndex + prefix.Length;
        var value = path[start..^suffix.Length];
        return Guid.TryParse(value, out fileId);
    }

    public static FileStorageDto ToDto(FileStorage file) => new()
    {
        Id = file.Id,
        OriginalName = file.OriginalName,
        StoredName = file.StoredName,
        Extension = file.Extension,
        ContentType = file.ContentType,
        FileSize = file.FileSize,
        FileHash = file.FileHash,
        FtpServerCode = file.FtpServerCode,
        FtpPath = file.FtpPath,
        IsPublic = file.IsPublic,
        ContentUrl = $"/api/v1/storage/files/{file.Id}/content",
        CreatedAt = file.CreatedAt
    };
}
