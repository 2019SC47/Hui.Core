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

namespace Hui.Core.OA;

public sealed class OaService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    NotificationService notificationService) : ITransientDependency
{
    public async Task<PageResult<OaNoticeDto>> GetNoticesAsync(OaNoticeQuery input, Guid userId)
    {
        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync();
        var hasDepartment = employee != null;
        var departmentId = employee?.DeptId ?? Guid.Empty;
        var now = DateTime.UtcNow;
        var noticeType = Normalize(input.NoticeType);

        var query = db.Queryable<OaNotice>()
            .Where(x => x.Status == OaNoticeStatuses.Published)
            .Where(x => (x.PublishAt == null || x.PublishAt <= now) && (x.ExpireAt == null || x.ExpireAt > now))
            .WhereIF(!string.IsNullOrWhiteSpace(noticeType), x => x.NoticeType == noticeType)
            .Where(x => SqlFunc.Subqueryable<OaNoticeTarget>().Where(t =>
                t.NoticeId == x.Id &&
                (t.TargetType == OaNoticeTargetTypes.All ||
                 (t.TargetType == OaNoticeTargetTypes.User && t.TargetId == userId) ||
                 (t.TargetType == OaNoticeTargetTypes.Department && t.TargetId == departmentId)))
                .Any())
            .OrderBy(x => x.IsTop, OrderByType.Desc)
            .OrderBy(x => x.PublishAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaNoticeDto
            {
                Id = x.Id,
                Title = x.Title,
                NoticeType = x.NoticeType,
                IsTop = x.IsTop,
                PublishAt = x.PublishAt,
                ExpireAt = x.ExpireAt,
                IsRead = SqlFunc.Subqueryable<OaNoticeRead>().Where(r => r.NoticeId == x.Id && r.UserId == userId).Any(),
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaNoticeDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaNoticeDetailDto?> GetNoticeAsync(Guid id, Guid userId)
    {
        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync();
        var hasDepartment = employee != null;
        var departmentId = employee?.DeptId ?? Guid.Empty;
        var now = DateTime.UtcNow;

        return await db.Queryable<OaNotice>()
            .Where(x => x.Id == id && x.Status == OaNoticeStatuses.Published)
            .Where(x => (x.PublishAt == null || x.PublishAt <= now) && (x.ExpireAt == null || x.ExpireAt > now))
            .Where(x => SqlFunc.Subqueryable<OaNoticeTarget>().Where(t =>
                t.NoticeId == x.Id &&
                (t.TargetType == OaNoticeTargetTypes.All ||
                 (t.TargetType == OaNoticeTargetTypes.User && t.TargetId == userId) ||
                 (t.TargetType == OaNoticeTargetTypes.Department && t.TargetId == departmentId)))
                .Any())
            .Select(x => new OaNoticeDetailDto
            {
                Id = x.Id,
                Title = x.Title,
                Content = x.Content,
                NoticeType = x.NoticeType,
                IsTop = x.IsTop,
                PublishAt = x.PublishAt,
                ExpireAt = x.ExpireAt,
                IsRead = SqlFunc.Subqueryable<OaNoticeRead>().Where(r => r.NoticeId == x.Id && r.UserId == userId).Any(),
                CreatedAt = x.CreatedAt
            })
            .FirstAsync();
    }

    public async Task MarkNoticeReadAsync(Guid id, Guid userId)
    {
        if (await GetNoticeAsync(id, userId) == null) throw new UserFriendlyException("公告不存在或无权查看。");
        if (await db.Queryable<OaNoticeRead>().AnyAsync(x => x.NoticeId == id && x.UserId == userId)) return;

        await db.Insertable(new OaNoticeRead
        {
            Id = IdGenerator.New(),
            NoticeId = id,
            UserId = userId,
            ReadAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
    }

    public Task<List<OaScheduleDto>> GetSchedulesAsync(OaScheduleQuery input, Guid userId)
    {
        var query = db.Queryable<OaSchedule>()
            .Where(x => x.UserId == userId)
            .WhereIF(input.StartAt.HasValue, x => x.EndAt > input.StartAt)
            .WhereIF(input.EndAt.HasValue, x => x.StartAt < input.EndAt)
            .OrderBy(x => x.StartAt)
            .Select(x => new OaScheduleDto
            {
                Id = x.Id,
                Title = x.Title,
                Description = x.Description,
                StartAt = x.StartAt,
                EndAt = x.EndAt,
                IsAllDay = x.IsAllDay,
                ScheduleType = x.ScheduleType,
                RemindAt = x.RemindAt
            });
        return query.ToListAsync();
    }

    public async Task<Guid> SaveScheduleAsync(SaveOaScheduleInput input, Guid userId)
    {
        ValidateTimeRange(input.StartAt, input.EndAt);
        if (input.RemindAt.HasValue && input.RemindAt > input.StartAt)
            throw new UserFriendlyException("提醒时间不能晚于日程开始时间。");

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var affected = await db.Updateable<OaSchedule>()
                .SetColumns(x => new OaSchedule
                {
                    Title = input.Title.Trim(),
                    Description = Normalize(input.Description),
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    IsAllDay = input.IsAllDay,
                    ScheduleType = input.ScheduleType.Trim().ToUpperInvariant(),
                    RemindAt = input.RemindAt,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.UserId == userId)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("日程不存在。");
            return id;
        }

        await db.Insertable(new OaSchedule
        {
            Id = id,
            UserId = userId,
            Title = input.Title.Trim(),
            Description = Normalize(input.Description),
            StartAt = input.StartAt,
            EndAt = input.EndAt,
            IsAllDay = input.IsAllDay,
            ScheduleType = input.ScheduleType.Trim().ToUpperInvariant(),
            RemindAt = input.RemindAt,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public Task DeleteScheduleAsync(Guid id, Guid userId) => db.Deleteable<OaSchedule>()
        .Where(x => x.Id == id && x.UserId == userId)
        .ExecuteCommandAsync();

    public Task<List<OaMeetingRoomDto>> GetMeetingRoomsAsync() => db.Queryable<OaMeetingRoom>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new OaMeetingRoomDto
        {
            Id = x.Id,
            Name = x.Name,
            Location = x.Location,
            Capacity = x.Capacity,
            Equipment = x.Equipment,
            Description = x.Description
        }).ToListAsync();

    public async Task<List<OaMeetingRoomDto>> GetAvailableMeetingRoomsAsync(OaMeetingAvailabilityQuery input)
    {
        ValidateTimeRange(input.StartAt, input.EndAt);
        var minCapacity = Math.Max(0, input.MinCapacity ?? 0);
        return await db.Queryable<OaMeetingRoom>()
            .Where(x => x.Enabled && x.Capacity >= minCapacity)
            .Where(x => !SqlFunc.Subqueryable<OaMeeting>().Where(m =>
                m.RoomId == x.Id &&
                m.Status == OaMeetingStatuses.Scheduled &&
                m.StartAt < input.EndAt && m.EndAt > input.StartAt).Any())
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.Name)
            .Select(x => new OaMeetingRoomDto
            {
                Id = x.Id,
                Name = x.Name,
                Location = x.Location,
                Capacity = x.Capacity,
                Equipment = x.Equipment,
                Description = x.Description
            }).ToListAsync();
    }

    public async Task<PageResult<OaMeetingDto>> GetMeetingsAsync(OaMeetingQuery input, Guid userId)
    {
        var query = db.Queryable<OaMeeting, OaMeetingRoom>((meeting, room) => new object[]
            {
                JoinType.Left, meeting.RoomId == room.Id
            })
            .Where((meeting, room) => meeting.OrganizerUserId == userId ||
                SqlFunc.Subqueryable<OaMeetingMember>().Where(m => m.MeetingId == meeting.Id && m.UserId == userId).Any())
            .WhereIF(input.StartAt.HasValue, (meeting, room) => meeting.EndAt > input.StartAt)
            .WhereIF(input.EndAt.HasValue, (meeting, room) => meeting.StartAt < input.EndAt)
            .WhereIF(input.Status.HasValue, (meeting, room) => meeting.Status == input.Status)
            .OrderBy((meeting, room) => meeting.StartAt, OrderByType.Desc)
            .Select((meeting, room) => new OaMeetingDto
            {
                Id = meeting.Id,
                Title = meeting.Title,
                OrganizerUserId = meeting.OrganizerUserId,
                RoomId = meeting.RoomId,
                RoomName = room.Name,
                RoomLocation = room.Location,
                StartAt = meeting.StartAt,
                EndAt = meeting.EndAt,
                Status = meeting.Status,
                CreatedAt = meeting.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var names = await GetMeetingUserNamesAsync(items.Select(x => x.OrganizerUserId).Distinct().ToArray());
        foreach (var item in items) item.OrganizerName = names.GetValueOrDefault(item.OrganizerUserId);
        return new PageResult<OaMeetingDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaMeetingDetailDto?> GetMeetingAsync(Guid id, Guid userId)
    {
        var dto = await db.Queryable<OaMeeting, OaMeetingRoom>((meeting, room) => new object[]
            {
                JoinType.Left, meeting.RoomId == room.Id
            })
            .Where((meeting, room) => meeting.Id == id &&
                (meeting.OrganizerUserId == userId ||
                 SqlFunc.Subqueryable<OaMeetingMember>().Where(m => m.MeetingId == meeting.Id && m.UserId == userId).Any()))
            .Select((meeting, room) => new OaMeetingDetailDto
            {
                Id = meeting.Id,
                Title = meeting.Title,
                OrganizerUserId = meeting.OrganizerUserId,
                RoomId = meeting.RoomId,
                RoomName = room.Name,
                RoomLocation = room.Location,
                StartAt = meeting.StartAt,
                EndAt = meeting.EndAt,
                Status = meeting.Status,
                Description = meeting.Description,
                Minutes = meeting.Minutes,
                CreatedAt = meeting.CreatedAt
            }).FirstAsync();
        if (dto == null) return null;

        dto.Members = await db.Queryable<OaMeetingMember>()
            .Where(x => x.MeetingId == id)
            .OrderBy(x => x.MemberType)
            .Select(x => new OaMeetingMemberDto
            {
                UserId = x.UserId,
                MemberType = x.MemberType,
                AttendanceStatus = x.AttendanceStatus
            }).ToListAsync();
        var names = await GetMeetingUserNamesAsync(dto.Members.Select(x => x.UserId).Append(dto.OrganizerUserId).Distinct().ToArray());
        dto.OrganizerName = names.GetValueOrDefault(dto.OrganizerUserId);
        foreach (var member in dto.Members) member.UserName = names.GetValueOrDefault(member.UserId);
        return dto;
    }

    private async Task<Dictionary<Guid, string>> GetMeetingUserNamesAsync(Guid[] userIds)
    {
        if (userIds.Length == 0) return [];
        var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, info.Name, info.Nickname, user.LoginName, user.Account }).ToListAsync();
        return users.ToDictionary(x => x.Id, x => UserDisplayNames.ForPublic(x.Nickname, x.Name, x.LoginName, x.Account));
    }

    public async Task<Guid> SaveMeetingAsync(SaveOaMeetingInput input, Guid userId)
    {
        ValidateTimeRange(input.StartAt, input.EndAt);
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var participants = input.MemberIds.Where(x => x != Guid.Empty && x != userId).Distinct().ToList();

        OaMeeting? current = null;
        if (input.Id.HasValue)
        {
            current = await db.Queryable<OaMeeting>().Where(x => x.Id == id).FirstAsync();
            if (current == null) throw new UserFriendlyException("会议不存在。");
            if (current.OrganizerUserId != userId) throw new UserFriendlyException("只有会议发起人可以编辑会议。");
            if (current.Status != OaMeetingStatuses.Scheduled) throw new UserFriendlyException("当前会议状态不能编辑。");
        }

        if (input.RoomId.HasValue)
        {
            var room = await db.Queryable<OaMeetingRoom>().Where(x => x.Id == input.RoomId && x.Enabled).FirstAsync();
            if (room == null) throw new UserFriendlyException("会议室不存在或已停用。");
            if (room.Capacity < participants.Count + 1) throw new UserFriendlyException("会议室容量不足。");

        }

        var members = new List<OaMeetingMember>
        {
            new()
            {
                Id = IdGenerator.New(), MeetingId = id, UserId = userId,
                MemberType = OaMeetingMemberTypes.Organizer, AttendanceStatus = 0
            }
        };
        members.AddRange(participants.Select(memberId => new OaMeetingMember
        {
            Id = IdGenerator.New(), MeetingId = id, UserId = memberId,
            MemberType = OaMeetingMemberTypes.Participant, AttendanceStatus = 0
        }));

        await unitOfWork.BeginAsync();
        try
        {
            if (input.RoomId.HasValue)
            {
                // 在会议室行锁内重新检查占用，两个预约不能仅凭事务外的空闲预览同时通过。
                if (await db.Updateable<OaMeetingRoom>().SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.Id == input.RoomId && x.Enabled).ExecuteCommandAsync() == 0)
                    throw new UserFriendlyException("会议室不存在或已停用。");
                var room = await db.Queryable<OaMeetingRoom>().Where(x => x.Id == input.RoomId).FirstAsync();
                if (room.Capacity < participants.Count + 1) throw new UserFriendlyException("会议室容量不足。");
                if (await db.Queryable<OaMeeting>().AnyAsync(x => x.Id != id && x.RoomId == input.RoomId &&
                    x.Status == OaMeetingStatuses.Scheduled && x.StartAt < input.EndAt && x.EndAt > input.StartAt))
                    throw new UserFriendlyException("当前时间段会议室已被占用。");
            }
            if (current == null)
            {
                await db.Insertable(new OaMeeting
                {
                    Id = id,
                    Title = input.Title.Trim(),
                    OrganizerUserId = userId,
                    RoomId = input.RoomId,
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    Description = Normalize(input.Description),
                    Status = OaMeetingStatuses.Scheduled,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                var changed = await db.Updateable<OaMeeting>()
                    .SetColumns(x => new OaMeeting
                    {
                        Title = input.Title.Trim(),
                        RoomId = input.RoomId,
                        StartAt = input.StartAt,
                        EndAt = input.EndAt,
                        Description = Normalize(input.Description),
                        Revision = x.Revision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrganizerUserId == userId && x.Status == OaMeetingStatuses.Scheduled && x.Revision == current.Revision)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("会议已被编辑或取消，请刷新后重试。");
                await db.Deleteable<OaMeetingMember>().Where(x => x.MeetingId == id).ExecuteCommandAsync();
            }

            await db.Insertable(members).ExecuteCommandAsync();
            await notificationService.CreateManyAsync(participants.Select(memberId => new CreateNotificationInput
            {
                UserId = memberId,
                ActorUserId = userId,
                Type = NotificationTypes.System,
                Title = current == null ? $"会议邀请：{input.Title.Trim()}" : $"会议变更：{input.Title.Trim()}",
                Content = $"会议时间：{input.StartAt:yyyy-MM-dd HH:mm} - {input.EndAt:yyyy-MM-dd HH:mm}",
                BizType = NotificationBizTypes.OaMeeting,
                BizId = id
            }).ToList());
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task CancelMeetingAsync(Guid id, Guid userId)
    {
        var meeting = await db.Queryable<OaMeeting>()
            .Where(x => x.Id == id && x.OrganizerUserId == userId && x.Status == OaMeetingStatuses.Scheduled)
            .FirstAsync();
        if (meeting == null) throw new UserFriendlyException("会议不存在或当前状态不能取消。");
        var memberIds = await db.Queryable<OaMeetingMember>()
            .Where(x => x.MeetingId == id && x.UserId != userId)
            .Select(x => x.UserId)
            .ToListAsync();

        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<OaMeeting>()
                .SetColumns(x => new OaMeeting { Status = OaMeetingStatuses.Canceled, Revision = x.Revision + 1, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == id && x.OrganizerUserId == userId && x.Status == OaMeetingStatuses.Scheduled)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("会议状态已变化，不能重复取消。");
            await notificationService.CreateManyAsync(memberIds.Select(memberId => new CreateNotificationInput
            {
                UserId = memberId,
                ActorUserId = userId,
                Type = NotificationTypes.System,
                Title = $"会议取消：{meeting.Title}",
                Content = $"原定于 {meeting.StartAt:yyyy-MM-dd HH:mm} 开始的会议已取消。",
                BizType = NotificationBizTypes.OaMeeting,
                BizId = id
            }).ToList());
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task CompleteMeetingAsync(Guid id, Guid userId)
    {
        var changed = await db.Updateable<OaMeeting>()
            .SetColumns(x => new OaMeeting { Status = OaMeetingStatuses.Completed, Revision = x.Revision + 1, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == id && x.OrganizerUserId == userId && x.Status == OaMeetingStatuses.Scheduled)
            .ExecuteCommandAsync();
        if (changed == 0) throw new UserFriendlyException("会议不存在或当前状态不能完成。");
    }

    private static void ValidateTimeRange(DateTime startAt, DateTime endAt)
    {
        if (endAt <= startAt) throw new UserFriendlyException("结束时间必须晚于开始时间。");
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

