using Hui.Core.Content;
using Hui.Core.Forum.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.System.Mentions;
using Hui.Core.System.Notifications;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Forum.Topics;

public sealed class ForumService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    NotificationService notificationService,
    MentionService mentionService,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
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
        await FillBoardNamesAsync(items);
        await FillAuthorsAsync(items);
        return new PageResult<ForumFavoriteDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<List<ForumBoardDto>> GetBoardsAsync(Guid? viewerId = null)
    {
        var boards = await db.Queryable<ForumBoard>()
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
        if (boards.Count == 0) return boards;

        var boardIds = boards.Select(x => x.Id).ToList();
        var stats = await db.Queryable<ForumTopic>()
            .Where(x => boardIds.Contains(x.BoardId) &&
                (x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed))
            .GroupBy(x => x.BoardId)
            .Select(x => new
            {
                BoardId = x.BoardId,
                TopicCount = SqlFunc.AggregateCount(x.Id),
                ReplyCount = SqlFunc.AggregateSum(x.ReplyCount),
                LastReplyAt = SqlFunc.AggregateMax(x.LastReplyAt)
            }).ToListAsync();
        var today = DateTime.UtcNow.Date;
        var todayStats = await db.Queryable<ForumTopic>()
            .Where(x => boardIds.Contains(x.BoardId) && x.CreatedAt >= today &&
                (x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed))
            .GroupBy(x => x.BoardId)
            .Select(x => new { BoardId = x.BoardId, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var subscribedIds = viewerId.HasValue
            ? (await db.Queryable<ForumBoardSubscribe>()
                .Where(x => x.UserId == viewerId.Value && boardIds.Contains(x.BoardId))
                .Select(x => x.BoardId)
                .ToListAsync()).ToHashSet()
            : null;
        var statsMap = stats.ToDictionary(x => x.BoardId);
        var todayMap = todayStats.ToDictionary(x => x.BoardId, x => x.Count);
        foreach (var board in boards)
        {
            if (statsMap.TryGetValue(board.Id, out var stat))
            {
                board.TopicCount = stat.TopicCount;
                board.ReplyCount = stat.ReplyCount;
                board.LastReplyAt = stat.LastReplyAt;
            }
            board.TodayPostCount = todayMap.GetValueOrDefault(board.Id);
            board.Subscribed = subscribedIds == null ? null : subscribedIds.Contains(board.Id);
        }
        return boards;
    }

    public async Task<List<ForumBoardTreeDto>> GetBoardTreeAsync(Guid? viewerId = null)
    {
        var boards = await GetBoardsAsync(viewerId);
        var nodes = boards.ToDictionary(x => x.Id, x => new ForumBoardTreeDto
        {
            Id = x.Id,
            ParentId = x.ParentId,
            Code = x.Code,
            Name = x.Name,
            Description = x.Description,
            Icon = x.Icon,
            Sort = x.Sort,
            TopicCount = x.TopicCount,
            ReplyCount = x.ReplyCount,
            TodayPostCount = x.TodayPostCount,
            LastReplyAt = x.LastReplyAt,
            Subscribed = x.Subscribed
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

    public async Task SubscribeBoardAsync(Guid boardId, Guid userId)
    {
        if (!await db.Queryable<ForumBoard>().AnyAsync(x => x.Id == boardId && x.Enabled))
        {
            throw new UserFriendlyException("版块不存在或已停用。");
        }
        if (await db.Queryable<ForumBoardSubscribe>().AnyAsync(x => x.BoardId == boardId && x.UserId == userId)) return;
        await db.Insertable(new ForumBoardSubscribe
        {
            BoardId = boardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
    }

    public Task UnsubscribeBoardAsync(Guid boardId, Guid userId) => db.Deleteable<ForumBoardSubscribe>()
        .Where(x => x.BoardId == boardId && x.UserId == userId)
        .ExecuteCommandAsync();

    public async Task<List<ForumBoardDto>> GetSubscribedBoardsAsync(Guid userId)
    {
        var ids = await db.Queryable<ForumBoardSubscribe>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => x.BoardId)
            .ToListAsync();
        if (ids.Count == 0) return [];
        var boards = await GetBoardsAsync(userId);
        var map = boards.ToDictionary(x => x.Id);
        return ids.Where(map.ContainsKey).Select(id => map[id]).ToList();
    }

    public async Task<PageResult<ForumTopicDto>> GetTopicsAsync(ForumTopicQuery input)
    {
        List<Guid>? boardIds = null;
        if (input.BoardId.HasValue)
        {
            boardIds = input.IncludeChildren
                ? await GetBoardAndDescendantIdsAsync(input.BoardId.Value)
                : [input.BoardId.Value];
        }

        var query = db.Queryable<ForumTopic>()
            .Where(x => x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed)
            .WhereIF(boardIds != null, x => boardIds!.Contains(x.BoardId))
            .WhereIF(input.AuthorId.HasValue, x => x.AuthorId == input.AuthorId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!))
            .WhereIF(input.IsEssence.HasValue, x => x.IsEssence == input.IsEssence.Value);

        query = query.OrderBy(x => x.IsTop, OrderByType.Desc);
        query = string.Equals(input.Sort, "createdAt", StringComparison.OrdinalIgnoreCase)
            ? query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            : query.OrderBy(x => x.LastReplyAt, OrderByType.Desc)
                .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        query = query.OrderBy(x => x.Id, OrderByType.Desc);

        var projected = query.Select(x => new ForumTopicDto
            {
                Id = x.Id,
                BoardId = x.BoardId,
                AuthorId = x.AuthorId,
                Title = x.Title,
                Status = x.Status,
                IsTop = x.IsTop,
                IsEssence = x.IsEssence,
                ViewCount = x.ViewCount,
                ReplyCount = x.ReplyCount,
                LikeCount = x.LikeCount,
                FavoriteCount = x.FavoriteCount,
                LastReplyAt = x.LastReplyAt,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await projected.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillBoardNamesAsync(items);
        await FillAuthorsAsync(items);
        return new PageResult<ForumTopicDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ForumTopicDetailDto?> GetTopicAsync(Guid id, Guid? userId)
    {
        var query = db.Queryable<ForumTopic>().Where(x => x.Id == id);
        if (userId.HasValue)
        {
            var uid = userId.Value;
            query = query.Where(x => x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed || x.AuthorId == uid);
        }
        else
        {
            query = query.Where(x => x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed);
        }

        var topic = await query
            .Select(x => new ForumTopicDetailDto
            {
                Id = x.Id,
                BoardId = x.BoardId,
                AuthorId = x.AuthorId,
                Title = x.Title,
                Content = x.Content,
                Status = x.Status,
                IsTop = x.IsTop,
                IsEssence = x.IsEssence,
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

        await FillBoardNamesAsync([topic]);
        await FillAuthorsAsync([topic]);
        var boundTopics = await topicBindingService.GetTopicsAsync(TopicBindingTargetTypes.ForumTopic, id, userId);
        topic.TopicIds = boundTopics.Select(x => x.Id).ToList();
        topic.Topics = boundTopics.Select(x => new TopicBriefDto { Id = x.Id, Name = x.Name, Code = x.Code }).ToList();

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
        var id = input.Id ?? IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            if (!input.Id.HasValue)
            {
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
            }
            else
            {
                var topic = await db.Queryable<ForumTopic>().Where(x => x.Id == id).FirstAsync();
                if (topic == null) throw new UserFriendlyException("主题不存在。");
                if (topic.AuthorId != userId) throw new UserFriendlyException("只能修改自己的主题。");
                if (topic.Status == ForumTopicStatus.Hidden) throw new UserFriendlyException("主题已被管理端隐藏。");

                await db.Updateable<ForumTopic>()
                    .SetColumns(x => new ForumTopic
                    {
                        BoardId = input.BoardId,
                        Title = title,
                        Content = content,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }

            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.ForumTopic, id, input.TopicIds, userId);
            await SyncRecommendItemAsync(id, true);
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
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
        await DeleteTopicDataAsync(id, userId);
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
                IsEssence = input.IsEssence,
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
        if (items.Count > 0)
        {
            var userIds = items.Select(x => x.UserId).Distinct().ToList();
            var users = await db.Queryable<SUser>()
                .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => userIds.Contains(user.Id))
                .Select((user, info) => new { user.Id, Name = info.Nickname ?? info.Name ?? user.Account, info.Avatar })
                .ToListAsync();
            var userMap = users.ToDictionary(x => x.Id);
            foreach (var item in items)
            {
                if (!userMap.TryGetValue(item.UserId, out var user)) continue;
                item.AuthorName = user.Name;
                item.AuthorAvatar = user.Avatar;
            }
            var mentionMap = await mentionService.GetBySourcesAsync(
                MentionSourceTypes.ForumReply,
                items.Select(x => x.Id).ToList());
            foreach (var item in items)
                item.Mentions = mentionMap.GetValueOrDefault(item.Id) ?? [];
        }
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
            await mentionService.ReplaceAsync(
                MentionSourceTypes.ForumReply,
                id,
                NotificationBizTypes.ForumTopic,
                topicId,
                userId,
                content,
                input.Mentions,
                "有人在论坛回复中 @ 了你");
            await notificationService.CreateAsync(new CreateNotificationInput
            {
                UserId = input.ReplyUserId ?? topic.AuthorId,
                ActorUserId = userId,
                Type = input.ReplyUserId.HasValue ? NotificationTypes.Reply : NotificationTypes.Comment,
                Title = input.ReplyUserId.HasValue ? "有人回复了你的论坛回复" : "有人回复了你的主题",
                BizType = NotificationBizTypes.ForumTopic,
                BizId = topicId
            });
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
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.ForumReply, deleteIds);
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
        var topicOwner = await db.Queryable<ForumTopic>()
            .Where(x => x.Id == topicId && x.Status != ForumTopicStatus.Hidden)
            .Select(x => new { x.AuthorId })
            .FirstAsync();
        if (topicOwner == null)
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
                    await notificationService.CreateAsync(new CreateNotificationInput
                    {
                        UserId = topicOwner.AuthorId,
                        ActorUserId = userId,
                        Type = NotificationTypes.Like,
                        Title = "有人赞了你的主题",
                        BizType = NotificationBizTypes.ForumTopic,
                        BizId = topicId
                    });
                }
            }
            else
            {
                var exists = await db.Queryable<ForumTopicFavorite>().AnyAsync(x => x.TopicId == topicId && x.UserId == userId);
                if (exists)
                {
                    await db.Deleteable<ForumTopicFavorite>().Where(x => x.TopicId == topicId && x.UserId == userId).ExecuteCommandAsync();
                    await db.Deleteable<ContentFavoriteFolderItem>()
                        .Where(x => x.UserId == userId && x.ContentType == RecommendContentTypes.Forum && x.ContentId == topicId)
                        .ExecuteCommandAsync();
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

    private async Task DeleteTopicDataAsync(Guid topicId, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var replyIds = await db.Queryable<ForumReply>()
                .Where(x => x.TopicId == topicId)
                .Select(x => x.Id)
                .ToListAsync();
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.ForumReply, replyIds);
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Forum && x.ContentId == topicId)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Forum, topicId);
            await db.Deleteable<ForumReply>().Where(x => x.TopicId == topicId).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicLike>().Where(x => x.TopicId == topicId).ExecuteCommandAsync();
            await db.Deleteable<ForumTopicFavorite>().Where(x => x.TopicId == topicId).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.ForumTopic, topicId, Array.Empty<Guid>(), userId);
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
        var summary = BuildRecommendSummary(topic.Content);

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
                Title = topic.Title,
                Summary = summary,
                PublishedAt = topic.CreatedAt,
                Enabled = enabled
            }).ExecuteCommandAsync();
            if (enabled)
            {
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
            else
            {
                await searchIndexWriter.RemoveAsync(SearchContentTypes.Forum, topic.Id);
            }
            return;
        }

        await db.Updateable<RecommendItem>()
            .SetColumns(x => new RecommendItem
            {
                AuthorId = topic.AuthorId,
                BoardId = topic.BoardId,
                Title = topic.Title,
                Summary = summary,
                Enabled = enabled,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == item.Id)
            .ExecuteCommandAsync();
        if (enabled)
        {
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
        else
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Forum, topic.Id);
        }
    }

    private static string? BuildRecommendSummary(string content)
    {
        var value = content.Trim();
        if (value.Length == 0) return null;
        return value.Length <= 300 ? value : value[..300];
    }

    private Task<bool> CanManageBoardAsync(Guid boardId, Guid userId) => db.Queryable<ForumBoardManager>()
        .AnyAsync(x => x.BoardId == boardId && x.UserId == userId);

    private async Task<List<Guid>> GetBoardAndDescendantIdsAsync(Guid boardId)
    {
        var boards = await db.Queryable<ForumBoard>()
            .Where(x => x.Enabled)
            .Select(x => new { x.Id, x.ParentId })
            .ToListAsync();
        if (!boards.Any(x => x.Id == boardId))
        {
            return [boardId];
        }

        var children = boards
            .Where(x => x.ParentId.HasValue)
            .GroupBy(x => x.ParentId!.Value)
            .ToDictionary(x => x.Key, x => x.Select(y => y.Id).ToList());
        var result = new List<Guid> { boardId };
        var queue = new Queue<Guid>();
        queue.Enqueue(boardId);
        while (queue.Count > 0)
        {
            var current = queue.Dequeue();
            if (!children.TryGetValue(current, out var childIds)) continue;
            foreach (var childId in childIds)
            {
                result.Add(childId);
                queue.Enqueue(childId);
            }
        }
        return result;
    }

    private async Task FillBoardNamesAsync<T>(List<T> topics) where T : ForumTopicDto
    {
        if (topics.Count == 0) return;
        var boardIds = topics.Select(x => x.BoardId).Distinct().ToList();
        var boards = await db.Queryable<ForumBoard>()
            .Where(x => boardIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Name })
            .ToListAsync();
        var names = boards.ToDictionary(x => x.Id, x => x.Name);
        foreach (var topic in topics)
        {
            if (names.TryGetValue(topic.BoardId, out var name)) topic.BoardName = name;
        }
    }

    private async Task FillAuthorsAsync<T>(List<T> topics) where T : ForumTopicDto
    {
        if (topics.Count == 0) return;
        var authorIds = topics.Select(x => x.AuthorId).Distinct().ToList();
        var authors = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => authorIds.Contains(user.Id))
            .Select((user, info) => new
            {
                user.Id,
                Name = info.Nickname ?? info.Name ?? user.Account,
                Avatar = info.Avatar
            })
            .ToListAsync();
        var map = authors.ToDictionary(x => x.Id);
        foreach (var topic in topics)
        {
            if (!map.TryGetValue(topic.AuthorId, out var author)) continue;
            topic.AuthorName = author.Name;
            topic.AuthorAvatar = author.Avatar;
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
