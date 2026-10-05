using Hui.Core.Content;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.Social.Entities;
using Hui.Core.Space.Entities;
using Hui.Core.Storage;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.System.Mentions;
using Hui.Core.System.Notifications;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Space.Posts;

public sealed class SpaceService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService,
    NotificationService notificationService,
    MentionService mentionService,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
{
    public async Task<PageResult<SpacePostDto>> GetListAsync(SpacePostQuery input, Guid? viewerId)
    {
        var postQuery = db.Queryable<SpacePost>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId);
        // 可空身份在C#分支处理，避免SqlSugar把匿名短路条件转成无效SQL。
        if (viewerId.HasValue)
        {
            var viewerUserId = viewerId.Value;
            postQuery = postQuery.Where(x => x.Visibility == SpaceVisibility.Public ||
                x.UserId == viewerUserId ||
                (x.Visibility == SpaceVisibility.Friends &&
                 SqlFunc.Subqueryable<SocialFriend>()
                     .Where(friend => friend.UserId == x.UserId && friend.FriendId == viewerUserId)
                     .Any()));
        }
        else
        {
            postQuery = postQuery.Where(x => x.Visibility == SpaceVisibility.Public);
        }
        var query = postQuery
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SpacePostDto
            {
                Id = x.Id,
                UserId = x.UserId,
                Content = x.Content,
                Visibility = x.Visibility,
                CommentCount = x.CommentCount,
                LikeCount = x.LikeCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillImagesAsync(items);
        await FillAuthorsAsync(items);
        await FillPostMentionsAsync(items);
        return new PageResult<SpacePostDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SpacePostDetailDto?> GetAsync(Guid id, Guid? viewerId)
    {
        var postQuery = db.Queryable<SpacePost>().Where(x => x.Id == id);
        if (viewerId.HasValue)
        {
            var viewerUserId = viewerId.Value;
            postQuery = postQuery.Where(x => x.Visibility == SpaceVisibility.Public ||
                x.UserId == viewerUserId ||
                (x.Visibility == SpaceVisibility.Friends &&
                 SqlFunc.Subqueryable<SocialFriend>()
                     .Where(friend => friend.UserId == x.UserId && friend.FriendId == viewerUserId)
                     .Any()));
        }
        else
        {
            postQuery = postQuery.Where(x => x.Visibility == SpaceVisibility.Public);
        }
        var post = await postQuery
            .Select(x => new SpacePostDetailDto
            {
                Id = x.Id,
                UserId = x.UserId,
                Content = x.Content,
                Visibility = x.Visibility,
                CommentCount = x.CommentCount,
                LikeCount = x.LikeCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            })
            .FirstAsync();

        if (post == null)
        {
            return null;
        }

        post.Images = await GetImagesAsync(id);
        var boundTopics = await topicBindingService.GetTopicsAsync(TopicBindingTargetTypes.SpacePost, id, viewerId);
        post.TopicIds = boundTopics.Select(x => x.Id).ToList();
        post.Topics = boundTopics.Select(x => new TopicBriefDto { Id = x.Id, Name = x.Name, Code = x.Code }).ToList();
        await FillAuthorsAsync([post]);
        await FillPostMentionsAsync([post]);
        if (viewerId.HasValue)
        {
            post.Liked = await db.Queryable<SpaceLike>()
                .AnyAsync(x => x.PostId == id && x.UserId == viewerId.Value);
            post.Favorited = await db.Queryable<SpaceFavorite>()
                .AnyAsync(x => x.PostId == id && x.UserId == viewerId.Value);
        }
        return post;
    }

    public async Task<Guid> SaveAsync(SaveSpacePostInput input, Guid userId)
    {
        var content = input.Content.Trim();
        var images = input.Images
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x.Trim())
            .Distinct()
            .ToList();

        if (string.IsNullOrWhiteSpace(content) && images.Count == 0)
        {
            throw new UserFriendlyException("动态内容和图片不能同时为空。");
        }
        if (content.Length > SpacePostLimits.ContentMaxLength)
        {
            throw new UserFriendlyException($"动态正文最多 {SpacePostLimits.ContentMaxLength} 个字符。");
        }
        if (images.Count > 9)
        {
            throw new UserFriendlyException("动态最多上传 9 张图片。");
        }
        if (input.Visibility != SpaceVisibility.Public &&
            input.Visibility != SpaceVisibility.Private &&
            input.Visibility != SpaceVisibility.Friends)
        {
            throw new UserFriendlyException("不支持的可见范围。");
        }

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var existing = await db.Queryable<SpacePost>().Where(x => x.Id == id).FirstAsync();
            if (existing == null)
            {
                await db.Insertable(new SpacePost
                {
                    Id = id,
                    UserId = userId,
                    Content = content,
                    Visibility = input.Visibility,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                if (existing.UserId != userId)
                {
                    throw new UserFriendlyException("只能修改自己的动态。");
                }

                await db.Updateable<SpacePost>()
                    .SetColumns(x => new SpacePost
                    {
                        Content = content,
                        Visibility = input.Visibility,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }

            await db.Deleteable<SpacePostImage>().Where(x => x.PostId == id).ExecuteCommandAsync();
            if (images.Count > 0)
            {
                await db.Insertable(images.Select((url, index) => new SpacePostImage
                {
                    Id = IdGenerator.New(),
                    PostId = id,
                    Url = url,
                    Sort = index
                }).ToList()).ExecuteCommandAsync();
            }
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.SpacePost, id, input.TopicIds, userId);

            var imageFileIds = images
                .Select(url => StorageService.TryGetFileIdFromContentUrl(url, out var fileId) ? fileId : Guid.Empty)
                .Where(x => x != Guid.Empty)
                .ToList();
            await storageService.SyncRelationsAsync(StorageBizTypes.SpacePostImage, id, imageFileIds, userId);

            await SyncRecommendItemAsync(
                id,
                userId,
                input.Visibility == SpaceVisibility.Public,
                now,
                content,
                images.FirstOrDefault());
            await mentionService.ReplaceAsync(
                MentionSourceTypes.SpacePost,
                id,
                NotificationBizTypes.SpacePost,
                id,
                userId,
                content,
                input.Mentions,
                "有人在动态中 @ 了你",
                mentionedUserId => CanViewAsync(id, mentionedUserId));

            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteAsync(Guid id, Guid userId)
    {
        var post = await db.Queryable<SpacePost>().Where(x => x.Id == id).FirstAsync();
        if (post == null)
        {
            return;
        }
        if (post.UserId != userId)
        {
            throw new UserFriendlyException("只能删除自己的动态。");
        }

        await DeletePostDataAsync(id, userId);
    }

    public async Task<PageResult<SpaceCommentDto>> GetCommentsAsync(Guid postId, SpaceCommentQuery input, Guid? viewerId)
    {
        if (!await CanViewAsync(postId, viewerId))
        {
            throw new UserFriendlyException("动态不存在或无权查看。");
        }

        var query = db.Queryable<SpaceComment>()
            .Where(x => x.PostId == postId)
            .OrderBy(x => x.CreatedAt)
            .OrderBy(x => x.Id)
            .Select(x => new SpaceCommentDto
            {
                Id = x.Id,
                PostId = x.PostId,
                UserId = x.UserId,
                ParentId = x.ParentId,
                ReplyUserId = x.ReplyUserId,
                Content = x.Content,
                CreatedAt = x.CreatedAt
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
            await FillCommentMentionsAsync(items);
        }
        return new PageResult<SpaceCommentDto>(items, total, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> AddCommentAsync(Guid postId, AddSpaceCommentInput input, Guid userId)
    {
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(content))
        {
            throw new UserFriendlyException("评论内容不能为空。");
        }
        if (!await CanViewAsync(postId, userId))
        {
            throw new UserFriendlyException("动态不存在或无权查看。");
        }
        var postOwnerId = await db.Queryable<SpacePost>()
            .Where(x => x.Id == postId)
            .Select(x => x.UserId)
            .FirstAsync();
        if (input.ParentId.HasValue &&
            !await db.Queryable<SpaceComment>().AnyAsync(x => x.Id == input.ParentId.Value && x.PostId == postId))
        {
            throw new UserFriendlyException("回复的评论不存在。");
        }

        var id = IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new SpaceComment
            {
                Id = id,
                PostId = postId,
                UserId = userId,
                ParentId = input.ParentId,
                ReplyUserId = input.ReplyUserId,
                Content = content,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await db.Updateable<SpacePost>()
                .SetColumns(x => x.CommentCount == x.CommentCount + 1)
                .Where(x => x.Id == postId)
                .ExecuteCommandAsync();
            await mentionService.ReplaceAsync(
                MentionSourceTypes.SpaceComment,
                id,
                NotificationBizTypes.SpacePost,
                postId,
                userId,
                content,
                input.Mentions,
                "有人在动态评论中 @ 了你",
                mentionedUserId => CanViewAsync(postId, mentionedUserId));
            await notificationService.CreateAsync(new CreateNotificationInput
            {
                UserId = input.ReplyUserId ?? postOwnerId,
                ActorUserId = userId,
                Type = input.ReplyUserId.HasValue ? NotificationTypes.Reply : NotificationTypes.Comment,
                Title = input.ReplyUserId.HasValue ? "有人回复了你的动态评论" : "有人评论了你的动态",
                BizType = NotificationBizTypes.SpacePost,
                BizId = postId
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

    public async Task DeleteCommentAsync(Guid id, Guid userId)
    {
        var target = await db.Queryable<SpaceComment>().Where(x => x.Id == id).FirstAsync();
        if (target == null)
        {
            return;
        }
        if (target.UserId != userId)
        {
            throw new UserFriendlyException("只能删除自己的评论。");
        }

        var comments = await db.Queryable<SpaceComment>().Where(x => x.PostId == target.PostId).ToListAsync();
        var deleteIds = GetCommentTreeIds(comments, id);
        await unitOfWork.BeginAsync();
        try
        {
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.SpaceComment, deleteIds);
            await db.Deleteable<SpaceComment>().Where(x => deleteIds.Contains(x.Id)).ExecuteCommandAsync();
            await db.Updateable<SpacePost>()
                .SetColumns(x => x.CommentCount == x.CommentCount - deleteIds.Count)
                .Where(x => x.Id == target.PostId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<ToggleSpaceLikeDto> ToggleLikeAsync(Guid postId, Guid userId)
    {
        if (!await CanViewAsync(postId, userId))
        {
            throw new UserFriendlyException("动态不存在或无权查看。");
        }
        var postOwnerId = await db.Queryable<SpacePost>()
            .Where(x => x.Id == postId)
            .Select(x => x.UserId)
            .FirstAsync();

        await unitOfWork.BeginAsync();
        try
        {
            var exists = await db.Queryable<SpaceLike>().AnyAsync(x => x.PostId == postId && x.UserId == userId);
            if (exists)
            {
                await db.Deleteable<SpaceLike>().Where(x => x.PostId == postId && x.UserId == userId).ExecuteCommandAsync();
                await db.Updateable<SpacePost>().SetColumns(x => x.LikeCount == x.LikeCount - 1).Where(x => x.Id == postId).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new SpaceLike { PostId = postId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                await db.Updateable<SpacePost>().SetColumns(x => x.LikeCount == x.LikeCount + 1).Where(x => x.Id == postId).ExecuteCommandAsync();
                await notificationService.CreateAsync(new CreateNotificationInput
                {
                    UserId = postOwnerId,
                    ActorUserId = userId,
                    Type = NotificationTypes.Like,
                    Title = "有人赞了你的动态",
                    BizType = NotificationBizTypes.SpacePost,
                    BizId = postId
                });
            }

            var count = await db.Queryable<SpacePost>().Where(x => x.Id == postId).Select(x => x.LikeCount).FirstAsync();
            await unitOfWork.CommitAsync();
            return new ToggleSpaceLikeDto { Active = !exists, Count = count };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<ToggleSpaceFavoriteDto> ToggleFavoriteAsync(Guid postId, Guid userId)
    {
        if (!await CanViewAsync(postId, userId))
        {
            throw new UserFriendlyException("动态不存在或无权查看。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            var exists = await db.Queryable<SpaceFavorite>()
                .AnyAsync(x => x.PostId == postId && x.UserId == userId);
            if (exists)
            {
                await db.Deleteable<SpaceFavorite>()
                    .Where(x => x.PostId == postId && x.UserId == userId)
                    .ExecuteCommandAsync();
                await db.Deleteable<ContentFavoriteFolderItem>()
                    .Where(x => x.UserId == userId && x.ContentType == RecommendContentTypes.Space && x.ContentId == postId)
                    .ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new SpaceFavorite
                {
                    PostId = postId,
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow
                }).ExecuteCommandAsync();
            }

            var count = await db.Queryable<SpaceFavorite>().CountAsync(x => x.PostId == postId);
            await unitOfWork.CommitAsync();
            return new ToggleSpaceFavoriteDto { Active = !exists, Count = count };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<bool> CanViewAsync(Guid postId, Guid? viewerId)
    {
        var postQuery = db.Queryable<SpacePost>().Where(x => x.Id == postId);
        if (!viewerId.HasValue)
        {
            return await postQuery.AnyAsync(x => x.Visibility == SpaceVisibility.Public);
        }
        var viewerUserId = viewerId.Value;
        return await postQuery.AnyAsync(x => x.Visibility == SpaceVisibility.Public ||
            x.UserId == viewerUserId ||
            (x.Visibility == SpaceVisibility.Friends &&
             SqlFunc.Subqueryable<SocialFriend>()
                 .Where(friend => friend.UserId == x.UserId && friend.FriendId == viewerUserId)
                 .Any()));
    }

    private async Task FillImagesAsync(List<SpacePostDto> posts)
    {
        if (posts.Count == 0)
        {
            return;
        }
        var ids = posts.Select(x => x.Id).ToList();
        var images = await db.Queryable<SpacePostImage>()
            .Where(x => ids.Contains(x.PostId))
            .OrderBy(x => x.Sort)
            .ToListAsync();
        var map = images.GroupBy(x => x.PostId).ToDictionary(x => x.Key, x => x.Select(y => y.Url).ToList());
        foreach (var post in posts)
        {
            if (map.TryGetValue(post.Id, out var urls))
            {
                post.Images = urls;
            }
        }
    }

    private async Task FillAuthorsAsync<T>(IReadOnlyCollection<T> posts) where T : SpacePostDto
    {
        var userIds = posts.Select(x => x.UserId).Distinct().ToList();
        if (userIds.Count == 0) return;

        var authors = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new
            {
                user.Id,
                Name = info.Nickname ?? info.Name ?? user.Account,
                Avatar = info.Avatar
            })
            .ToListAsync();
        var map = authors.ToDictionary(x => x.Id);
        foreach (var post in posts)
        {
            if (!map.TryGetValue(post.UserId, out var author)) continue;
            post.AuthorName = author.Name;
            post.AuthorAvatar = author.Avatar;
        }
    }

    private Task<List<string>> GetImagesAsync(Guid postId) => db.Queryable<SpacePostImage>()
        .Where(x => x.PostId == postId)
        .OrderBy(x => x.Sort)
        .Select(x => x.Url)
        .ToListAsync();

    private async Task FillPostMentionsAsync(IReadOnlyCollection<SpacePostDto> posts)
    {
        if (posts.Count == 0) return;
        var mentionMap = await mentionService.GetBySourcesAsync(MentionSourceTypes.SpacePost, posts.Select(x => x.Id).ToList());
        foreach (var post in posts)
            post.Mentions = mentionMap.GetValueOrDefault(post.Id) ?? [];
    }

    private async Task FillCommentMentionsAsync(IReadOnlyCollection<SpaceCommentDto> comments)
    {
        if (comments.Count == 0) return;
        var mentionMap = await mentionService.GetBySourcesAsync(MentionSourceTypes.SpaceComment, comments.Select(x => x.Id).ToList());
        foreach (var comment in comments)
            comment.Mentions = mentionMap.GetValueOrDefault(comment.Id) ?? [];
    }

    private async Task DeletePostDataAsync(Guid postId, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var commentIds = await db.Queryable<SpaceComment>()
                .Where(x => x.PostId == postId)
                .Select(x => x.Id)
                .ToListAsync();
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.SpaceComment, commentIds);
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.SpacePost, [postId]);
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Space && x.ContentId == postId)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Space, postId);
            await db.Deleteable<SpaceComment>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await db.Deleteable<SpaceLike>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await db.Deleteable<SpaceFavorite>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await db.Deleteable<SpacePostImage>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.SpacePost, postId, Array.Empty<Guid>(), userId);
            await storageService.RemoveRelationsAsync(StorageBizTypes.SpacePostImage, postId);
            await db.Deleteable<SpacePost>().Where(x => x.Id == postId).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task SyncRecommendItemAsync(
        Guid postId,
        Guid authorId,
        bool enabled,
        DateTime now,
        string content,
        string? cover)
    {
        var summary = BuildRecommendSummary(content);
        var item = await db.Queryable<RecommendItem>()
            .Where(x => x.ContentType == RecommendContentTypes.Space && x.ContentId == postId)
            .FirstAsync();
        if (!enabled)
        {
            if (item != null)
            {
                await db.Updateable<RecommendItem>()
                    .SetColumns(x => new RecommendItem { Enabled = false, UpdatedAt = now })
                    .Where(x => x.Id == item.Id)
                    .ExecuteCommandAsync();
            }
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Space, postId);
            return;
        }

        if (item == null)
        {
            await db.Insertable(new RecommendItem
            {
                Id = IdGenerator.New(),
                ContentType = RecommendContentTypes.Space,
                ContentId = postId,
                AuthorId = authorId,
                Summary = summary,
                Cover = cover,
                PublishedAt = now,
                Enabled = true
            }).ExecuteCommandAsync();
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Space,
                ContentId = postId,
                Title = summary ?? content,
                Summary = summary,
                Cover = cover,
                AuthorId = authorId,
                PublishedAt = now
            });
            return;
        }

        await db.Updateable<RecommendItem>()
            .SetColumns(x => new RecommendItem
            {
                AuthorId = authorId,
                Summary = summary,
                Cover = cover,
                Enabled = true,
                UpdatedAt = now
            })
            .Where(x => x.Id == item.Id)
            .ExecuteCommandAsync();
        await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
        {
            ContentType = SearchContentTypes.Space,
            ContentId = postId,
            Title = summary ?? content,
            Summary = summary,
            Cover = cover,
            AuthorId = authorId,
            PublishedAt = item.PublishedAt
        });
    }

    private static string? BuildRecommendSummary(string content)
    {
        var value = content.Trim();
        if (value.Length == 0) return null;
        return value.Length <= 300 ? value : value[..300];
    }

    private static List<Guid> GetCommentTreeIds(List<SpaceComment> comments, Guid rootId)
    {
        var result = new List<Guid> { rootId };
        for (var i = 0; i < result.Count; i++)
        {
            var parentId = result[i];
            result.AddRange(comments.Where(x => x.ParentId == parentId).Select(x => x.Id));
        }
        return result.Distinct().ToList();
    }
}
