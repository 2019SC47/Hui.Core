using Hui.Core;
using Hui.Core.Feedback.Entities;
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

namespace Hui.Core.Feedback.Admin;

public class FeedbackAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork, StorageService storageService) : IFeedbackAdminService, ITransientDependency
{
    public async Task<PageResult<FeedbackAdminListDto>> GetListAsync(FeedbackAdminQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<FeedbackItem>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.ProductCode), x => x.ProductCode == input.ProductCode!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToLowerInvariant())
            .WhereIF(input.SubmitterUserId.HasValue, x => x.SubmitterUserId == input.SubmitterUserId!.Value)
            .WhereIF(input.AssigneeUserId.HasValue, x => x.AssigneeUserId == input.AssigneeUserId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!.Trim()) || x.Description.Contains(input.Keyword!.Trim()))
            .OrderByDescending(x => x.CreatedAt);

        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);

        var submitterIds = rows.Select(x => x.SubmitterUserId).Distinct().ToList();
        var assigneeIds = rows.Where(x => x.AssigneeUserId.HasValue).Select(x => x.AssigneeUserId!.Value).Distinct().ToList();
        var allUserIds = submitterIds.Union(assigneeIds).Distinct().ToList();

        var users = allUserIds.Count > 0
            ? await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
                .Where((u, i) => allUserIds.Contains(u.Id))
                .Select((u, i) => new { u.Id, u.Account, u.LoginName, i.Name, i.Nickname })
                .ToListAsync()
            : [];
        var userDict = users.ToDictionary(x => x.Id, x => (Username: x.Account, Name: UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account)));

        var dtos = rows.Select(x =>
        {
            var submitter = userDict.GetValueOrDefault(x.SubmitterUserId);
            var assignee = x.AssigneeUserId.HasValue ? userDict.GetValueOrDefault(x.AssigneeUserId.Value) : default;

            return new FeedbackAdminListDto
            {
                Id = x.Id,
                ProductCode = x.ProductCode,
                Type = x.Type,
                Title = x.Title,
                SubmitterUserId = x.SubmitterUserId,
                SubmitterUsername = submitter.Username ?? string.Empty,
                SubmitterName = submitter.Name ?? string.Empty,
                AssigneeUserId = x.AssigneeUserId,
                AssigneeName = assignee.Name,
                Status = x.Status,
                IsPublic = x.IsPublic,
                VoteCount = x.VoteCount,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            };
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<FeedbackAdminDetailDto> GetDetailAsync(Guid id)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");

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
            return new FeedbackAdminAttachmentDto
            {
                Id = x.Id,
                FileId = x.FileId,
                FileName = f?.OriginalName ?? string.Empty,
                FileSize = f?.FileSize ?? 0L,
                ContentType = f?.ContentType,
                DownloadUrl = $"/api/v1/admin/feedback/{id}/attachments/{x.FileId}/download",
                SortOrder = x.SortOrder,
                CreatedAt = x.CreatedAt
            };
        }).ToList();

        var events = await db.Queryable<FeedbackEvent>()
            .Where(x => x.FeedbackId == id)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();

        var userIds = events.Select(x => x.ActorUserId)
            .Append(item.SubmitterUserId)
            .Concat(item.AssigneeUserId.HasValue ? [item.AssigneeUserId.Value] : Enumerable.Empty<Guid>())
            .Distinct()
            .ToList();

        var users = userIds.Count > 0
            ? await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
                .Where((u, i) => userIds.Contains(u.Id))
                .Select((u, i) => new { u.Id, u.Account, u.LoginName, i.Name, i.Nickname })
                .ToListAsync()
            : [];
        var userDict = users.ToDictionary(x => x.Id, x => (Username: x.Account, Name: UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account)));

        var submitter = userDict.GetValueOrDefault(item.SubmitterUserId);
        var assignee = item.AssigneeUserId.HasValue ? userDict.GetValueOrDefault(item.AssigneeUserId.Value) : default;

        var eventDtos = events.Select(e =>
        {
            var actor = userDict.GetValueOrDefault(e.ActorUserId);
            return new FeedbackAdminEventDto
            {
                Id = e.Id,
                FromStatus = e.FromStatus,
                ToStatus = e.ToStatus,
                ActorUserId = e.ActorUserId,
                ActorUsername = actor.Username ?? string.Empty,
                ActorName = actor.Name ?? string.Empty,
                PublicMessage = e.PublicMessage,
                InternalNote = e.InternalNote,
                CreatedAt = e.CreatedAt
            };
        }).ToList();

        return new FeedbackAdminDetailDto
        {
            Id = item.Id,
            ProductCode = item.ProductCode,
            Type = item.Type,
            Title = item.Title,
            Description = item.Description,
            SubmitterUserId = item.SubmitterUserId,
            SubmitterUsername = submitter.Username ?? string.Empty,
            SubmitterName = submitter.Name ?? string.Empty,
            AssigneeUserId = item.AssigneeUserId,
            AssigneeName = assignee.Name,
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

    public async Task AssignAsync(Guid id, Guid currentAdminUserId, AssignFeedbackInput input)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");

        var targetUser = await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
            .Where((u, i) => u.Id == input.AssigneeUserId)
            .Select((u, i) => new { u.Id, u.Account, u.LoginName, i.Name, i.Nickname })
            .FirstAsync()
            ?? throw new UserFriendlyException("指派的处理人不存在。");

        var now = DateTime.UtcNow;
        var assignEvent = new FeedbackEvent
        {
            Id = IdGenerator.New(),
            FeedbackId = id,
            FromStatus = item.Status,
            ToStatus = item.Status,
            ActorUserId = currentAdminUserId,
            PublicMessage = null,
            InternalNote = $"指派处理人为：{UserDisplayNames.ForAdmin(targetUser.Name, targetUser.Nickname, targetUser.LoginName, targetUser.Account)}",
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(assignEvent).ExecuteCommandAsync();
            await db.Updateable<FeedbackItem>()
                .SetColumns(x => new FeedbackItem
                {
                    AssigneeUserId = input.AssigneeUserId,
                    UpdatedAt = now
                })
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

    public async Task ProcessAsync(Guid id, Guid currentAdminUserId, ProcessFeedbackInput input)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");

        if (item.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("反馈信息已被其他人修改，请刷新后重试。");

        var toStatus = input.ToStatus.Trim().ToLowerInvariant();
        if (!FeedbackStatuses.All.Contains(toStatus))
            throw new UserFriendlyException("目标流转状态无效。");

        if (!FeedbackStatuses.CanTransition(item.Status, toStatus))
            throw new UserFriendlyException($"当前状态 [{item.Status}] 不能直接流转到 [{toStatus}]。");

        if (toStatus == FeedbackStatuses.Rejected && string.IsNullOrWhiteSpace(input.PublicMessage))
            throw new UserFriendlyException("驳回反馈时必须填写公开驳回原因。");

        var now = DateTime.UtcNow;
        var processEvent = new FeedbackEvent
        {
            Id = IdGenerator.New(),
            FeedbackId = id,
            FromStatus = item.Status,
            ToStatus = toStatus,
            ActorUserId = currentAdminUserId,
            PublicMessage = string.IsNullOrWhiteSpace(input.PublicMessage) ? null : input.PublicMessage.Trim(),
            InternalNote = string.IsNullOrWhiteSpace(input.InternalNote) ? null : input.InternalNote.Trim(),
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(processEvent).ExecuteCommandAsync();
            var updatedRows = await db.Updateable<FeedbackItem>()
                .SetColumns(x => new FeedbackItem
                {
                    Status = toStatus,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();

            if (updatedRows == 0)
                throw new UserFriendlyException("并发更新冲突，请刷新后重试。");

            if (toStatus is FeedbackStatuses.Rejected or FeedbackStatuses.Closed)
            {
                await db.Updateable<FeedbackItem>()
                    .SetColumns(x => new FeedbackItem { IsPublic = false, UpdatedAt = now })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }

            // 通知提交人
            if (!string.IsNullOrWhiteSpace(input.PublicMessage) || toStatus != item.Status)
            {
                var notification = new SNotification
                {
                    Id = IdGenerator.New(),
                    UserId = item.SubmitterUserId,
                    Type = NotificationTypes.System,
                    Title = "您的用户反馈有了新进展",
                    Content = string.IsNullOrWhiteSpace(input.PublicMessage)
                        ? $"您的反馈 [{item.Title}] 状态已变更为 [{toStatus}]。"
                        : $"您的反馈 [{item.Title}] 收到处理回复：{input.PublicMessage}",
                    BizType = "feedback",
                    BizId = item.Id,
                    IsRead = false,
                    CreatedAt = now
                };
                await db.Insertable(notification).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UnpublishAsync(Guid id, Guid currentAdminUserId)
    {
        var item = await db.Queryable<FeedbackItem>().InSingleAsync(id)
            ?? throw new UserFriendlyException("反馈信息不存在。");
        if (!item.IsPublic)
            return;

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<FeedbackItem>()
                .SetColumns(x => new FeedbackItem { IsPublic = false, UpdatedAt = now })
                .Where(x => x.Id == id && x.IsPublic)
                .ExecuteCommandAsync();
            if (changed == 1)
            {
                await db.Insertable(new FeedbackEvent
                {
                    Id = IdGenerator.New(),
                    FeedbackId = id,
                    FromStatus = item.Status,
                    ToStatus = item.Status,
                    ActorUserId = currentAdminUserId,
                    PublicMessage = "已从公开建议榜撤下",
                    CreatedAt = now
                }).ExecuteCommandAsync();
                await db.Insertable(new SNotification
                {
                    Id = IdGenerator.New(),
                    UserId = item.SubmitterUserId,
                    Type = NotificationTypes.System,
                    Title = "您的建议已从公开榜撤下",
                    Content = $"建议 [{item.Title}] 已不再公开展示。",
                    BizType = "feedback",
                    BizId = item.Id,
                    IsRead = false,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<(Stream Stream, string ContentType, string FileName)> GetAttachmentStreamAsync(Guid feedbackId, Guid fileId)
    {
        var exists = await db.Queryable<FeedbackAttachment>()
            .AnyAsync(x => x.FeedbackId == feedbackId && x.FileId == fileId);
        if (!exists)
            throw new UserFriendlyException("附件不存在或不属于该反馈工单。");

        var file = await db.Queryable<FileStorage>().InSingleAsync(fileId)
            ?? throw new UserFriendlyException("物理文件不存在。");

        var stream = await storageService.OpenReadAsync(file);
        return (stream, file.ContentType ?? "application/octet-stream", file.OriginalName);
    }
}
