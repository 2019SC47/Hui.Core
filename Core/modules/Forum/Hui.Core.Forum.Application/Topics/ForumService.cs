using Hui.Core.Forum.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Forum.Topics;

public sealed class ForumService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<ForumFavoriteDto>> GetFavoritesAsync(PageRequest input, Guid userId)
    {
        var query = db.Queryable<ForumTopicFavorite>()
            .InnerJoin<ForumTopic>((favorite, topic) => favorite.TopicId == topic.Id)
            .Where((favorite, topic) => favorite.UserId == userId && topic.Status != ForumTopicStatus.Hidden)
            .OrderBy((favorite, topic) => favorite.CreatedAt, OrderByType.Desc)
            .Select((favorite, topic) => new ForumFavoriteDto
            {
                Id = topic.Id,
                BoardId = topic.BoardId,
                AuthorId = topic.AuthorId,
                Title = topic.Title,
                Status = topic.Status,
                IsTop = topic.IsTop,
                ViewCount = topic.ViewCount,
                ReplyCount = topic.ReplyCount,
                LikeCount = topic.LikeCount,
                FavoriteCount = topic.FavoriteCount,
                LastReplyAt = topic.LastReplyAt,
                CreatedAt = topic.CreatedAt,
                UpdatedAt = topic.UpdatedAt,
                FavoriteAt = favorite.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ForumFavoriteDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<List<ForumBoardDto>> GetBoardsAsync() => db.Queryable<ForumBoard>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .Select(x => new ForumBoardDto
        {
            Id = x.Id,
            ParentId = x.ParentId,
            Code = x.Code,
            Name = x.Name,
            Description = x.Description,
            Icon = x.Icon,
            Sort = x.Sort
        }).ToListAsync();

    public async Task<List<ForumBoardTreeDto>> GetBoardTreeAsync()
    {
        var boards = await GetBoardsAsync();
        var nodes = boards.ToDictionary(x => x.Id, x => new ForumBoardTreeDto
        {
            Id = x.Id,
            ParentId = x.ParentId,
            Code = x.Code,
            Name = x.Name,
            Description = x.Description,
            Icon = x.Icon,
            Sort = x.Sort
        });

        var roots = new List<ForumBoardTreeDto>();
        foreach (var node in nodes.Values.OrderBy(x => x.Sort))
        {
            if (node.ParentId.HasValue && nodes.TryGetValue(node.ParentId.Value, out var parent))
            {
                parent.Children.Add(node);
            }
            else
            {
                roots.Add(node);
            }
        }
        return roots;
    }

    public async Task<PageResult<ForumTopicDto>> GetTopicsAsync(ForumTopicQuery input)
    {
        var query = db.Queryable<ForumTopic>()
            .Where(x => x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed)
            .WhereIF(input.BoardId.HasValue, x => x.BoardId == input.BoardId)
            .WhereIF(input.AuthorId.HasValue, x => x.AuthorId == input.AuthorId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!))
            .OrderBy(x => x.IsTop, OrderByType.Desc)
            .OrderBy(x => x.LastReplyAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ForumTopicDto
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
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ForumTopicDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ForumTopicDetailDto?> GetTopicAsync(Guid id, Guid? userId)
    {
        var topic = await db.Queryable<ForumTopic>()
            .Where(x => x.Id == id &&
                (x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed ||
                 (userId.HasValue && x.AuthorId == userId.Value)))
            .Select(x => new ForumTopicDetailDto
            {
                Id = x.Id,
                BoardId = x.BoardId,
                AuthorId = x.AuthorId,
                Title = x.Title,
                Content = x.Content,
                Status = x.Status,
                IsTop = x.IsTop,
                ViewCount = x.ViewCount,
                ReplyCount = x.ReplyCount,
                LikeCount = x.LikeCount,
                FavoriteCount = x.FavoriteCount,
                LastReplyAt = x.LastReplyAt,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            }).FirstAsync();

        if (topic == null)
        {
            return null;
        }

        if (userId.HasValue)
        {
            topic.Liked = await db.Queryable<ForumTopicLike>()
                .AnyAsync(x => x.TopicId == id && x.UserId == userId.Value);
            topic.Favorited = await db.Queryable<ForumTopicFavorite>()
                .AnyAsync(x => x.TopicId == id && x.UserId == userId.Value);
        }

        await db.Updateable<ForumTopic>()
            .SetColumns(x => x.ViewCount == x.ViewCount + 1)
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        topic.ViewCount++;
        return topic;
    }

    public async Task<Guid> SaveTopicAsync(SaveForumTopicInput input, Guid userId)
    {
        var title = input.Title.Trim();
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(content))
        {
            throw new UserFriendlyException("标题和正文不能为空。");
        }
        if (!await db.Queryable<ForumBoard>().AnyAsync(x => x.Id == input.BoardId && x.Enabled))
        {
            throw new UserFriendlyException("论坛版块不存在或已停用。");
        }

        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            var id = IdGenerator.New();
            await db.Insertable(new ForumTopic
            {
                Id = id,
                BoardId = input.BoardId,
                AuthorId = userId,
                Title = title,
                Content = content,
                Status = ForumTopicStatus.Published,
                CreatedAt = now
            }).ExecuteCommandAsync();
            await SyncRecommendItemAsync(id, true);
            return id;
        }

        var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == input.Id.Value).FirstAsync();
        if (topic == null)
        {
            throw new UserFriendlyException("主题不存在。");
        }
        if (topic.AuthorId != userId)
        {
            throw new UserFriendlyException("只能修改自己的主题。");
        }
        if (topic.Status == ForumTopicStatus.Hidden)
        {
            throw new UserFriendlyException("主题已被管理端隐藏。");
        }

        await db.Updateable<ForumTopic>()
            .SetColumns(x => new ForumTopic
            {
                BoardId = input.BoardId,
                Title = title,
                Content = content,
                UpdatedAt = now
            })
            .Where(x => x.Id == input.Id.Value)
            .ExecuteCommandAsync();
        await SyncRecommendItemAsync(input.Id.Value, true);
        return input.Id.Value;
    }

    public async Task DeleteTopicAsync(Guid id, Guid userId)
    {
        var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == id).FirstAsync();
        if (topic == null)
        {
            return;
        }
        if (topic.AuthorId != userId && !await CanManageBoardAsync(topic.BoardId, userId))
        {
            throw new UserFriendlyException("无权删除该主题。");
        }
        await DeleteTopicDataAsync(id);
    }

    public async Task ModerateTopicAsync(Guid id, ModerateForumTopicInput input, Guid userId)
    {
        if (input.Status is not (ForumTopicStatus.Published or ForumTopicStatus.Hidden or ForumTopicStatus.Closed))
        {
            throw new UserFriendlyException("主题状态无效。");
        }

        var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == id).FirstAsync();
        if (topic == null)
        {
            throw new UserFriendlyException("主题不存在。");
        }
        if (!await CanManageBoardAsync(topic.BoardId, userId))
        {
            throw new UserFriendlyException("你不是该版块管理员。");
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
        await SyncRecommendItemAsync(id, input.Status != ForumTopicStatus.Hidden);
    }

    public async Task<PageResult<ForumReplyDto>> GetRepliesAsync(Guid topicId, ForumReplyQuery input)
    {
        var query = db.Queryable<ForumReply>()
        .Where(x => x.TopicId == topicId)
        .OrderBy(x => x.CreatedAt)
        .OrderBy(x => x.Id)
        .Select(x => new ForumReplyDto
        {
            Id = x.Id,
            TopicId = x.TopicId,
            UserId = x.UserId,
            ParentId = x.ParentId,
            ReplyUserId = x.ReplyUserId,
            Content = x.Content,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt
        });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ForumReplyDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> AddReplyAsync(Guid topicId, AddForumReplyInput input, Guid userId)
    {
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(content))
        {
            throw new UserFriendlyException("回复内容不能为空。");
        }

        var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == topicId).FirstAsync();
        if (topic == null || topic.Status == ForumTopicStatus.Hidden)
        {
            throw new UserFriendlyException("主题不存在或不可回复。");
        }
        if (topic.Status == ForumTopicStatus.Closed)
        {
            throw new UserFriendlyException("主题已关闭回复。");
        }
        if (input.ParentId.HasValue &&
            !await db.Queryable<ForumReply>().AnyAsync(x => x.Id == input.ParentId.Value && x.TopicId == topicId))
        {
            throw new UserFriendlyException("回复的内容不存在。");
        }

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ForumReply
            {
                Id = id,
                TopicId = topicId,
                UserId = userId,
                ParentId = input.ParentId,
                ReplyUserId = input.ReplyUserId,
                Content = content,
                CreatedAt = now
            }).ExecuteCommandAsync();

            await db.Updateable<ForumTopic>()
                .SetColumns(x => new ForumTopic
                {
                    ReplyCount = x.ReplyCount + 1,
                    LastReplyAt = now
                })
                .Where(x => x.Id == topicId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteReplyAsync(Guid id, Guid userId)
    {
        var reply = await db.Queryable<ForumReply>().Where(x => x.Id == id).FirstAsync();
        if (reply == null)
        {
            return;
        }
        var boardId = await db.Queryable<ForumTopic>()
            .Where(x => x.Id == reply.TopicId)
            .Select(x => x.BoardId)
            .FirstAsync();
        if (reply.UserId != userId && !await CanManageBoardAsync(boardId, userId))
        {
            throw new UserFriendlyException("无权删除该回复。");
        }

        var allReplies = await db.Queryable<ForumReply>().Where(x => x.TopicId == reply.TopicId).ToListAsync();
        var deleteIds = GetReplyTreeIds(allReplies, id);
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

    public Task<ToggleForumResultDto> ToggleLikeAsync(Guid topicId, Guid userId) =>
        ToggleRelationAsync(topicId, userId, true);

    public Task<ToggleForumResultDto> ToggleFavoriteAsync(Guid topicId, Guid userId) =>
        ToggleRelationAsync(topicId, userId, false);

    private async Task<ToggleForumResultDto> ToggleRelationAsync(Guid topicId, Guid userId, bool like)
    {
        if (!await db.Queryable<ForumTopic>().AnyAsync(x => x.Id == topicId && x.Status != ForumTopicStatus.Hidden))
        {
            throw new UserFriendlyException("主题不存在。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            bool active;
            if (like)
            {
                var exists = await db.Queryable<ForumTopicLike>().AnyAsync(x => x.TopicId == topicId && x.UserId == userId);
                if (exists)
                {
                    await db.Deleteable<ForumTopicLike>().Where(x => x.TopicId == topicId && x.UserId == userId).ExecuteCommandAsync();
                    await db.Updateable<ForumTopic>().SetColumns(x => x.LikeCount == x.LikeCount - 1).Where(x => x.Id == topicId).ExecuteCommandAsync();
                    active = false;
                }
                else
                {
                    await db.Insertable(new ForumTopicLike { TopicId = topicId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                    await db.Updateable<ForumTopic>().SetColumns(x => x.LikeCount == x.LikeCount + 1).Where(x => x.Id == topicId).ExecuteCommandAsync();
                    active = true;
                }
            }
            else
            {
                var exists = await db.Queryable<ForumTopicFavorite>().AnyAsync(x => x.TopicId == topicId && x.UserId == userId);
                if (exists)
                {
                    await db.Deleteable<ForumTopicFavorite>().Where(x => x.TopicId == topicId && x.UserId == userId).ExecuteCommandAsync();
                    await db.Updateable<ForumTopic>().SetColumns(x => x.FavoriteCount == x.FavoriteCount - 1).Where(x => x.Id == topicId).ExecuteCommandAsync();
                    active = false;
                }
                else
                {
                    await db.Insertable(new ForumTopicFavorite { TopicId = topicId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                    await db.Updateable<ForumTopic>().SetColumns(x => x.FavoriteCount == x.FavoriteCount + 1).Where(x => x.Id == topicId).ExecuteCommandAsync();
                    active = true;
                }
            }

            var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == topicId)
                .Select(x => new { x.LikeCount, x.FavoriteCount }).FirstAsync();
            await unitOfWork.CommitAsync();
            return new ToggleForumResultDto { Active = active, Count = like ? topic.LikeCount : topic.FavoriteCount };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task DeleteTopicDataAsync(Guid topicId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Forum && x.ContentId == topicId)
                .ExecuteCommandAsync();
            await db.Deleteable<ForumReply>().Where(x => x.TopicId == topicId).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicLike>().Where(x => x.TopicId == topicId).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicFavorite>().Where(x => x.TopicId == topicId).ExecuteCommandAsync();
            await db.Deleteable<ForumTopic>().Where(x => x.Id == topicId).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task SyncRecommendItemAsync(Guid topicId, bool enabled)
    {
        var topic = await db.Queryable<ForumTopic>()
            .Where(x => x.Id == topicId)
            .FirstAsync();
        if (topic == null) return;

        var item = await db.Queryable<RecommendItem>()
            .Where(x => x.ContentType == RecommendContentTypes.Forum && x.ContentId == topicId)
            .FirstAsync();
        if (item == null)
        {
            await db.Insertable(new RecommendItem
            {
                Id = IdGenerator.New(),
                ContentType = RecommendContentTypes.Forum,
                ContentId = topic.Id,
                AuthorId = topic.AuthorId,
                BoardId = topic.BoardId,
                PublishedAt = topic.CreatedAt,
                Enabled = enabled
            }).ExecuteCommandAsync();
            return;
        }

        await db.Updateable<RecommendItem>()
            .SetColumns(x => new RecommendItem
            {
                AuthorId = topic.AuthorId,
                BoardId = topic.BoardId,
                Enabled = enabled,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == item.Id)
            .ExecuteCommandAsync();
    }

    private Task<bool> CanManageBoardAsync(Guid boardId, Guid userId) => db.Queryable<ForumBoardManager>()
        .AnyAsync(x => x.BoardId == boardId && x.UserId == userId);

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
