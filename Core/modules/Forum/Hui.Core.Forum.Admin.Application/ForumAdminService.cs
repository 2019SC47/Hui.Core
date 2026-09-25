using Hui.Core.Forum.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Forum.Admin;

public sealed class ForumAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public Task<List<ForumAdminBoardDto>> GetBoardsAsync() => db.Queryable<ForumBoard>()
        .OrderBy(x => x.Sort)
        .Select(x => new ForumAdminBoardDto
        {
            Id = x.Id,
            ParentId = x.ParentId,
            Code = x.Code,
            Name = x.Name,
            Description = x.Description,
            Icon = x.Icon,
            Sort = x.Sort,
            Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveBoardAsync(SaveForumBoardInput input)
    {
        var code = input.Code.Trim();
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name))
        {
            throw new UserFriendlyException("版块编码和名称不能为空。");
        }

        if (input.ParentId.HasValue && input.Id == input.ParentId)
        {
            throw new UserFriendlyException("不能选择自己作为父版块。");
        }

        var duplicate = await db.Queryable<ForumBoard>()
            .AnyAsync(x => x.Code == code && (!input.Id.HasValue || x.Id != input.Id.Value));
        if (duplicate)
        {
            throw new UserFriendlyException("版块编码已存在。");
        }

        if (input.ParentId.HasValue && !await db.Queryable<ForumBoard>().AnyAsync(x => x.Id == input.ParentId.Value))
        {
            throw new UserFriendlyException("父版块不存在。");
        }

        if (input.Id.HasValue && input.ParentId.HasValue)
        {
            var boards = await db.Queryable<ForumBoard>().Select(x => new { x.Id, x.ParentId }).ToListAsync();
            var current = input.ParentId.Value;
            while (true)
            {
                if (current == input.Id.Value)
                {
                    throw new UserFriendlyException("不能把版块移动到自己的子级下面。");
                }

                var parentId = boards.FirstOrDefault(x => x.Id == current)?.ParentId;
                if (!parentId.HasValue)
                {
                    break;
                }
                current = parentId.Value;
            }
        }

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            await db.Updateable<ForumBoard>()
                .SetColumns(x => new ForumBoard
                {
                    ParentId = input.ParentId,
                    Code = code,
                    Name = name,
                    Description = input.Description,
                    Icon = input.Icon,
                    Sort = input.Sort,
                    Enabled = input.Enabled,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value)
                .ExecuteCommandAsync();
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new ForumBoard
        {
            Id = id,
            ParentId = input.ParentId,
            Code = code,
            Name = name,
            Description = input.Description,
            Icon = input.Icon,
            Sort = input.Sort,
            Enabled = input.Enabled,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteBoardAsync(Guid id)
    {
        if (await db.Queryable<ForumBoard>().AnyAsync(x => x.ParentId == id))
        {
            throw new UserFriendlyException("请先删除子版块。");
        }
        if (await db.Queryable<ForumTopic>().AnyAsync(x => x.BoardId == id))
        {
            throw new UserFriendlyException("版块下已有主题，不能删除。");
        }
        await db.Deleteable<ForumBoard>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<ForumAdminTopicDto>> GetTopicsAsync(ForumAdminTopicQuery input)
    {
        var query = db.Queryable<ForumTopic>()
            .WhereIF(input.BoardId.HasValue, x => x.BoardId == input.BoardId)
            .WhereIF(input.AuthorId.HasValue, x => x.AuthorId == input.AuthorId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ForumAdminTopicDto
            {
                Id = x.Id,
                BoardId = x.BoardId,
                AuthorId = x.AuthorId,
                Title = x.Title,
                Status = x.Status,
                IsTop = x.IsTop,
                ViewCount = x.ViewCount,
                ReplyCount = x.ReplyCount,
                LikeCount = x.LikeCount,
                FavoriteCount = x.FavoriteCount,
                LastReplyAt = x.LastReplyAt,
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ForumAdminTopicDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task ChangeTopicAsync(Guid id, ChangeForumTopicInput input)
    {
        if (input.Status != ForumTopicStatus.Published &&
            input.Status != ForumTopicStatus.Hidden &&
            input.Status != ForumTopicStatus.Closed)
        {
            throw new UserFriendlyException("主题状态无效。");
        }

        await db.Updateable<ForumTopic>()
            .SetColumns(x => new ForumTopic
            {
                Status = input.Status,
                IsTop = input.IsTop,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
    }

    public async Task DeleteTopicAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<ForumReply>().Where(x => x.TopicId == id).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicLike>().Where(x => x.TopicId == id).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicFavorite>().Where(x => x.TopicId == id).ExecuteCommandAsync();
            await db.Deleteable<ForumTopic>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<List<ForumAdminReplyDto>> GetRepliesAsync(Guid? topicId) => db.Queryable<ForumReply>()
        .WhereIF(topicId.HasValue, x => x.TopicId == topicId)
        .OrderBy(x => x.CreatedAt, OrderByType.Desc)
        .Select(x => new ForumAdminReplyDto
        {
            Id = x.Id,
            TopicId = x.TopicId,
            UserId = x.UserId,
            ParentId = x.ParentId,
            ReplyUserId = x.ReplyUserId,
            Content = x.Content,
            CreatedAt = x.CreatedAt
        }).ToListAsync();

    public async Task DeleteReplyAsync(Guid id)
    {
        var reply = await db.Queryable<ForumReply>().Where(x => x.Id == id).FirstAsync();
        if (reply == null)
        {
            return;
        }

        var replies = await db.Queryable<ForumReply>().Where(x => x.TopicId == reply.TopicId).ToListAsync();
        var deleteIds = GetReplyTreeIds(replies, id);
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<ForumReply>().Where(x => deleteIds.Contains(x.Id)).ExecuteCommandAsync();
            var lastReplyAt = await db.Queryable<ForumReply>()
                .Where(x => x.TopicId == reply.TopicId)
                .MaxAsync(x => (DateTime?)x.CreatedAt);
            await db.Updateable<ForumTopic>()
                .SetColumns(x => new ForumTopic
                {
                    ReplyCount = x.ReplyCount - deleteIds.Count,
                    LastReplyAt = lastReplyAt
                })
                .Where(x => x.Id == reply.TopicId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static List<Guid> GetReplyTreeIds(List<ForumReply> replies, Guid rootId)
    {
        var ids = new List<Guid> { rootId };
        for (var i = 0; i < ids.Count; i++)
        {
            var parentId = ids[i];
            ids.AddRange(replies.Where(x => x.ParentId == parentId).Select(x => x.Id));
        }
        return ids.Distinct().ToList();
    }
}
