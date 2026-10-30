using Hui.Core.Game.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Application.Services;

namespace Hui.Core.Game;

public class ModService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService) : ApplicationService
{
    public async Task<PageResult<ModSummaryDto>> GetListAsync(ModQueryInput input, Guid? currentUserId)
    {
        var query = db.Queryable<GameMod, GameInfo>((m, g) => new JoinQueryInfos(
                JoinType.Inner, m.GameId == g.Id))
            .Where((m, g) => m.Status == ModStatuses.Published)
            .WhereIF(input.GameId.HasValue, (m, g) => m.GameId == input.GameId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), (m, g) => m.Category == input.Category!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (m, g) =>
                m.Title.Contains(input.Keyword!) || (m.Summary != null && m.Summary.Contains(input.Keyword!)) || (m.Tags != null && m.Tags.Contains(input.Keyword!)));

        query = input.SortBy?.ToLowerInvariant() switch
        {
            "downloads" => query.OrderBy((m, g) => m.DownloadCount, OrderByType.Desc),
            "subscriptions" => query.OrderBy((m, g) => m.SubscriptionCount, OrderByType.Desc),
            _ => query.OrderBy((m, g) => m.CreatedAt, OrderByType.Desc)
        };

        RefAsync<int> total = 0;
        var list = await query.Select((m, g) => new
        {
            m.Id,
            m.GameId,
            GameName = g.Name,
            m.AuthorId,
            m.ModIdentifier,
            m.Title,
            m.Summary,
            m.Cover,
            m.Category,
            m.Tags,
            m.License,
            m.ApiVersion,
            m.Status,
            m.CurrentVersionId,
            m.DownloadCount,
            m.SubscriptionCount,
            m.CreatedAt,
            m.UpdatedAt
        }).ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (list.Count == 0)
            return new PageResult<ModSummaryDto>([], total.Value, input.PageIndex, input.PageSize);

        var authorIds = list.Select(x => x.AuthorId).Distinct().ToList();
        var authors = await db.Queryable<SUser, SUserInfo>((u, info) => new JoinQueryInfos(
                JoinType.Left, u.Id == info.UserId))
            .Where((u, info) => authorIds.Contains(u.Id))
            .Select((u, info) => new
            {
                u.Id,
                u.Account,
                u.LoginName,
                info.Name,
                info.Nickname
            })
            .ToListAsync();
        var authorMap = authors.ToDictionary(x => x.Id);

        var versionIds = list.Where(x => x.CurrentVersionId.HasValue).Select(x => x.CurrentVersionId!.Value).Distinct().ToList();
        var versions = versionIds.Count > 0
            ? await db.Queryable<GameModVersion>().Where(v => versionIds.Contains(v.Id)).ToListAsync()
            : [];
        var versionMap = versions.ToDictionary(v => v.Id, v => v.VersionStr);

        var subscribedModIds = new HashSet<Guid>();
        if (currentUserId.HasValue)
        {
            var modIds = list.Select(x => x.Id).ToList();
            var subs = await db.Queryable<GameModSubscription>()
                .Where(s => s.UserId == currentUserId.Value && modIds.Contains(s.ModId))
                .Select(s => s.ModId)
                .ToListAsync();
            subscribedModIds = subs.ToHashSet();
        }

