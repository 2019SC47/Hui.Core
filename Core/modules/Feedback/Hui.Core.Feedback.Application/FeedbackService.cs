using Hui.Core;
using Hui.Core.Feedback.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Feedback;

public class FeedbackService(ISqlSugarClient db, IUnitOfWork unitOfWork, StorageService storageService) : IFeedbackService, ITransientDependency
{
    public async Task<Guid> CreateAsync(Guid userId, CreateFeedbackInput input)
    {
        if (!FeedbackProducts.IsValid(input.ProductCode))
            throw new UserFriendlyException("指定的产品目录无效。");
        if (!FeedbackTypes.IsValid(input.Type))
            throw new UserFriendlyException("指定的反馈类型无效。");

        var now = DateTime.UtcNow;
        var feedbackId = IdGenerator.New();
        var item = new FeedbackItem
        {
            Id = feedbackId,
            ProductCode = input.ProductCode.Trim().ToLowerInvariant(),
            Type = input.Type.Trim().ToLowerInvariant(),
            Title = input.Title.Trim(),
            Description = input.Description.Trim(),
            SubmitterUserId = userId,
            Status = FeedbackStatuses.Pending,
            Revision = 1,
            CreatedAt = now,
            UpdatedAt = now
        };

        var initialEvent = new FeedbackEvent
        {
            Id = IdGenerator.New(),
            FeedbackId = feedbackId,
            FromStatus = null,
            ToStatus = FeedbackStatuses.Pending,
            ActorUserId = userId,
            PublicMessage = "用户提交反馈",
            InternalNote = null,
            CreatedAt = now
        };

        var fileIds = input.AttachmentFileIds.Where(x => x != Guid.Empty).Distinct().Take(5).ToList();
        await EnsureOwnFilesAsync(fileIds, userId);
        var attachments = fileIds.Select((fileId, index) => new FeedbackAttachment
        {
            Id = IdGenerator.New(),
            FeedbackId = feedbackId,
            FileId = fileId,
            SortOrder = index + 1,
            CreatedAt = now
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(item).ExecuteCommandAsync();
            await db.Insertable(initialEvent).ExecuteCommandAsync();
            if (attachments.Count > 0)
            {
                await db.Insertable(attachments).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
            return feedbackId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<FeedbackListDto>> GetMyListAsync(Guid userId, FeedbackQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<FeedbackItem>()
            .Where(x => x.SubmitterUserId == userId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.ProductCode), x => x.ProductCode == input.ProductCode!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToLowerInvariant())
            .OrderByDescending(x => x.CreatedAt);

        var rows = await query.Select(x => new FeedbackListDto
        {
            Id = x.Id,
            ProductCode = x.ProductCode,
            Type = x.Type,
            Title = x.Title,
            Status = x.Status,
            IsPublic = x.IsPublic,
            VoteCount = x.VoteCount,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt
        }).ToPageListAsync(input.PageIndex, input.PageSize, total);

        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<FeedbackDetailDto> GetDetailAsync(Guid id, Guid userId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");

        if (item.SubmitterUserId != userId)
            throw new UserFriendlyException("无权查看该反馈。");

        var attachments = await db.Queryable<FeedbackAttachment>()
            .Where(x => x.FeedbackId == id)
            .OrderBy(x => x.SortOrder)
            .ToListAsync();

        var fileIds = attachments.Select(x => x.FileId).Distinct().ToList();
        var files = fileIds.Count > 0
            ? await db.Queryable<FileStorage>()
                .Where(x => fileIds.Contains(x.Id))
                .Select(x => new { x.Id, x.OriginalName, x.FileSize, x.ContentType })
                .ToListAsync()
            : [];
        var fileDict = files.ToDictionary(x => x.Id);

        var attachmentDtos = attachments.Select(x =>
        {
            var f = fileDict.GetValueOrDefault(x.FileId);
            return new FeedbackAttachmentDto
            {
                Id = x.Id,
                FileId = x.FileId,
                FileName = f?.OriginalName ?? string.Empty,
                FileSize = f?.FileSize ?? 0L,
                ContentType = f?.ContentType,
                DownloadUrl = $"/api/v1/feedback/{id}/attachments/{x.FileId}/download",
                SortOrder = x.SortOrder
            };
        }).ToList();

        var events = await db.Queryable<FeedbackEvent>()
            .Where(x => x.FeedbackId == id)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();

        var actorIds = events.Select(x => x.ActorUserId).Distinct().ToList();
        var userNames = actorIds.Count > 0
            ? (await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
                .Where((u, i) => actorIds.Contains(u.Id))
                .Select((u, i) => new { u.Id, Name = i.Nickname ?? i.Name ?? u.Account })
                .ToListAsync())
                .ToDictionary(x => x.Id, x => x.Name)
            : new Dictionary<Guid, string>();

        var eventDtos = events.Select(e => new FeedbackEventDto
        {
            Id = e.Id,
            FromStatus = e.FromStatus,
            ToStatus = e.ToStatus,
            ActorUserId = e.ActorUserId,
            ActorName = userNames.GetValueOrDefault(e.ActorUserId, "用户"),
            PublicMessage = e.PublicMessage,
            CreatedAt = e.CreatedAt
        }).ToList();

        return new FeedbackDetailDto
        {
            Id = item.Id,
            ProductCode = item.ProductCode,
            Type = item.Type,
            Title = item.Title,
            Description = item.Description,
            SubmitterUserId = item.SubmitterUserId,
            Status = item.Status,
            IsPublic = item.IsPublic,
            VoteCount = item.VoteCount,
            Revision = item.Revision,
            CreatedAt = item.CreatedAt,
            UpdatedAt = item.UpdatedAt,
            Attachments = attachmentDtos,
            Events = eventDtos
        };
    }

    public async Task AddSupplementAsync(Guid id, Guid userId, SupplementFeedbackInput input)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");

        if (item.SubmitterUserId != userId)
            throw new UserFriendlyException("无权操作此反馈。");

        if (FeedbackStatuses.IsTerminal(item.Status))
            throw new UserFriendlyException("该反馈已关闭，不能追加补充。");

        var now = DateTime.UtcNow;
        var newEvent = new FeedbackEvent
        {
            Id = IdGenerator.New(),
            FeedbackId = id,
            FromStatus = item.Status,
            ToStatus = item.Status,
            ActorUserId = userId,
            PublicMessage = input.Message.Trim(),
            InternalNote = null,
            CreatedAt = now
        };

        var fileIds = input.AttachmentFileIds.Where(x => x != Guid.Empty).Distinct().Take(5).ToList();
        await EnsureOwnFilesAsync(fileIds, userId);
        var newAttachments = fileIds.Select((fileId, index) => new FeedbackAttachment
        {
            Id = IdGenerator.New(),
            FeedbackId = id,
            FileId = fileId,
            SortOrder = 100 + index,
            CreatedAt = now
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(newEvent).ExecuteCommandAsync();
            if (newAttachments.Count > 0)
            {
                await db.Insertable(newAttachments).ExecuteCommandAsync();
            }
            await db.Updateable<FeedbackItem>()
                .SetColumns(x => new FeedbackItem { UpdatedAt = now })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> CanAccessAttachmentAsync(Guid fileId, Guid userId)
    {
        var attachment = await db.Queryable<FeedbackAttachment>()
            .Where(x => x.FileId == fileId)
            .FirstAsync();

        if (attachment == null) return false;

        var feedback = await db.Queryable<FeedbackItem>().InSingleAsync(attachment.FeedbackId);
        if (feedback == null || feedback.SubmitterUserId != userId) return false;

        var ownerId = await db.Queryable<FileStorage>()
            .Where(x => x.Id == fileId)
            .Select(x => x.CreatedBy)
            .FirstAsync();
        return ownerId == userId;
    }

    public async Task<(Stream Stream, string ContentType, string FileName)> GetAttachmentStreamAsync(Guid feedbackId, Guid fileId, Guid userId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(feedbackId)
            ?? throw new UserFriendlyException("反馈信息不存在。");

        if (item.SubmitterUserId != userId)
            throw new UserFriendlyException("无权下载该反馈附件。");

        var exists = await db.Queryable<FeedbackAttachment>()
            .AnyAsync(x => x.FeedbackId == feedbackId && x.FileId == fileId);
        if (!exists)
            throw new UserFriendlyException("附件不存在或不属于该反馈。");

        var file = await db.Queryable<FileStorage>().InSingleAsync(fileId)
            ?? throw new UserFriendlyException("物理文件不存在。");
        if (file.CreatedBy != userId)
            throw new UserFriendlyException("只能下载自己上传的附件。");

        var stream = await storageService.OpenReadAsync(file);
        return (stream, file.ContentType ?? "application/octet-stream", file.OriginalName);
    }

    private async Task EnsureOwnFilesAsync(IReadOnlyCollection<Guid> fileIds, Guid userId)
    {
        if (fileIds.Count == 0) return;

        var files = await db.Queryable<FileStorage>()
            .Where(x => fileIds.Contains(x.Id))
            .Select(x => new { x.Id, x.CreatedBy })
            .ToListAsync();
        if (files.Count != fileIds.Count)
            throw new UserFriendlyException("存在无效文件。");
        if (files.Any(x => x.CreatedBy != userId))
            throw new UserFriendlyException("只能关联自己上传的文件。");
    }

    public async Task<PageResult<FeedbackBoardItemDto>> GetBoardAsync(FeedbackBoardQueryInput input, Guid? currentUserId)
    {
        var productCode = string.IsNullOrWhiteSpace(input.ProductCode) ? null : input.ProductCode.Trim().ToLowerInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<FeedbackItem>()
            .Where(x => x.IsPublic && x.Type == FeedbackTypes.Feature)
            .Where(x => x.Status != FeedbackStatuses.Rejected && x.Status != FeedbackStatuses.Closed)
            .WhereIF(productCode != null, x => x.ProductCode == productCode)
            .OrderBy(x => new { x.VoteCount, x.PublishedAt }, OrderByType.Desc)
            .Select(x => new FeedbackBoardItemDto
            {
                Id = x.Id,
                ProductCode = x.ProductCode,
                Title = x.Title,
                Status = x.Status,
                VoteCount = x.VoteCount,
                PublishedAt = x.PublishedAt,
                SubmitterName = string.Empty
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (rows.Count == 0)
            return new PageResult<FeedbackBoardItemDto>(rows, total.Value, input.PageIndex, input.PageSize);

        var ids = rows.Select(x => x.Id).ToList();
        var items = await db.Queryable<FeedbackItem>()
            .Where(x => ids.Contains(x.Id))
            .Select(x => new { x.Id, x.SubmitterUserId })
            .ToListAsync();
        var names = await PublicNamesAsync(items.Select(x => x.SubmitterUserId).Distinct().ToList());
        var nameByItem = items.ToDictionary(x => x.Id, x => names.GetValueOrDefault(x.SubmitterUserId, string.Empty));
        var voted = await VotedIdsAsync(ids, currentUserId);
        foreach (var row in rows)
        {
            row.SubmitterName = nameByItem.GetValueOrDefault(row.Id, string.Empty);
            row.VotedByMe = voted.Contains(row.Id);
        }

        return new PageResult<FeedbackBoardItemDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<FeedbackBoardDetailDto> GetBoardDetailAsync(Guid id, Guid? currentUserId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("建议不存在或未公开。");
        if (!OnBoard(item))
            throw new UserFriendlyException("建议不存在或未公开。");

        var names = await PublicNamesAsync([item.SubmitterUserId]);
        var voted = await VotedIdsAsync([id], currentUserId);
        return new FeedbackBoardDetailDto
        {
            Id = item.Id,
            ProductCode = item.ProductCode,
            Title = item.Title,
            Description = item.Description,
            Status = item.Status,
            VoteCount = item.VoteCount,
            VotedByMe = voted.Contains(id),
            SubmitterName = names.GetValueOrDefault(item.SubmitterUserId, string.Empty),
            PublishedAt = item.PublishedAt
        };
    }

    public async Task PublishAsync(Guid id, Guid userId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");
        if (item.SubmitterUserId != userId)
            throw new UserFriendlyException("只能公开自己的建议。");
        if (item.Type != FeedbackTypes.Feature)
            throw new UserFriendlyException("只有建议可以公开到建议榜。");
        if (item.Status is FeedbackStatuses.Rejected or FeedbackStatuses.Closed)
            throw new UserFriendlyException("已驳回或已关闭的建议不能公开。");
        if (item.IsPublic)
            return;

        var now = DateTime.UtcNow;
        var publishedAt = item.PublishedAt ?? now;
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<FeedbackItem>()
                .SetColumns(x => new FeedbackItem
                {
                    IsPublic = true,
                    PublishedAt = publishedAt,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.SubmitterUserId == userId && !x.IsPublic
                    && x.Type == FeedbackTypes.Feature
                    && x.Status != FeedbackStatuses.Rejected
                    && x.Status != FeedbackStatuses.Closed)
                .ExecuteCommandAsync();
            if (changed == 0)
                throw new UserFriendlyException("建议当前不能公开。");

            await db.Insertable(BoardEvent(item, userId, "已公开到建议榜", now)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UnpublishAsync(Guid id, Guid userId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");
        if (item.SubmitterUserId != userId)
            throw new UserFriendlyException("只能撤回自己的建议。");
        if (!item.IsPublic)
            return;

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<FeedbackItem>()
                .SetColumns(x => new FeedbackItem { IsPublic = false, UpdatedAt = now })
                .Where(x => x.Id == id && x.SubmitterUserId == userId && x.IsPublic)
                .ExecuteCommandAsync();
            if (changed == 1)
                await db.Insertable(BoardEvent(item, userId, "已从建议榜撤回", now)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task VoteAsync(Guid id, Guid userId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("建议不存在或未公开。");
        if (!OnBoard(item))
            throw new UserFriendlyException("建议不存在或未公开。");

        var exists = await db.Queryable<FeedbackVote>().AnyAsync(x => x.FeedbackId == id && x.UserId == userId);
        if (exists)
            return;

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new FeedbackVote
            {
                FeedbackId = id,
                UserId = userId,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await db.Updateable<FeedbackItem>()
                .SetColumns(x => x.VoteCount == x.VoteCount + 1)
                .Where(x => x.Id == id && x.IsPublic)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UnvoteAsync(Guid id, Guid userId)
    {
        var exists = await db.Queryable<FeedbackVote>().AnyAsync(x => x.FeedbackId == id && x.UserId == userId);
        if (!exists)
            return;

        await unitOfWork.BeginAsync();
        try
        {
            var deleted = await db.Deleteable<FeedbackVote>()
                .Where(x => x.FeedbackId == id && x.UserId == userId)
                .ExecuteCommandAsync();
            if (deleted == 1)
            {
                await db.Updateable<FeedbackItem>()
                    .SetColumns(x => x.VoteCount == SqlFunc.IIF(x.VoteCount > 0, x.VoteCount - 1, 0))
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static bool OnBoard(FeedbackItem item) =>
        item.IsPublic
        && item.Type == FeedbackTypes.Feature
        && item.Status != FeedbackStatuses.Rejected
        && item.Status != FeedbackStatuses.Closed;

    private static FeedbackEvent BoardEvent(FeedbackItem item, Guid actorId, string message, DateTime now) => new()
    {
        Id = IdGenerator.New(),
        FeedbackId = item.Id,
        FromStatus = item.Status,
        ToStatus = item.Status,
        ActorUserId = actorId,
        PublicMessage = message,
        CreatedAt = now
    };

    private async Task<Dictionary<Guid, string>> PublicNamesAsync(List<Guid> userIds)
    {
        if (userIds.Count == 0)
            return [];

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, info.Nickname, info.Name, user.LoginName, user.Account })
            .ToListAsync();
        return users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForPublic(x.Nickname, x.Name, x.LoginName, x.Account));
    }

    private async Task<HashSet<Guid>> VotedIdsAsync(List<Guid> feedbackIds, Guid? currentUserId)
    {
        if (feedbackIds.Count == 0 || currentUserId == null)
            return [];

        var voted = await db.Queryable<FeedbackVote>()
            .Where(x => x.UserId == currentUserId.Value && feedbackIds.Contains(x.FeedbackId))
            .Select(x => x.FeedbackId)
            .ToListAsync();
        return voted.ToHashSet();
    }
}
