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

public sealed class OaMeetingAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork, NotificationService notifications) : ITransientDependency
{
    public async Task<PageResult<OaMeetingAdminDto>> GetListAsync(OaMeetingAdminQuery input)
    {
        if (input.From.HasValue && input.To.HasValue && input.To <= input.From) throw new UserFriendlyException("查询结束时间必须晚于开始时间。");
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaMeeting>()
            .WhereIF(input.RoomId.HasValue, x => x.RoomId == input.RoomId)
            .WhereIF(input.OrganizerUserId.HasValue, x => x.OrganizerUserId == input.OrganizerUserId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(input.From.HasValue, x => x.EndAt > input.From)
            .WhereIF(input.To.HasValue, x => x.StartAt < input.To)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Title.Contains(keyword!))
            .OrderBy(x => x.StartAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new OaMeetingAdminDto { Id = x.Id, Title = x.Title, OrganizerUserId = x.OrganizerUserId,
                RoomId = x.RoomId, StartAt = x.StartAt, EndAt = x.EndAt, Status = x.Status, Revision = x.Revision })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillNamesAsync(items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaMeetingAdminDto?> GetAsync(Guid id)
    {
        var item = await db.Queryable<OaMeeting>().Where(x => x.Id == id)
            .Select(x => new OaMeetingAdminDto { Id = x.Id, Title = x.Title, OrganizerUserId = x.OrganizerUserId,
                RoomId = x.RoomId, StartAt = x.StartAt, EndAt = x.EndAt, Status = x.Status, Revision = x.Revision,
                Description = x.Description, Minutes = x.Minutes }).FirstAsync();
        if (item == null) return null;
        item.MemberIds = await db.Queryable<OaMeetingMember>().Where(x => x.MeetingId == id).OrderBy(x => x.Id).Select(x => x.UserId).ToListAsync();
        await FillNamesAsync([item]);
        return item;
    }

    public async Task CancelAsync(Guid id, Guid userId, CancelOaMeetingAdminInput input)
    {
        var reason = input.Reason.Trim();
        if (input.CommandId == Guid.Empty || string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("处置命令ID与原因不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaMeeting>()
                .SetColumns(x => new OaMeeting { Status = OaMeetingStatuses.Canceled, Revision = x.Revision + 1, UpdatedAt = now })
                .Where(x => x.Id == id && x.Status == OaMeetingStatuses.Scheduled && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
            var previous = await db.Queryable<OaMeetingAction>().Where(x => x.CommandId == input.CommandId).FirstAsync();
            if (changed == 0)
            {
                if (previous?.MeetingId == id && previous.OperatorUserId == userId && previous.Reason == reason)
                { await unitOfWork.CommitAsync(); return; }
                throw new UserFriendlyException("会议不存在、版本冲突或当前状态不能取消。");
            }
            if (previous != null) throw new UserFriendlyException("命令ID已用于其他处置。");
            var meeting = await db.Queryable<OaMeeting>().Where(x => x.Id == id).FirstAsync();
            var members = await db.Queryable<OaMeetingMember>().Where(x => x.MeetingId == id).Select(x => x.UserId).ToListAsync();
            await db.Insertable(new OaMeetingAction { Id = IdGenerator.New(), MeetingId = id, CommandId = input.CommandId,
                OperatorUserId = userId, Reason = reason, OccurredAt = now }).ExecuteCommandAsync();
            await notifications.CreateManyAsync(members.Distinct().Select(memberId => new CreateNotificationInput
            {
                UserId = memberId, ActorUserId = userId, Type = NotificationTypes.System, Title = $"会议已取消：{meeting.Title}",
                Content = reason, BizType = NotificationBizTypes.OaMeeting, BizId = id
            }).ToList());
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<List<OaMeetingActionDto>> GetActionsAsync(Guid id)
    {
        if (!await db.Queryable<OaMeeting>().AnyAsync(x => x.Id == id)) throw new UserFriendlyException("会议不存在。");
        var actions = await db.Queryable<OaMeetingAction>().Where(x => x.MeetingId == id).OrderBy(x => x.OccurredAt).OrderBy(x => x.Id)
            .Select(x => new OaMeetingActionDto { OperatorUserId = x.OperatorUserId, Reason = x.Reason, OccurredAt = x.OccurredAt }).ToListAsync();
        var names = await GetUserNamesAsync(actions.Select(x => x.OperatorUserId).Distinct().ToArray());
        foreach (var action in actions) action.OperatorName = names.GetValueOrDefault(action.OperatorUserId);
        return actions;
    }

    private async Task FillNamesAsync(IReadOnlyList<OaMeetingAdminDto> meetings)
    {
        if (meetings.Count == 0) return;
        var userIds = meetings.Select(x => x.OrganizerUserId).Concat(meetings.SelectMany(x => x.MemberIds)).Distinct().ToArray();
        var names = await GetUserNamesAsync(userIds);
        var roomIds = meetings.Where(x => x.RoomId.HasValue).Select(x => x.RoomId.GetValueOrDefault()).Distinct().ToArray();
        var rooms = roomIds.Length == 0 ? new Dictionary<Guid, string>() :
            (await db.Queryable<OaMeetingRoom>().Where(x => roomIds.Contains(x.Id))
                .Select(x => new { x.Id, x.Name }).ToListAsync()).ToDictionary(x => x.Id, x => x.Name);
        foreach (var meeting in meetings)
        {
            meeting.OrganizerName = names.GetValueOrDefault(meeting.OrganizerUserId);
            meeting.RoomName = meeting.RoomId.HasValue ? rooms.GetValueOrDefault(meeting.RoomId.Value) : null;
            meeting.MemberNames = meeting.MemberIds.Select(id => names.GetValueOrDefault(id)).ToList();
        }
    }

    private async Task<Dictionary<Guid, string>> GetUserNamesAsync(Guid[] userIds)
    {
        if (userIds.Length == 0) return [];
        var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, info.Name, info.Nickname, user.LoginName, user.Account }).ToListAsync();
        return users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
    }
}
