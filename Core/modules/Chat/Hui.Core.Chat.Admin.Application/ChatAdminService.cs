using Hui.Core.Chat.Entities;
using Hui.Core.Paging;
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
        return new PageResult<ChatAdminMessageDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task DeleteMessageAsync(Guid id) => db.Deleteable<ChatMessage>().Where(x => x.Id == id).ExecuteCommandAsync();

    public async Task DeleteSessionAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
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