        var items = list.Select(x =>
        {
            var authorName = x.AuthorId.ToString();
            if (authorMap.TryGetValue(x.AuthorId, out var u))
            {
                // 用户端社区昵称优先口径：Nickname -> Name -> LoginName -> Account
                authorName = !string.IsNullOrWhiteSpace(u.Nickname) ? u.Nickname.Trim()
                    : !string.IsNullOrWhiteSpace(u.Name) ? u.Name.Trim()
                    : !string.IsNullOrWhiteSpace(u.LoginName) ? u.LoginName.Trim()
                    : u.Account;
            }

            string? currentVerStr = null;
            if (x.CurrentVersionId.HasValue && versionMap.TryGetValue(x.CurrentVersionId.Value, out var vStr))
                currentVerStr = vStr;

            return new ModSummaryDto
            {
                Id = x.Id,
                GameId = x.GameId,
                GameName = x.GameName,
                AuthorId = x.AuthorId,
                AuthorName = authorName,
                ModIdentifier = x.ModIdentifier,
                Title = x.Title,
                Summary = x.Summary,
                Cover = x.Cover,
                Category = x.Category,
                Tags = x.Tags,
                License = x.License,
                ApiVersion = x.ApiVersion,
                Status = x.Status,
                CurrentVersionStr = currentVerStr,
                DownloadCount = x.DownloadCount,
                SubscriptionCount = x.SubscriptionCount,
                IsSubscribed = subscribedModIds.Contains(x.Id),
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            };
        }).ToList();

        return new PageResult<ModSummaryDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ModDetailDto?> GetAsync(Guid id, Guid? currentUserId)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(id);
        if (mod == null) return null;

        if (mod.Status == ModStatuses.Hidden && mod.AuthorId != currentUserId)
            throw new UserFriendlyException("该模组因违规已被处置下架，暂时无法查看。");

        if (mod.Status == ModStatuses.Draft && mod.AuthorId != currentUserId)
            throw new UserFriendlyException("该模组尚未发布，暂时无法查看。");

        var game = await db.Queryable<GameInfo>().InSingleAsync(mod.GameId);

        var author = await db.Queryable<SUser, SUserInfo>((u, info) => new JoinQueryInfos(
                JoinType.Left, u.Id == info.UserId))
            .Where((u, info) => u.Id == mod.AuthorId)
            .Select((u, info) => new
            {
                u.Id,
                u.Account,
                u.LoginName,
                info.Name,
                info.Nickname
            })
            .FirstAsync();

        var authorName = mod.AuthorId.ToString();
        if (author != null)
        {
            authorName = !string.IsNullOrWhiteSpace(author.Nickname) ? author.Nickname.Trim()
                : !string.IsNullOrWhiteSpace(author.Name) ? author.Name.Trim()
                : !string.IsNullOrWhiteSpace(author.LoginName) ? author.LoginName.Trim()
                : author.Account;
        }

        var isSubscribed = false;
        if (currentUserId.HasValue)
        {
            isSubscribed = await db.Queryable<GameModSubscription>()
                .AnyAsync(s => s.UserId == currentUserId.Value && s.ModId == id);
        }

        var versions = await db.Queryable<GameModVersion>()
            .Where(v => v.ModId == id)
            .OrderBy(v => v.VersionCode, OrderByType.Desc)
            .ToListAsync();

        var versionDtos = versions.Select(v => new ModVersionDto
        {
            Id = v.Id,
            ModId = v.ModId,
            VersionStr = v.VersionStr,
            VersionCode = v.VersionCode,
            GameVersionRange = v.GameVersionRange,
            StorageFileId = v.StorageFileId,
            FileName = v.FileName,
            FileSize = v.FileSize,
            Changelog = v.Changelog,
            Status = v.Status,
            DownloadUrl = $"/api/v1/mods/{mod.Id}/versions/{v.Id}/download",
            CreatedAt = v.CreatedAt
        }).ToList();

        var currentVerStr = versionDtos.FirstOrDefault(x => x.Id == mod.CurrentVersionId)?.VersionStr
            ?? versionDtos.FirstOrDefault()?.VersionStr;

