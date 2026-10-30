using Hui.Core.CreativeAsset.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CreativeAsset;

public class CreativeAssetService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService) : ICreativeAssetService, ITransientDependency
{
    public async Task<Guid> CreateAssetAsync(Guid userId, CreateAssetInput input)
    {
        if (!CreativeAssetCategories.IsValid(input.Category))
            throw new UserFriendlyException("指定的素材分类无效。");
        if (!CreativeAssetVisibilities.IsValid(input.Visibility))
            throw new UserFriendlyException("指定的素材可见性无效。");
        if (!CreativeAssetLicenses.IsValid(input.LicenseType))
            throw new UserFriendlyException("指定的素材许可类型无效。");

        var now = DateTime.UtcNow;
        var assetId = IdGenerator.New();
        var item = new AssetItem
        {
            Id = assetId,
            OwnerUserId = userId,
            Category = input.Category.Trim().ToLowerInvariant(),
            Title = input.Title.Trim(),
            Description = input.Description?.Trim(),
            Tags = input.Tags?.Trim(),
            Visibility = input.Visibility.Trim().ToLowerInvariant(),
            LicenseType = input.LicenseType.Trim().ToLowerInvariant(),
            Status = CreativeAssetStatuses.Draft,
            CurrentVersionId = null,
            DownloadCount = 0,
            CreatedAt = now,
            UpdatedAt = now
        };

        await db.Insertable(item).ExecuteCommandAsync();
        return assetId;
    }

    public async Task UpdateAssetAsync(Guid assetId, Guid userId, UpdateAssetInput input)
    {
        if (!CreativeAssetVisibilities.IsValid(input.Visibility))
            throw new UserFriendlyException("指定的素材可见性无效。");
        if (!CreativeAssetLicenses.IsValid(input.LicenseType))
            throw new UserFriendlyException("指定的素材许可类型无效。");

        var asset = await db.Queryable<AssetItem>().InSingleAsync(assetId)
            ?? throw new UserFriendlyException("素材不存在。");

        if (asset.OwnerUserId != userId)
            throw new UserFriendlyException("无权修改该素材。");

        asset.Title = input.Title.Trim();
        asset.Description = input.Description?.Trim();
        asset.Tags = input.Tags?.Trim();
        asset.Visibility = input.Visibility.Trim().ToLowerInvariant();
        asset.LicenseType = input.LicenseType.Trim().ToLowerInvariant();
        asset.UpdatedAt = DateTime.UtcNow;

        await db.Updateable(asset).ExecuteCommandAsync();
    }

    public async Task<Guid> CreateVersionAsync(Guid assetId, Guid userId, CreateAssetVersionInput input)
    {
        var asset = await db.Queryable<AssetItem>().InSingleAsync(assetId)
            ?? throw new UserFriendlyException("素材不存在。");

        if (asset.OwnerUserId != userId)
            throw new UserFriendlyException("无权为该素材发布新版本。");

        if (asset.Status == CreativeAssetStatuses.Offline)
            throw new UserFriendlyException("该素材已被下架，无法添加新版本。");

        var storageFile = await db.Queryable<FileStorage>().InSingleAsync(input.StorageFileId)
            ?? throw new UserFriendlyException("指定的物理文件不存在。");

        if (storageFile.CreatedBy != userId)
            throw new UserFriendlyException("只能使用自己上传的文件作为素材版本。");

        var maxVersion = await db.Queryable<AssetVersion>()
            .Where(x => x.AssetId == assetId)
            .MaxAsync(x => (int?)x.VersionNumber) ?? 0;

        var nextVersionNumber = maxVersion + 1;
        var versionId = IdGenerator.New();
        var now = DateTime.UtcNow;

        var version = new AssetVersion
        {
            Id = versionId,
            AssetId = assetId,
            VersionNumber = nextVersionNumber,
            StorageFileId = storageFile.Id,
            FileName = storageFile.OriginalName,
            FileSize = storageFile.FileSize,
            FileHash = storageFile.FileHash,
            ContentType = storageFile.ContentType,
            ChangeLog = input.ChangeLog?.Trim(),
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(version).ExecuteCommandAsync();

            asset.CurrentVersionId = versionId;
            asset.UpdatedAt = now;
            await db.Updateable(asset).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
            return versionId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishAssetAsync(Guid assetId, Guid userId)
    {
        var asset = await db.Queryable<AssetItem>().InSingleAsync(assetId)
            ?? throw new UserFriendlyException("素材不存在。");

        if (asset.OwnerUserId != userId)
            throw new UserFriendlyException("无权发布该素材。");

        if (asset.Status == CreativeAssetStatuses.Offline)
            throw new UserFriendlyException("素材已被下架，无法发布。");

        var hasVersion = await db.Queryable<AssetVersion>().AnyAsync(x => x.AssetId == assetId);
        if (!hasVersion)
            throw new UserFriendlyException("素材至少需要包含一个版本才能发布。");

        asset.Status = CreativeAssetStatuses.Published;
        asset.UpdatedAt = DateTime.UtcNow;
        await db.Updateable(asset).ExecuteCommandAsync();
    }

    public async Task<PageResult<AssetListDto>> GetPublicListAsync(AssetQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<AssetItem>()
            .Where(x => x.Status == CreativeAssetStatuses.Published && x.Visibility == CreativeAssetVisibilities.Public)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), x => x.Category == input.Category!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.LicenseType), x => x.LicenseType == input.LicenseType!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.Title.Contains(input.Keyword!.Trim()) || (x.Tags != null && x.Tags.Contains(input.Keyword!.Trim())));

