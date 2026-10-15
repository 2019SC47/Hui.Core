using Hui.Core;
using Hui.Core.Forum.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Forum.Admin;

public sealed class ForumAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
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
            .Where(x => x.Code == code)
            .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
            .AnyAsync();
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

    public Task<List<ForumBoardManagerDto>> GetBoardManagersAsync(Guid? boardId) => db.Queryable<ForumBoardManager>()
        .InnerJoin<SUser>((manager, user) => manager.UserId == user.Id)
        .LeftJoin<SUserInfo>((manager, user, info) => user.Id == info.UserId)
        .WhereIF(boardId.HasValue, (manager, user, info) => manager.BoardId == boardId)
        .OrderBy((manager, user, info) => manager.CreatedAt, OrderByType.Desc)
        .Select((manager, user, info) => new ForumBoardManagerDto
        {
            BoardId = manager.BoardId,
            UserId = manager.UserId,
            Account = user.Account,
            Nickname = info.Nickname,
            CreatedAt = manager.CreatedAt
        }).ToListAsync();

    public async Task SaveBoardManagerAsync(SaveForumBoardManagerInput input)
    {
        if (!await db.Queryable<ForumBoard>().AnyAsync(x => x.Id == input.BoardId))
        {
            throw new UserFriendlyException("版块不存在。");
        }
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == input.UserId && x.State == 1))
        {
            throw new UserFriendlyException("用户不存在或已禁用。");
        }
        if (await db.Queryable<ForumBoardManager>().AnyAsync(x => x.BoardId == input.BoardId && x.UserId == input.UserId))
        {
            return;
        }

        await db.Insertable(new ForumBoardManager
        {
            BoardId = input.BoardId,
            UserId = input.UserId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
    }

    public Task DeleteBoardManagerAsync(Guid boardId, Guid userId) => db.Deleteable<ForumBoardManager>()
        .Where(x => x.BoardId == boardId && x.UserId == userId)
        .ExecuteCommandAsync();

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

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<ForumBoardManager>().Where(x => x.BoardId == id).ExecuteCommandAsync();
            await db.Deleteable<ForumBoard>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<ForumAdminTopicDto>> GetTopicsAsync(ForumAdminTopicQuery input)
    {
        var query = db.Queryable<ForumTopic, SUser, SUserInfo>((topic, user, info) => new object[]
            {
                JoinType.Inner, topic.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.BoardId.HasValue, (topic, user, info) => topic.BoardId == input.BoardId)
            .WhereIF(input.AuthorId.HasValue, (topic, user, info) => topic.AuthorId == input.AuthorId)
            .WhereIF(input.Status.HasValue, (topic, user, info) => topic.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (topic, user, info) => topic.Title.Contains(input.Keyword!))
            .OrderBy((topic, user, info) => topic.CreatedAt, OrderByType.Desc)
            .Select((topic, user, info) => new ForumAdminTopicDto
            {
                Id = topic.Id,
                BoardId = topic.BoardId,
                AuthorId = topic.AuthorId,
                AuthorName = info.Nickname ?? info.Name ?? user.Account,
                Title = topic.Title,
                Status = topic.Status,
                IsTop = topic.IsTop,
                IsEssence = topic.IsEssence,
                ViewCount = topic.ViewCount,
                ReplyCount = topic.ReplyCount,
                LikeCount = topic.LikeCount,
                FavoriteCount = topic.FavoriteCount,
                LastReplyAt = topic.LastReplyAt,
                CreatedAt = topic.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminAuthorNamesAsync(items);
        return new PageResult<ForumAdminTopicDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ApplyAdminAuthorNamesAsync(List<ForumAdminTopicDto> items)
    {
        var authorIds = items.Select(x => x.AuthorId).Distinct().ToList();
        if (authorIds.Count == 0)
            return;

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => authorIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, user.LoginName, user.Account, info.Name, info.Nickname })
            .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
        {
            if (names.TryGetValue(item.AuthorId, out var name))
                item.AuthorName = name;
        }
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
                IsEssence = input.IsEssence,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        await db.Updateable<RecommendItem>()
            .SetColumns(x => new RecommendItem
            {
                Enabled = input.Status != ForumTopicStatus.Hidden,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.ContentType == RecommendContentTypes.Forum && x.ContentId == id)
            .ExecuteCommandAsync();

        if (input.Status == ForumTopicStatus.Hidden)
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Forum, id);
        }
        else
        {
            var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == id).FirstAsync();
            if (topic != null)
            {
                var summary = topic.Content.Length <= 300 ? topic.Content : topic.Content[..300];
                await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
                {
                    ContentType = SearchContentTypes.Forum,
                    ContentId = topic.Id,
                    Title = topic.Title,
                    Summary = summary,
                    AuthorId = topic.AuthorId,
                    PublishedAt = topic.CreatedAt
                });
            }
        }
    }

    public async Task DeleteTopicAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Forum && x.ContentId == id)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Forum, id);
            await db.Deleteable<ForumReply>().Where(x => x.TopicId == id).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicLike>().Where(x => x.TopicId == id).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicFavorite>().Where(x => x.TopicId == id).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.ForumTopic, id, Array.Empty<Guid>(), Guid.Empty);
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

    public async Task<PageResult<ForumAdminReplyDto>> GetRepliesPageAsync(ForumAdminReplyQuery input)
    {
        var query = db.Queryable<ForumReply>()
            .WhereIF(input.TopicId.HasValue, x => x.TopicId == input.TopicId)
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
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ForumAdminReplyDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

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