        return new ModDetailDto
        {
            Id = mod.Id,
            GameId = mod.GameId,
            GameName = game?.Name ?? string.Empty,
            AuthorId = mod.AuthorId,
            AuthorName = authorName,
            ModIdentifier = mod.ModIdentifier,
            Title = mod.Title,
            Summary = mod.Summary,
            Description = mod.Description,
            Cover = mod.Cover,
            Category = mod.Category,
            Tags = mod.Tags,
            License = mod.License,
            ApiVersion = mod.ApiVersion,
            Status = mod.Status,
            CurrentVersionStr = currentVerStr,
            DownloadCount = mod.DownloadCount,
            SubscriptionCount = mod.SubscriptionCount,
            IsSubscribed = isSubscribed,
            CreatedAt = mod.CreatedAt,
            UpdatedAt = mod.UpdatedAt,
            Versions = versionDtos
        };
    }

    public async Task<Guid> CreateAsync(Guid authorId, CreateModInput input)
    {
        var game = await db.Queryable<GameInfo>().InSingleAsync(input.GameId)
            ?? throw new UserFriendlyException("指定的关联游戏不存在。");

        if (!ModSecurityRules.IsValidIdentifier(input.ModIdentifier))
            throw new UserFriendlyException("模组标识符不符合规范（必须以小写英文字母开头，只包含字母、数字、点或下划线，不超过64位）。");

        if (!ModCategories.IsValid(input.Category))
            throw new UserFriendlyException($"不支持的模组类型：{input.Category}。");

        var identExists = await db.Queryable<GameMod>()
            .AnyAsync(m => m.GameId == input.GameId && m.ModIdentifier == input.ModIdentifier.Trim());
        if (identExists)
            throw new UserFriendlyException($"当前游戏下已存在标识为 {input.ModIdentifier} 的模组。");

        var mod = new GameMod
        {
            Id = IdGenerator.New(),
            GameId = input.GameId,
            AuthorId = authorId,
            ModIdentifier = input.ModIdentifier.Trim(),
            Title = input.Title.Trim(),
            Summary = input.Summary?.Trim(),
            Description = input.Description,
            Cover = input.Cover?.Trim(),
            Category = input.Category.Trim().ToLowerInvariant(),
            Tags = input.Tags?.Trim(),
            License = input.License.Trim(),
            ApiVersion = ModSecurityRules.SupportedApiVersion,
            Status = ModStatuses.Draft,
            DownloadCount = 0,
            SubscriptionCount = 0,
            CreatedAt = DateTime.UtcNow
        };

        await db.Insertable(mod).ExecuteCommandAsync();
        return mod.Id;
    }

    public async Task UpdateAsync(Guid id, Guid authorId, UpdateModInput input)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(id)
            ?? throw new UserFriendlyException("模组不存在。");

        if (mod.AuthorId != authorId)
            throw new UserFriendlyException("只有模组作者本人才可修改模组资料。");

        if (!ModCategories.IsValid(input.Category))
            throw new UserFriendlyException($"不支持的模组类型：{input.Category}。");

        mod.Title = input.Title.Trim();
        mod.Summary = input.Summary?.Trim();
        mod.Description = input.Description;
        mod.Cover = input.Cover?.Trim();
        mod.Category = input.Category.Trim().ToLowerInvariant();
        mod.Tags = input.Tags?.Trim();
        mod.License = input.License.Trim();
        mod.UpdatedAt = DateTime.UtcNow;

        await db.Updateable(mod).ExecuteCommandAsync();
    }

    public async Task PublishAsync(Guid id, Guid authorId)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(id)
            ?? throw new UserFriendlyException("模组不存在。");

        if (mod.AuthorId != authorId)
            throw new UserFriendlyException("只有模组作者本人才可发布模组。");

        if (mod.Status == ModStatuses.Hidden)
            throw new UserFriendlyException("该模组已被违规下架，创作者不可自行恢复，请联系平台申诉。");

        var hasVersion = await db.Queryable<GameModVersion>().AnyAsync(v => v.ModId == id);
        if (!hasVersion)
            throw new UserFriendlyException("模组必须至少发布一个版本后才能公开上架。");

        mod.Status = ModStatuses.Published;
        mod.UpdatedAt = DateTime.UtcNow;
        await db.Updateable(mod).ExecuteCommandAsync();
    }

    public async Task<Guid> CreateVersionAsync(Guid modId, Guid authorId, CreateModVersionInput input)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(modId)
            ?? throw new UserFriendlyException("模组不存在。");

        if (mod.AuthorId != authorId)
            throw new UserFriendlyException("只有模组作者本人才可发布新版本。");

        if (mod.Status == ModStatuses.Hidden)
            throw new UserFriendlyException("该模组已被违规下架，创作者不可自行追加版本，请联系平台申诉。");

        var file = await db.Queryable<FileStorage>().InSingleAsync(input.StorageFileId)
            ?? throw new UserFriendlyException("指定的素材文件不存在。");

        if (file.CreatedBy != authorId)
            throw new UserFriendlyException("只能引用本人上传的素材文件。");

        if (file.IsPublic)
            throw new UserFriendlyException("模组包文件不得为公开文件，请以私有方式重新上传。");

        if (!ModSecurityRules.IsAllowedPackageExtension(file.OriginalName))
            throw new UserFriendlyException($"文件扩展名不受支持。安全白名单仅允许：{string.Join(", ", ModSecurityRules.AllowedExtensions)}，严禁上传可执行代码与脚本。");

        var maxVersionCode = await db.Queryable<GameModVersion>()
            .Where(v => v.ModId == modId)
            .MaxAsync(v => (int?)v.VersionCode) ?? 0;
        var nextVersionCode = maxVersionCode + 1;

        var versionId = IdGenerator.New();
        var now = DateTime.UtcNow;

        var version = new GameModVersion
        {
            Id = versionId,
            ModId = modId,
            VersionStr = input.VersionStr.Trim(),
            VersionCode = nextVersionCode,
            GameVersionRange = input.GameVersionRange?.Trim(),
            StorageFileId = input.StorageFileId,
            FileName = file.OriginalName,
            FileSize = file.FileSize,
            FileHash = file.FileHash,
            Changelog = input.Changelog?.Trim(),
            Status = 1,
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(version).ExecuteCommandAsync();

            await db.Updateable<GameMod>()
                .SetColumns(m => new GameMod
                {
                    CurrentVersionId = versionId,
                    UpdatedAt = now
                })
                .Where(m => m.Id == modId)
                .ExecuteCommandAsync();

            // 向订阅该模组的用户批量推送新版本系统通知
            var subscriberIds = await db.Queryable<GameModSubscription>()
                .Where(s => s.ModId == modId)
                .Select(s => s.UserId)
                .ToListAsync();

            if (subscriberIds.Count > 0)
            {
                var notifications = subscriberIds.Select(subId => new SNotification
                {
                    Id = IdGenerator.New(),
                    UserId = subId,
                    Title = $"您订阅的模组【{mod.Title}】发布了新版本 {version.VersionStr}",
                    Content = !string.IsNullOrWhiteSpace(version.Changelog)
                        ? $"更新说明：{version.Changelog}"
                        : "作者发布了最新版本，快来体验吧！",
                    Type = NotificationTypes.System,
                    IsRead = false,
                    CreatedAt = now
                }).ToList();

                await db.Insertable(notifications).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        return versionId;
    }

    public async Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(Guid modId, Guid versionId, Guid? currentUserId)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(modId)
            ?? throw new UserFriendlyException("模组不存在。");

        if (mod.Status == ModStatuses.Hidden)
            throw new UserFriendlyException("该模组已因违规被平台处置下架，禁止下载。");

        if (mod.Status == ModStatuses.Draft && mod.AuthorId != currentUserId)
            throw new UserFriendlyException("草稿阶段的模组仅作者本人可下载测试。");

        var version = await db.Queryable<GameModVersion>().InSingleAsync(versionId)
            ?? throw new UserFriendlyException("指定的版本不存在。");

        if (version.ModId != modId)
            throw new UserFriendlyException("版本归属不一致。");

        var file = await db.Queryable<FileStorage>().InSingleAsync(version.StorageFileId)
            ?? throw new UserFriendlyException("物理文件不存在。");

        var stream = await storageService.OpenReadAsync(file);

        // 累加下载量
        await db.Updateable<GameMod>()
            .SetColumns(m => m.DownloadCount == m.DownloadCount + 1)
            .Where(m => m.Id == modId)
            .ExecuteCommandAsync();

        return (stream, file.ContentType ?? "application/octet-stream", version.FileName);
    }

    public async Task SubscribeAsync(Guid modId, Guid currentUserId)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(modId)
            ?? throw new UserFriendlyException("模组不存在。");

        var exists = await db.Queryable<GameModSubscription>()
            .AnyAsync(s => s.UserId == currentUserId && s.ModId == modId);
        if (exists) return;

        var sub = new GameModSubscription
        {
            Id = IdGenerator.New(),
            UserId = currentUserId,
            ModId = modId,
            CreatedAt = DateTime.UtcNow
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(sub).ExecuteCommandAsync();
            await db.Updateable<GameMod>()
                .SetColumns(m => m.SubscriptionCount == m.SubscriptionCount + 1)
                .Where(m => m.Id == modId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UnsubscribeAsync(Guid modId, Guid currentUserId)
    {
        var sub = await db.Queryable<GameModSubscription>()
            .FirstAsync(s => s.UserId == currentUserId && s.ModId == modId);
        if (sub == null) return;

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<GameModSubscription>().Where(s => s.Id == sub.Id).ExecuteCommandAsync();
            await db.Updateable<GameMod>()
                .SetColumns(m => m.SubscriptionCount == SqlFunc.IIF(m.SubscriptionCount > 0, m.SubscriptionCount - 1, 0))
                .Where(m => m.Id == modId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<ModSummaryDto>> GetMyModsAsync(Guid currentUserId, PageRequest input)
    {
        var query = db.Queryable<GameMod, GameInfo>((m, g) => new JoinQueryInfos(
                JoinType.Inner, m.GameId == g.Id))
            .Where((m, g) => m.AuthorId == currentUserId)
            .OrderBy((m, g) => m.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var list = await query.Select((m, g) => new
        {
            m.Id,
            m.GameId,
            GameName = g.Name,
            m.AuthorId,
            m.ModIdentifier,
            m.Title,
            m.Summary,
            m.Cover,
            m.Category,
            m.Tags,
            m.License,
            m.ApiVersion,
            m.Status,
            m.CurrentVersionId,
            m.DownloadCount,
            m.SubscriptionCount,
            m.CreatedAt,
            m.UpdatedAt
        }).ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (list.Count == 0)
            return new PageResult<ModSummaryDto>([], total.Value, input.PageIndex, input.PageSize);

        var versionIds = list.Where(x => x.CurrentVersionId.HasValue).Select(x => x.CurrentVersionId!.Value).Distinct().ToList();
        var versions = versionIds.Count > 0
            ? await db.Queryable<GameModVersion>().Where(v => versionIds.Contains(v.Id)).ToListAsync()
            : [];
        var versionMap = versions.ToDictionary(v => v.Id, v => v.VersionStr);

        var items = list.Select(x => new ModSummaryDto
        {
            Id = x.Id,
            GameId = x.GameId,
            GameName = x.GameName,
            AuthorId = x.AuthorId,
            AuthorName = "我",
            ModIdentifier = x.ModIdentifier,
            Title = x.Title,
            Summary = x.Summary,
            Cover = x.Cover,
            Category = x.Category,
            Tags = x.Tags,
            License = x.License,
            ApiVersion = x.ApiVersion,
            Status = x.Status,
            CurrentVersionStr = x.CurrentVersionId.HasValue && versionMap.TryGetValue(x.CurrentVersionId.Value, out var vStr) ? vStr : null,
            DownloadCount = x.DownloadCount,
            SubscriptionCount = x.SubscriptionCount,
            IsSubscribed = false,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt
        }).ToList();

        return new PageResult<ModSummaryDto>(items, total.Value, input.PageIndex, input.PageSize);
    }
}
