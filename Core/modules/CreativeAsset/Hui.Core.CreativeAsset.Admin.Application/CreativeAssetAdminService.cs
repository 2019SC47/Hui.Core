using Hui.Core;
using Hui.Core.CreativeAsset.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CreativeAsset.Admin;

public class CreativeAssetAdminService(
    ISqlSugarClient db,
    StorageService storageService,
    IUnitOfWork unitOfWork) : ICreativeAssetAdminService, ITransientDependency
{
    public async Task<PageResult<CreativeAssetAdminListDto>> GetListAsync(CreativeAssetAdminQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<AssetItem>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), x => x.Category == input.Category!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.LicenseType), x => x.LicenseType == input.LicenseType!.Trim().ToLowerInvariant())
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.Title.Contains(input.Keyword!.Trim()) || (x.Tags != null && x.Tags.Contains(input.Keyword!.Trim())));

        var items = await query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (items.Count == 0)
            return new([], total.Value, input.PageIndex, input.PageSize);

        var ownerIds = items.Select(x => x.OwnerUserId).Distinct().ToList();
        var users = await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
            .Where((u, i) => ownerIds.Contains(u.Id))
            .Select((u, i) => new { u.Id, u.Account, u.LoginName, i.Name, i.Nickname })
            .ToListAsync();
        var userDict = users.ToDictionary(x => x.Id, x => (Username: x.Account, Name: UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account)));

        var assetIds = items.Select(x => x.Id).ToList();
        var versionCounts = await db.Queryable<AssetVersion>()
            .Where(x => assetIds.Contains(x.AssetId))
            .GroupBy(x => x.AssetId)
            .Select(x => new { AssetId = x.AssetId, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var versionCountDict = versionCounts.ToDictionary(x => x.AssetId, x => x.Count);

        var dtos = items.Select(x =>
        {
            var u = userDict.GetValueOrDefault(x.OwnerUserId);
            return new CreativeAssetAdminListDto
            {
                Id = x.Id,
                OwnerUserId = x.OwnerUserId,
                OwnerUsername = u.Username ?? string.Empty,
                OwnerName = u.Name ?? string.Empty,
                Category = x.Category,
                Title = x.Title,
                Visibility = x.Visibility,
                LicenseType = x.LicenseType,
                Status = x.Status,
                DownloadCount = x.DownloadCount,
                VersionCount = versionCountDict.GetValueOrDefault(x.Id, 0),
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            };
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<CreativeAssetAdminDetailDto> GetDetailAsync(Guid id)
    {
        var asset = await db.Queryable<AssetItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("素材不存在。");

        var versions = await db.Queryable<AssetVersion>()
            .Where(x => x.AssetId == id)
            .OrderBy(x => x.VersionNumber, OrderByType.Desc)
            .ToListAsync();

        var audits = await db.Queryable<AssetAudit>()
            .Where(x => x.AssetId == id)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToListAsync();

        var userIds = audits.Select(x => x.OperatorUserId)
            .Append(asset.OwnerUserId)
            .Distinct()
            .ToList();

        var users = await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
            .Where((u, i) => userIds.Contains(u.Id))
            .Select((u, i) => new { u.Id, u.Account, u.LoginName, i.Name, i.Nickname })
            .ToListAsync();
        var userDict = users.ToDictionary(x => x.Id, x => (Username: x.Account, Name: UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account)));
        var owner = userDict.GetValueOrDefault(asset.OwnerUserId);

        var versionDtos = versions.Select(v => new AssetVersionDto
        {
            Id = v.Id,
            AssetId = v.AssetId,
            VersionNumber = v.VersionNumber,
            StorageFileId = v.StorageFileId,
            FileName = v.FileName,
            FileSize = v.FileSize,
            ContentType = v.ContentType,
            DownloadUrl = $"/api/v1/admin/creative-assets/{id}/versions/{v.Id}/download",
            ChangeLog = v.ChangeLog,
            CreatedAt = v.CreatedAt
        }).ToList();

        var auditDtos = audits.Select(a => new AssetAuditLogDto
        {
            Id = a.Id,
            Action = a.Action,
            OperatorUserId = a.OperatorUserId,
            OperatorName = userDict.GetValueOrDefault(a.OperatorUserId).Name ?? "管理员",
            Reason = a.Reason,
            CreatedAt = a.CreatedAt
        }).ToList();

        return new CreativeAssetAdminDetailDto
        {
            Id = asset.Id,
            OwnerUserId = asset.OwnerUserId,
            OwnerUsername = owner.Username ?? string.Empty,
            OwnerName = owner.Name ?? string.Empty,
            Category = asset.Category,
            Title = asset.Title,
            Description = asset.Description,
            Tags = asset.Tags,
            Visibility = asset.Visibility,
            LicenseType = asset.LicenseType,
            Status = asset.Status,
            DownloadCount = asset.DownloadCount,
            CreatedAt = asset.CreatedAt,
            UpdatedAt = asset.UpdatedAt,
            Versions = versionDtos,
            AuditLogs = auditDtos
        };
    }

    public async Task ChangeStatusAsync(Guid id, Guid currentAdminUserId, ChangeAssetStatusInput input)
    {
        if (!CreativeAssetStatuses.IsValid(input.Status))
            throw new UserFriendlyException("指定的状态无效。");

        if (string.IsNullOrWhiteSpace(input.Reason))
            throw new UserFriendlyException("请填写状态变更的处理原因。");

        var asset = await db.Queryable<AssetItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("素材不存在。");

        var oldStatus = asset.Status;
        if (oldStatus == input.Status) return;

        var now = DateTime.UtcNow;
        var action = input.Status == CreativeAssetStatuses.Offline ? "offline" : "restore";

        await unitOfWork.BeginAsync();
        try
        {
            asset.Status = input.Status;
            asset.UpdatedAt = now;
            await db.Updateable(asset).ExecuteCommandAsync();

            var audit = new AssetAudit
            {
                Id = IdGenerator.New(),
                AssetId = id,
                Action = action,
                OperatorUserId = currentAdminUserId,
                Reason = input.Reason.Trim(),
                CreatedAt = now
            };
            await db.Insertable(audit).ExecuteCommandAsync();

            // 发送系统通知给作者
            var notificationTitle = input.Status == CreativeAssetStatuses.Offline
                ? $"您的素材《{asset.Title}》已被管理员下架"
                : $"您的素材《{asset.Title}》已恢复上架";

            var notification = new SNotification
            {
                Id = IdGenerator.New(),
                UserId = asset.OwnerUserId,
                Type = NotificationTypes.System,
                Title = notificationTitle,
                Content = $"处理原因：{input.Reason.Trim()}",
                BizType = "creative_asset",
                BizId = id,
                IsRead = false,
                CreatedAt = now
            };
            await db.Insertable(notification).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(
        Guid id, Guid versionId, Guid currentAdminUserId)
    {
        var asset = await db.Queryable<AssetItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("素材不存在。");

        var version = await db.Queryable<AssetVersion>()
            .FirstAsync(x => x.Id == versionId && x.AssetId == id)
            ?? throw new UserFriendlyException("指定的素材版本不存在。");

        var storageFile = await db.Queryable<FileStorage>().InSingleAsync(version.StorageFileId)
            ?? throw new UserFriendlyException("物理文件不存在。");

        // 管理端取证预览/下载不累加公开 DownloadCount 计数
        var stream = await storageService.OpenReadAsync(storageFile);
        return (stream, version.ContentType ?? "application/octet-stream", version.FileName);
    }
}