        var items = await query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (items.Count == 0)
            return new([], total.Value, input.PageIndex, input.PageSize);

        var ownerIds = items.Select(x => x.OwnerUserId).Distinct().ToList();
        var userNames = await GetUserNamesAsync(ownerIds);

        var assetIds = items.Select(x => x.Id).ToList();
        var maxVersions = await db.Queryable<AssetVersion>()
            .Where(x => assetIds.Contains(x.AssetId))
            .GroupBy(x => x.AssetId)
            .Select(x => new { AssetId = x.AssetId, MaxNum = SqlFunc.AggregateMax(x.VersionNumber) })
            .ToListAsync();
        var versionDict = maxVersions.ToDictionary(x => x.AssetId, x => x.MaxNum);

        var dtos = items.Select(x => new AssetListDto
        {
            Id = x.Id,
            OwnerUserId = x.OwnerUserId,
            OwnerName = userNames.GetValueOrDefault(x.OwnerUserId, "创作者"),
            Category = x.Category,
            Title = x.Title,
            Description = x.Description,
            Tags = x.Tags,
            Visibility = x.Visibility,
            LicenseType = x.LicenseType,
            Status = x.Status,
            DownloadCount = x.DownloadCount,
            LatestVersionNumber = versionDict.GetValueOrDefault(x.Id, 0),
            CreatedAt = x.CreatedAt
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<AssetListDto>> GetMyListAsync(Guid userId, AssetQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<AssetItem>()
            .Where(x => x.OwnerUserId == userId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), x => x.Category == input.Category!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!.Trim()));

        var items = await query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (items.Count == 0)
            return new([], total.Value, input.PageIndex, input.PageSize);

        var userNames = await GetUserNamesAsync([userId]);

        var assetIds = items.Select(x => x.Id).ToList();
        var maxVersions = await db.Queryable<AssetVersion>()
            .Where(x => assetIds.Contains(x.AssetId))
            .GroupBy(x => x.AssetId)
            .Select(x => new { AssetId = x.AssetId, MaxNum = SqlFunc.AggregateMax(x.VersionNumber) })
            .ToListAsync();
        var versionDict = maxVersions.ToDictionary(x => x.AssetId, x => x.MaxNum);

        var dtos = items.Select(x => new AssetListDto
        {
            Id = x.Id,
            OwnerUserId = x.OwnerUserId,
            OwnerName = userNames.GetValueOrDefault(x.OwnerUserId, "我"),
            Category = x.Category,
            Title = x.Title,
            Description = x.Description,
            Tags = x.Tags,
            Visibility = x.Visibility,
            LicenseType = x.LicenseType,
            Status = x.Status,
            DownloadCount = x.DownloadCount,
            LatestVersionNumber = versionDict.GetValueOrDefault(x.Id, 0),
            CreatedAt = x.CreatedAt
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<AssetDetailDto> GetDetailAsync(Guid assetId, Guid? currentUserId)
    {
        var asset = await db.Queryable<AssetItem>().InSingleAsync(assetId)
            ?? throw new UserFriendlyException("素材不存在。");

        var isOwner = currentUserId.HasValue && asset.OwnerUserId == currentUserId.Value;

        if (asset.Status == CreativeAssetStatuses.Offline && !isOwner)
            throw new UserFriendlyException("该素材因违规已下架。");

        if (asset.Visibility == CreativeAssetVisibilities.Private && !isOwner)
            throw new UserFriendlyException("无权查看该私有素材。");

        if (asset.Status == CreativeAssetStatuses.Draft && !isOwner)
            throw new UserFriendlyException("素材尚未发布。");

        var versions = await db.Queryable<AssetVersion>()
            .Where(x => x.AssetId == assetId)
            .OrderBy(x => x.VersionNumber, OrderByType.Desc)
            .ToListAsync();

        var userNames = await GetUserNamesAsync([asset.OwnerUserId]);

        var versionDtos = versions.Select(v => new AssetVersionDto
        {
            Id = v.Id,
            AssetId = v.AssetId,
            VersionNumber = v.VersionNumber,
            StorageFileId = v.StorageFileId,
            FileName = v.FileName,
            FileSize = v.FileSize,
            ContentType = v.ContentType,
            DownloadUrl = $"/api/v1/creative-assets/{assetId}/versions/{v.Id}/download",
            ChangeLog = v.ChangeLog,
            CreatedAt = v.CreatedAt
        }).ToList();

        return new AssetDetailDto
        {
            Id = asset.Id,
            OwnerUserId = asset.OwnerUserId,
            OwnerName = userNames.GetValueOrDefault(asset.OwnerUserId, "创作者"),
            Category = asset.Category,
            Title = asset.Title,
            Description = asset.Description,
            Tags = asset.Tags,
            Visibility = asset.Visibility,
            LicenseType = asset.LicenseType,
            Status = asset.Status,
            DownloadCount = asset.DownloadCount,
            CreatedAt = asset.CreatedAt,
            Versions = versionDtos
        };
    }

    public async Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(
        Guid assetId, Guid versionId, Guid? currentUserId)
    {
        var asset = await db.Queryable<AssetItem>().InSingleAsync(assetId)
            ?? throw new UserFriendlyException("素材不存在。");

        var isOwner = currentUserId.HasValue && asset.OwnerUserId == currentUserId.Value;

        if (asset.Status == CreativeAssetStatuses.Offline && !isOwner)
            throw new UserFriendlyException("该素材已下架，无法下载。");

        if (asset.Visibility == CreativeAssetVisibilities.Private && !isOwner)
            throw new UserFriendlyException("无权下载私有素材。");

        if (asset.Status == CreativeAssetStatuses.Draft && !isOwner)
            throw new UserFriendlyException("素材尚未发布，无法下载。");

        var version = await db.Queryable<AssetVersion>()
            .FirstAsync(x => x.Id == versionId && x.AssetId == assetId)
            ?? throw new UserFriendlyException("指定的素材版本不存在。");

        var storageFile = await db.Queryable<FileStorage>().InSingleAsync(version.StorageFileId)
            ?? throw new UserFriendlyException("物理文件不存在。");

        await db.Updateable<AssetItem>()
            .SetColumns(x => new AssetItem { DownloadCount = x.DownloadCount + 1 })
            .Where(x => x.Id == assetId)
            .ExecuteCommandAsync();

        var stream = await storageService.OpenReadAsync(storageFile);
        return (stream, version.ContentType ?? "application/octet-stream", version.FileName);
    }

    // 创作项目与引用管理
    public async Task<Guid> CreateProjectAsync(Guid userId, CreateProjectInput input)
    {
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var project = new AssetProject
        {
            Id = id,
            OwnerUserId = userId,
            Name = input.Name.Trim(),
            Description = input.Description?.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };
        await db.Insertable(project).ExecuteCommandAsync();
        return id;
    }

    public async Task<List<ProjectDto>> GetMyProjectsAsync(Guid userId)
    {
        var projects = await db.Queryable<AssetProject>()
            .Where(x => x.OwnerUserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToListAsync();

        if (projects.Count == 0) return [];

        var projectIds = projects.Select(x => x.Id).ToList();
        var items = await db.Queryable<AssetProjectItem>()
            .Where(x => projectIds.Contains(x.ProjectId))
            .OrderBy(x => x.CreatedAt, OrderByType.Asc)
            .ToListAsync();

        var itemGroup = items.GroupBy(x => x.ProjectId).ToDictionary(g => g.Key, g => g.ToList());

        return projects.Select(p => new ProjectDto
        {
            Id = p.Id,
            OwnerUserId = p.OwnerUserId,
            Name = p.Name,
            Description = p.Description,
            CreatedAt = p.CreatedAt,
            Items = []
        }).ToList();
    }

    public async Task<ProjectDto> GetProjectDetailAsync(Guid projectId, Guid userId)
    {
        var project = await db.Queryable<AssetProject>().InSingleAsync(projectId)
            ?? throw new UserFriendlyException("项目不存在。");

        if (project.OwnerUserId != userId)
            throw new UserFriendlyException("无权查看该项目。");

        var items = await db.Queryable<AssetProjectItem>()
            .Where(x => x.ProjectId == projectId)
            .OrderBy(x => x.CreatedAt, OrderByType.Asc)
            .ToListAsync();

        var versionIds = items.Select(x => x.AssetVersionId).Distinct().ToList();
        var versions = versionIds.Count > 0
            ? await db.Queryable<AssetVersion>().Where(x => versionIds.Contains(x.Id)).ToListAsync()
            : [];
        var versionDict = versions.ToDictionary(x => x.Id);

        var assetIds = items.Select(x => x.AssetId).Distinct().ToList();
        var assets = assetIds.Count > 0
            ? await db.Queryable<AssetItem>().Where(x => assetIds.Contains(x.Id)).ToListAsync()
            : [];
        var assetDict = assets.ToDictionary(x => x.Id);

        var itemDtos = items.Select(x =>
        {
            var v = versionDict.GetValueOrDefault(x.AssetVersionId);
            var a = assetDict.GetValueOrDefault(x.AssetId);
            return new ProjectItemDto
            {
                Id = x.Id,
                ProjectId = x.ProjectId,
                AssetId = x.AssetId,
                AssetTitle = a?.Title ?? string.Empty,
                AssetVersionId = x.AssetVersionId,
                VersionNumber = v?.VersionNumber ?? 0,
                FileName = v?.FileName ?? string.Empty,
                FileSize = v?.FileSize ?? 0L,
                Purpose = x.Purpose,
                CreatedAt = x.CreatedAt
            };
        }).ToList();

        return new ProjectDto
        {
            Id = project.Id,
            OwnerUserId = project.OwnerUserId,
            Name = project.Name,
            Description = project.Description,
            CreatedAt = project.CreatedAt,
            Items = itemDtos
        };
    }

    public async Task AddProjectItemAsync(Guid projectId, Guid userId, AddProjectItemInput input)
    {
        var project = await db.Queryable<AssetProject>().InSingleAsync(projectId)
            ?? throw new UserFriendlyException("项目不存在。");

        if (project.OwnerUserId != userId)
            throw new UserFriendlyException("无权操作该项目。");

        var version = await db.Queryable<AssetVersion>()
            .FirstAsync(x => x.Id == input.AssetVersionId && x.AssetId == input.AssetId)
            ?? throw new UserFriendlyException("指定的素材版本不存在。");

        var asset = await db.Queryable<AssetItem>().InSingleAsync(input.AssetId)
            ?? throw new UserFriendlyException("素材不存在。");

        if (asset.Visibility == CreativeAssetVisibilities.Private && asset.OwnerUserId != userId)
            throw new UserFriendlyException("无法引用他人的私有素材。");

        var exists = await db.Queryable<AssetProjectItem>()
            .AnyAsync(x => x.ProjectId == projectId && x.AssetVersionId == input.AssetVersionId);
        if (exists) return;

        var item = new AssetProjectItem
        {
            Id = IdGenerator.New(),
            ProjectId = projectId,
            AssetId = input.AssetId,
            AssetVersionId = input.AssetVersionId,
            Purpose = input.Purpose?.Trim(),
            CreatedAt = DateTime.UtcNow
        };
        await db.Insertable(item).ExecuteCommandAsync();
    }

    public async Task RemoveProjectItemAsync(Guid projectId, Guid projectItemId, Guid userId)
    {
        var project = await db.Queryable<AssetProject>().InSingleAsync(projectId)
            ?? throw new UserFriendlyException("项目不存在。");

        if (project.OwnerUserId != userId)
            throw new UserFriendlyException("无权操作该项目。");

        await db.Deleteable<AssetProjectItem>()
            .Where(x => x.Id == projectItemId && x.ProjectId == projectId)
            .ExecuteCommandAsync();
    }

    private async Task<Dictionary<Guid, string>> GetUserNamesAsync(List<Guid> userIds)
    {
        if (userIds.Count == 0) return [];
        var users = await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
            .Where((u, i) => userIds.Contains(u.Id))
            .Select((u, i) => new { u.Id, Name = i.Nickname ?? i.Name ?? u.Account })
            .ToListAsync();
        return users.ToDictionary(x => x.Id, x => x.Name);
    }
}
