using Hui.Core.Identifiers;
using Hui.Core.Storage.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Storage.Files;

public sealed class StorageService(ISqlSugarClient db) : ITransientDependency
{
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
        CreatedAt = file.CreatedAt
    };
}
