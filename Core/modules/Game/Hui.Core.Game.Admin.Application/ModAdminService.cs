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

namespace Hui.Core.Game.Admin;

public class ModAdminService(
    ISqlSugarClient db,
    StorageService storageService,
    IUnitOfWork unitOfWork) : ApplicationService
{
    public async Task<PageResult<ModAdminItemDto>> GetListAsync(ModAdminQueryInput input)
    {
        var query = db.Queryable<GameMod, GameInfo>((m, g) => new JoinQueryInfos(
                JoinType.Inner, m.GameId == g.Id))
            .WhereIF(input.GameId.HasValue, (m, g) => m.GameId == input.GameId)
            .WhereIF(input.AuthorId.HasValue, (m, g) => m.AuthorId == input.AuthorId)
            .WhereIF(input.Status.HasValue, (m, g) => m.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), (m, g) => m.Category == input.Category!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (m, g) =>
                m.Title.Contains(input.Keyword!) || m.ModIdentifier.Contains(input.Keyword!) || (m.Summary != null && m.Summary.Contains(input.Keyword!)))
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
            m.Cover,
            m.Category,
            m.License,
            m.ApiVersion,
            m.Status,
            m.DownloadCount,
            m.SubscriptionCount,
            m.CreatedAt,
            m.UpdatedAt
        }).ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (list.Count == 0)
            return new PageResult<ModAdminItemDto>([], total.Value, input.PageIndex, input.PageSize);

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

        var items = list.Select(x =>
        {
            var authorName = x.AuthorId.ToString();
            if (authorMap.TryGetValue(x.AuthorId, out var u))
            {
                // 管理端责任主体真实姓名优先口径：Name -> Nickname -> LoginName -> Account (严格非空白校验)
                authorName = !string.IsNullOrWhiteSpace(u.Name) ? u.Name.Trim()
                    : !string.IsNullOrWhiteSpace(u.Nickname) ? u.Nickname.Trim()
                    : !string.IsNullOrWhiteSpace(u.LoginName) ? u.LoginName.Trim()
                    : u.Account;
            }

            return new ModAdminItemDto
            {
                Id = x.Id,
                GameId = x.GameId,
                GameName = x.GameName,
                AuthorId = x.AuthorId,
                AuthorName = authorName,
                ModIdentifier = x.ModIdentifier,
                Title = x.Title,
                Cover = x.Cover,
                Category = x.Category,
                License = x.License,
                ApiVersion = x.ApiVersion,
                Status = x.Status,
                DownloadCount = x.DownloadCount,
                SubscriptionCount = x.SubscriptionCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            };
        }).ToList();

        return new PageResult<ModAdminItemDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ModAdminDetailDto?> GetAsync(Guid id)
    {
        var mod = await db.Queryable<GameMod>().InSingleAsync(id);
        if (mod == null) return null;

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
            authorName = !string.IsNullOrWhiteSpace(author.Name) ? author.Name.Trim()
                : !string.IsNullOrWhiteSpace(author.Nickname) ? author.Nickname.Trim()
                : !string.IsNullOrWhiteSpace(author.LoginName) ? author.LoginName.Trim()
                : author.Account;
        }

        var versions = await db.Queryable<GameModVersion>()
            .Where(v => v.ModId == id)
            .OrderBy(v => v.VersionCode, OrderByType.Desc)
            .ToListAsync();

        var versionDtos = versions.Select(v => new ModAdminVersionDto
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
            DownloadUrl = $"/api/v1/admin/mods/{mod.Id}/versions/{v.Id}/download",
            CreatedAt = v.CreatedAt
        }).ToList();

        var audits = await db.Queryable<GameModAudit>()
            .Where(a => a.ModId == id)
            .OrderBy(a => a.CreatedAt, OrderByType.Desc)
            .ToListAsync();

        var operatorIds = audits.Select(a => a.OperatorUserId).Distinct().ToList();
        var operators = operatorIds.Count > 0
            ? await db.Queryable<SUser, SUserInfo>((u, info) => new JoinQueryInfos(JoinType.Left, u.Id == info.UserId))
                .Where((u, info) => operatorIds.Contains(u.Id))
                .Select((u, info) => new { u.Id, u.Account, u.LoginName, info.Name, info.Nickname })
                .ToListAsync()
            : [];
        var operatorMap = operators.ToDictionary(x => x.Id);

        var auditDtos = audits.Select(a =>
        {
            var opName = a.OperatorUserId.ToString();
            if (operatorMap.TryGetValue(a.OperatorUserId, out var op))
            {
                opName = !string.IsNullOrWhiteSpace(op.Name) ? op.Name.Trim()
                    : !string.IsNullOrWhiteSpace(op.Nickname) ? op.Nickname.Trim()
                    : !string.IsNullOrWhiteSpace(op.LoginName) ? op.LoginName.Trim()
                    : op.Account;
            }

            return new ModAdminAuditDto
            {
                Id = a.Id,
                ModId = a.ModId,
                OperatorUserId = a.OperatorUserId,
                OperatorName = opName,
                Action = a.Action,
                Reason = a.Reason,
                CreatedAt = a.CreatedAt
            };
        }).ToList();

        return new ModAdminDetailDto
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
            DownloadCount = mod.DownloadCount,
            SubscriptionCount = mod.SubscriptionCount,
            CreatedAt = mod.CreatedAt,
            UpdatedAt = mod.UpdatedAt,
            Versions = versionDtos,
            Audits = auditDtos
        };
    }

    public async Task ChangeStatusAsync(Guid id, Guid operatorUserId, ChangeModStatusInput input)
    {
        if (!ModStatuses.IsValid(input.Status))
            throw new UserFriendlyException("目标状态无效。");

        var mod = await db.Queryable<GameMod>().InSingleAsync(id)
            ?? throw new UserFriendlyException("模组不存在。");

        if (!ModStatuses.CanAdminTransition(mod.Status, input.Status))
            throw new UserFriendlyException($"当前状态（{mod.Status}）不支持变更为目标状态（{input.Status}）。管理端仅支持已发布与已下架之间的违规下架与恢复上架。");

        var reason = input.Reason.Trim();
        var now = DateTime.UtcNow;

        var audit = new GameModAudit
        {
            Id = IdGenerator.New(),
            ModId = id,
            OperatorUserId = operatorUserId,
            Action = input.Status == ModStatuses.Hidden ? "take_down" : "restore",
            Reason = reason,
            CreatedAt = now
        };

        var notification = new SNotification
        {
            Id = IdGenerator.New(),
            UserId = mod.AuthorId,
            Title = input.Status == ModStatuses.Hidden
                ? $"您的模组【{mod.Title}】已被管理员违规处置下架"
                : $"您的模组【{mod.Title}】已恢复上架",
            Content = $"处置原因：{reason}",
            Type = NotificationTypes.System,
            IsRead = false,
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(audit).ExecuteCommandAsync();
            await db.Updateable<GameMod>()
                .SetColumns(m => new GameMod
                {
                    Status = input.Status,
                    UpdatedAt = now
                })
                .Where(m => m.Id == id)
                .ExecuteCommandAsync();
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
        var mod = await db.Queryable<GameMod>().InSingleAsync(id)
            ?? throw new UserFriendlyException("模组不存在。");

        var version = await db.Queryable<GameModVersion>()
            .FirstAsync(v => v.Id == versionId && v.ModId == id)
            ?? throw new UserFriendlyException("指定的模组版本不存在。");

        var storageFile = await db.Queryable<FileStorage>().InSingleAsync(version.StorageFileId)
            ?? throw new UserFriendlyException("物理文件不存在。");

        // 管理端取证预览/下载不累加公开 DownloadCount 计数
        var stream = await storageService.OpenReadAsync(storageFile);
        return (stream, "application/octet-stream", version.FileName);
    }
}
