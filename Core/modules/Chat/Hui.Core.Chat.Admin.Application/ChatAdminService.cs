using Hui.Core;
using Hui.Core.Chat.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Chat.Admin;

public sealed class ChatAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<ChatAdminSessionDto>> GetSessionsAsync(ChatAdminSessionQuery input)
    {
        var query = db.Queryable<ChatSession>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Name!.Contains(input.Keyword!))
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var items = rows.Select(row => new ChatAdminSessionDto
            {
                Id = row.Id,
                Type = row.Type,
                Name = row.Name,
                Description = row.Description,
                IsPublic = row.IsPublic,
                BizType = row.BizType,
                BizId = row.BizId,
                OwnerId = row.OwnerId,
                MemberCount = row.MemberCount,
                MessageCount = row.MessageCount,
                LastSequence = row.NextSequence,
                CreatedAt = row.CreatedAt,
                UpdatedAt = row.UpdatedAt
            }).ToList();
        await FillOwnerNamesAsync(items);
        return new PageResult<ChatAdminSessionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ChatAdminMessageDto>> GetMessagesAsync(ChatAdminMessageQuery input)
    {
        var query = db.Queryable<ChatMessage>()
            .WhereIF(input.SessionId.HasValue, x => x.SessionId == input.SessionId)
            .WhereIF(input.SenderId.HasValue, x => x.SenderId == input.SenderId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ChatAdminMessageDto
            {
                Id = x.Id,
                SessionId = x.SessionId,
                SenderId = x.SenderId,
                Sequence = x.Sequence,
                MessageType = x.MessageType,
                Content = x.Content,
                FileUrl = x.FileUrl,
                CreatedAt = x.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillSenderNamesAsync(items);
        return new PageResult<ChatAdminMessageDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task FillSenderNamesAsync(IReadOnlyList<ChatAdminMessageDto> messages)
    {
        if (messages.Count == 0) return;
        var userIds = messages.Select(x => x.SenderId).Distinct().ToArray();
        var names = await GetUserNamesAsync(userIds);
        foreach (var message in messages)
        {
            message.SenderName = names.GetValueOrDefault(message.SenderId);
        }
    }

    private async Task FillOwnerNamesAsync(IReadOnlyList<ChatAdminSessionDto> sessions)
    {
        if (sessions.Count == 0) return;
        var userIds = sessions.Where(x => x.OwnerId.HasValue).Select(x => x.OwnerId!.Value).Distinct().ToArray();
        var names = await GetUserNamesAsync(userIds);
        foreach (var session in sessions)
        {
            session.OwnerName = session.OwnerId.HasValue ? names.GetValueOrDefault(session.OwnerId.Value) : null;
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

    public Task DeleteMessageAsync(Guid id) => db.Deleteable<ChatMessage>().Where(x => x.Id == id).ExecuteCommandAsync();

    public async Task DeleteSessionAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<ChatAiReplyJob>().Where(x => x.SessionId == id).ExecuteCommandAsync();
            await db.Deleteable<ChatAiSessionSetting>().Where(x => x.SessionId == id).ExecuteCommandAsync();
            await db.Deleteable<ChatMessage>().Where(x => x.SessionId == id).ExecuteCommandAsync();
            await db.Deleteable<ChatMember>().Where(x => x.SessionId == id).ExecuteCommandAsync();
            await db.Deleteable<ChatSession>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
