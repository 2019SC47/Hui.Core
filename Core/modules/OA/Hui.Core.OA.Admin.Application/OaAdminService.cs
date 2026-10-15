using Hui.Core;
using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    NotificationService notificationService) : ITransientDependency
{
    public async Task<PageResult<OaNoticeAdminDto>> GetNoticesAsync(OaNoticeAdminQuery input)
    {
        var keyword = Normalize(input.Keyword);
        var noticeType = Normalize(input.NoticeType);
        var query = db.Queryable<OaNotice>()
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!))
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(noticeType), x => x.NoticeType == noticeType)
            .OrderBy(x => x.IsTop, OrderByType.Desc)
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaNoticeAdminDto
            {
                Id = x.Id,
                Title = x.Title,
                NoticeType = x.NoticeType,
                Status = x.Status,
                IsTop = x.IsTop,
                PublishAt = x.PublishAt,
                ExpireAt = x.ExpireAt,
                ReadCount = SqlFunc.Subqueryable<OaNoticeRead>().Where(r => r.NoticeId == x.Id).Count(),
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaNoticeAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaNoticeAdminDetailDto?> GetNoticeAsync(Guid id)
    {
        var dto = await db.Queryable<OaNotice>()
            .Where(x => x.Id == id)
            .Select(x => new OaNoticeAdminDetailDto
            {
                Id = x.Id,
                Title = x.Title,
                Content = x.Content,
                NoticeType = x.NoticeType,
                Status = x.Status,
                IsTop = x.IsTop,
                PublishAt = x.PublishAt,
                ExpireAt = x.ExpireAt,
                ReadCount = SqlFunc.Subqueryable<OaNoticeRead>().Where(r => r.NoticeId == x.Id).Count(),
                CreatedAt = x.CreatedAt
            }).FirstAsync();
        if (dto == null) return null;

        dto.Targets = await db.Queryable<OaNoticeTarget>()
            .Where(x => x.NoticeId == id)
            .OrderBy(x => x.TargetType)
            .Select(x => new OaNoticeTargetAdminDto
            {
                TargetType = x.TargetType,
                TargetId = x.TargetId
            }).ToListAsync();
        return dto;
    }

    public async Task<Guid> SaveNoticeAsync(SaveOaNoticeInput input, Guid userId)
    {
        var id = input.Id ?? IdGenerator.New();
        var current = input.Id.HasValue
            ? await db.Queryable<OaNotice>().Where(x => x.Id == id).FirstAsync()
            : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("公告不存在。");

        var targets = NormalizeTargets(input.Targets, id);
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (current == null)
            {
                await db.Insertable(new OaNotice
                {
                    Id = id,
                    Title = input.Title.Trim(),
                    Content = input.Content.Trim(),
                    NoticeType = input.NoticeType.Trim().ToUpperInvariant(),
                    Status = OaNoticeStatuses.Draft,
                    IsTop = input.IsTop,
                    ExpireAt = input.ExpireAt,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<OaNotice>()
                    .SetColumns(x => new OaNotice
                    {
                        Title = input.Title.Trim(),
                        Content = input.Content.Trim(),
                        NoticeType = input.NoticeType.Trim().ToUpperInvariant(),
                        IsTop = input.IsTop,
                        ExpireAt = input.ExpireAt,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
                await db.Deleteable<OaNoticeTarget>().Where(x => x.NoticeId == id).ExecuteCommandAsync();
            }

            await db.Insertable(targets).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishNoticeAsync(Guid id, Guid userId)
    {
        var notice = await db.Queryable<OaNotice>().Where(x => x.Id == id).FirstAsync();
        if (notice == null) throw new UserFriendlyException("公告不存在。");
        if (notice.Status == OaNoticeStatuses.Published) return;

        var targets = await db.Queryable<OaNoticeTarget>().Where(x => x.NoticeId == id).ToListAsync();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<OaNotice>()
                .SetColumns(x => new OaNotice
                {
                    Status = OaNoticeStatuses.Published,
                    PublishAt = now,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Status != OaNoticeStatuses.Published)
                .ExecuteCommandAsync();
            await notificationService.CreateBroadcastAsync(new CreateNotificationBroadcastInput
            {
                ActorUserId = userId,
                Type = NotificationTypes.System,
                Title = $"新公告：{notice.Title}",
                Content = notice.Content,
                BizType = NotificationBizTypes.OaNotice,
                BizId = id,
                Targets = targets.Select(target => new CreateNotificationBroadcastTargetInput
                {
                    TargetType = target.TargetType,
                    TargetId = target.TargetId
                }).ToList()
            });
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<OaLeaveAdminDto>> GetLeavesAsync(OaRequestAdminQuery input)
    {
        var keyword = Normalize(input.Keyword);
        var query = db.Queryable<OaLeaveRequest, SUser, SUserInfo>((request, user, info) => new object[]
            {
                JoinType.Inner, request.ApplicantUserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.ApplicantUserId.HasValue, (request, user, info) => request.ApplicantUserId == input.ApplicantUserId)
            .WhereIF(input.Status.HasValue, (request, user, info) => request.Status == input.Status)
            .WhereIF(input.From.HasValue, (request, user, info) => request.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, (request, user, info) => request.CreatedAt <= input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (request, user, info) =>
                request.RequestNo.Contains(keyword!) || request.Reason.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Name!.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((request, user, info) => request.CreatedAt, OrderByType.Desc)
            .Select((request, user, info) => new OaLeaveAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                ApplicantName = info.Name ?? info.Nickname ?? user.Account,
                LeaveType = request.LeaveType,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                DurationHours = request.DurationHours,
                Reason = request.Reason,
                Status = request.Status,
                WorkflowInstanceId = request.WorkflowInstanceId,
                CreatedAt = request.CreatedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyApplicantNamesAsync(items, x => x.ApplicantUserId, (x, name) => x.ApplicantName = name);
        return new PageResult<OaLeaveAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<OaTripAdminDto>> GetTripsAsync(OaRequestAdminQuery input)
    {
        var keyword = Normalize(input.Keyword);
        var query = db.Queryable<OaTripRequest, SUser, SUserInfo>((request, user, info) => new object[]
            {
                JoinType.Inner, request.ApplicantUserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.ApplicantUserId.HasValue, (request, user, info) => request.ApplicantUserId == input.ApplicantUserId)
            .WhereIF(input.Status.HasValue, (request, user, info) => request.Status == input.Status)
            .WhereIF(input.From.HasValue, (request, user, info) => request.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, (request, user, info) => request.CreatedAt <= input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (request, user, info) =>
                request.RequestNo.Contains(keyword!) || request.Reason.Contains(keyword!) || request.Destination.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Name!.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((request, user, info) => request.CreatedAt, OrderByType.Desc)
            .Select((request, user, info) => new OaTripAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                ApplicantName = info.Name ?? info.Nickname ?? user.Account,
                Destination = request.Destination,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Reason = request.Reason,
                EstimatedAmount = request.EstimatedAmount,
                Status = request.Status,
                WorkflowInstanceId = request.WorkflowInstanceId,
                CreatedAt = request.CreatedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyApplicantNamesAsync(items, x => x.ApplicantUserId, (x, name) => x.ApplicantName = name);
        return new PageResult<OaTripAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<OaOvertimeAdminDto>> GetOvertimesAsync(OaRequestAdminQuery input)
    {
        var keyword = Normalize(input.Keyword);
        var query = db.Queryable<OaOvertimeRequest, SUser, SUserInfo>((request, user, info) => new object[]
            {
                JoinType.Inner, request.ApplicantUserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.ApplicantUserId.HasValue, (request, user, info) => request.ApplicantUserId == input.ApplicantUserId)
            .WhereIF(input.Status.HasValue, (request, user, info) => request.Status == input.Status)
            .WhereIF(input.From.HasValue, (request, user, info) => request.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, (request, user, info) => request.CreatedAt <= input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (request, user, info) =>
                request.RequestNo.Contains(keyword!) || request.Reason.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Name!.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((request, user, info) => request.CreatedAt, OrderByType.Desc)
            .Select((request, user, info) => new OaOvertimeAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                ApplicantName = info.Name ?? info.Nickname ?? user.Account,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                DurationMinutes = request.DurationMinutes,
                SettlementType = request.SettlementType,
                Reason = request.Reason,
                Status = request.Status,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyApplicantNamesAsync(items, x => x.ApplicantUserId, (x, name) => x.ApplicantName = name);
        return new PageResult<OaOvertimeAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<OaExpenseAdminDto>> GetExpensesAsync(OaRequestAdminQuery input)
    {
        var keyword = Normalize(input.Keyword);
        var query = db.Queryable<OaExpenseRequest, SUser, SUserInfo>((request, user, info) => new object[]
            {
                JoinType.Inner, request.ApplicantUserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.ApplicantUserId.HasValue, (request, user, info) => request.ApplicantUserId == input.ApplicantUserId)
            .WhereIF(input.Status.HasValue, (request, user, info) => request.Status == input.Status)
            .WhereIF(input.From.HasValue, (request, user, info) => request.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, (request, user, info) => request.CreatedAt <= input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (request, user, info) =>
                request.RequestNo.Contains(keyword!) || request.Reason.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Name!.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((request, user, info) => request.CreatedAt, OrderByType.Desc)
            .Select((request, user, info) => new OaExpenseAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                ApplicantName = info.Name ?? info.Nickname ?? user.Account,
                ExpenseType = request.ExpenseType,
                TotalAmount = request.TotalAmount,
                Reason = request.Reason,
                Status = request.Status,
                WorkflowInstanceId = request.WorkflowInstanceId,
                CreatedAt = request.CreatedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyApplicantNamesAsync(items, x => x.ApplicantUserId, (x, name) => x.ApplicantName = name);
        return new PageResult<OaExpenseAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ApplyApplicantNamesAsync<T>(List<T> items, Func<T, Guid> userId, Action<T, string> setName)
    {
        var ids = items.Select(userId).Distinct().ToList();
        if (ids.Count == 0)
            return;

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => ids.Contains(user.Id))
            .Select((user, info) => new { user.Id, info.Name, info.Nickname, user.LoginName, user.Account })
            .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
        {
            if (names.TryGetValue(userId(item), out var name))
                setName(item, name);
        }
    }

    public Task OfflineNoticeAsync(Guid id) => db.Updateable<OaNotice>()
        .SetColumns(x => new OaNotice
        {
            Status = OaNoticeStatuses.Offline,
            UpdatedAt = DateTime.UtcNow
        })
        .Where(x => x.Id == id && x.Status == OaNoticeStatuses.Published)
        .ExecuteCommandAsync();

    public async Task DeleteNoticeAsync(Guid id)
    {
        var notice = await db.Queryable<OaNotice>().Where(x => x.Id == id).FirstAsync();
        if (notice == null) return;
        if (notice.Status == OaNoticeStatuses.Published) throw new UserFriendlyException("已发布公告请先下线再删除。");

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<OaNoticeRead>().Where(x => x.NoticeId == id).ExecuteCommandAsync();
            await db.Deleteable<OaNoticeTarget>().Where(x => x.NoticeId == id).ExecuteCommandAsync();
            await db.Deleteable<OaNotice>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<List<OaMeetingRoomAdminDto>> GetMeetingRoomsAsync() => db.Queryable<OaMeetingRoom>()
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new OaMeetingRoomAdminDto
        {
            Id = x.Id,
            Name = x.Name,
            Location = x.Location,
            Capacity = x.Capacity,
            Equipment = x.Equipment,
            Description = x.Description,
            Enabled = x.Enabled,
            Sort = x.Sort
        }).ToListAsync();

    public async Task<Guid> SaveMeetingRoomAsync(SaveOaMeetingRoomInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var affected = await db.Updateable<OaMeetingRoom>()
                .SetColumns(x => new OaMeetingRoom
                {
                    Name = input.Name.Trim(),
                    Location = input.Location.Trim(),
                    Capacity = input.Capacity,
                    Equipment = Normalize(input.Equipment),
                    Description = Normalize(input.Description),
                    Enabled = input.Enabled,
                    Sort = input.Sort,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("会议室不存在。");
            return id;
        }

        await db.Insertable(new OaMeetingRoom
        {
            Id = id,
            Name = input.Name.Trim(),
            Location = input.Location.Trim(),
            Capacity = input.Capacity,
            Equipment = Normalize(input.Equipment),
            Description = Normalize(input.Description),
            Enabled = input.Enabled,
            Sort = input.Sort,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteMeetingRoomAsync(Guid id)
    {
        var now = DateTime.UtcNow;
        if (await db.Queryable<OaMeeting>().AnyAsync(x =>
                x.RoomId == id && x.Status == OaMeetingStatuses.Scheduled && x.EndAt > now))
            throw new UserFriendlyException("会议室存在未结束会议，不能删除。");

        await db.Deleteable<OaMeetingRoom>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    private static List<OaNoticeTarget> NormalizeTargets(List<SaveOaNoticeTargetInput> input, Guid noticeId)
    {
        var normalized = input.Select(x => new
            {
                Type = x.TargetType.Trim().ToUpperInvariant(),
                x.TargetId
            })
            .Distinct()
            .ToList();

        if (normalized.Any(x => x.Type == OaNoticeTargetTypes.All))
        {
            return
            [
                new OaNoticeTarget
                {
                    Id = IdGenerator.New(),
                    NoticeId = noticeId,
                    TargetType = OaNoticeTargetTypes.All
                }
            ];
        }

        if (normalized.Count == 0) throw new UserFriendlyException("公告必须设置可见范围。");
        foreach (var item in normalized)
        {
            if (item.Type is not OaNoticeTargetTypes.Department and not OaNoticeTargetTypes.User)
                throw new UserFriendlyException("公告可见范围类型不正确。");
            if (!item.TargetId.HasValue || item.TargetId == Guid.Empty)
                throw new UserFriendlyException("部门或人员可见范围必须指定目标。");
        }

        return normalized.Select(x => new OaNoticeTarget
        {
            Id = IdGenerator.New(),
            NoticeId = noticeId,
            TargetType = x.Type,
            TargetId = x.TargetId
        }).ToList();
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

