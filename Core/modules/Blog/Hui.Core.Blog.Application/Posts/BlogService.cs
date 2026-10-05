using Hui.Core.Content;
using Hui.Core.Blog.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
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

namespace Hui.Core.Blog.Posts;

public sealed class BlogService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService,
    NotificationService notificationService,
    MentionService mentionService,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
{
    public async Task<PageResult<BlogPostDto>> GetMineAsync(BlogMineQuery input, Guid userId)
    {
        if (input.Status.HasValue && input.Status != BlogPostStatus.Draft && input.Status != BlogPostStatus.Published)
        {
            throw new UserFriendlyException("我的博客只支持查询草稿或已发布文章。");
        }

        var query = db.Queryable<BlogPost>()
            .Where(x => x.AuthorId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new BlogPostDto
            {
                Id = x.Id,
                AuthorId = x.AuthorId,
                Title = x.Title,
                Summary = x.Summary,
                Cover = x.Cover,
                Status = x.Status,
                PublishedAt = x.PublishedAt,
                ViewCount = x.ViewCount,
                CommentCount = x.CommentCount,
                LikeCount = x.LikeCount,
                FavoriteCount = x.FavoriteCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillTagsAsync(items);
        await FillAuthorsAsync(items);
        return new PageResult<BlogPostDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<BlogFavoriteDto>> GetFavoritesAsync(PageRequest input, Guid userId)
    {
        var query = db.Queryable<BlogFavorite>()
            .InnerJoin<BlogPost>((favorite, post) => favorite.PostId == post.Id)
            .Where((favorite, post) => favorite.UserId == userId && post.Status == BlogPostStatus.Published)
            .OrderBy((favorite, post) => favorite.CreatedAt, OrderByType.Desc)
            .Select((favorite, post) => new BlogFavoriteDto
            {
                Id = post.Id,
                AuthorId = post.AuthorId,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                Status = post.Status,
                PublishedAt = post.PublishedAt,
                ViewCount = post.ViewCount,
                CommentCount = post.CommentCount,
                LikeCount = post.LikeCount,
                FavoriteCount = post.FavoriteCount,
                CreatedAt = post.CreatedAt,
                UpdatedAt = post.UpdatedAt,
                FavoriteAt = favorite.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillTagsAsync(items);
        await FillAuthorsAsync(items);
        return new PageResult<BlogFavoriteDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<BlogPostDto>> GetListAsync(BlogPostQuery input)
    {
        var query = db.Queryable<BlogPost>()
            .Where(x => x.Status == BlogPostStatus.Published)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.Title.Contains(input.Keyword!) || x.Summary!.Contains(input.Keyword!))
            .WhereIF(input.AuthorId.HasValue, x => x.AuthorId == input.AuthorId)
            .WhereIF(input.TagId.HasValue, x => SqlFunc.Subqueryable<BlogPostTag>()
                .Where(t => t.PostId == x.Id && t.TagId == input.TagId!.Value).Any());

        switch (input.SortBy?.Trim().ToLowerInvariant())
        {
            case "hot":
                query = query.OrderBy(x => x.LikeCount, OrderByType.Desc)
                    .OrderBy(x => x.CommentCount, OrderByType.Desc)
                    .OrderBy(x => x.PublishedAt, OrderByType.Desc);
                break;
            case "mostviewed":
                query = query.OrderBy(x => x.ViewCount, OrderByType.Desc)
                    .OrderBy(x => x.PublishedAt, OrderByType.Desc);
                break;
            default:
                query = query.OrderBy(x => x.PublishedAt, OrderByType.Desc);
                break;
        }

        var projection = query.Select(x => new BlogPostDto
        {
            Id = x.Id,
            AuthorId = x.AuthorId,
            Title = x.Title,
            Summary = x.Summary,
            Cover = x.Cover,
            Status = x.Status,
            PublishedAt = x.PublishedAt,
            ViewCount = x.ViewCount,
            CommentCount = x.CommentCount,
            LikeCount = x.LikeCount,
            FavoriteCount = x.FavoriteCount,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt
        });

        RefAsync<int> total = 0;
        var items = await projection.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillTagsAsync(items);
        await FillAuthorsAsync(items);
        return new PageResult<BlogPostDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<BlogPostDetailDto?> GetAsync(Guid id, Guid? userId)
    {
        var query = db.Queryable<BlogPost>().Where(x => x.Id == id);
        if (userId.HasValue)
        {
            var uid = userId.Value;
            query = query.Where(x => x.Status == BlogPostStatus.Published || x.AuthorId == uid);
        }
        else
        {
            query = query.Where(x => x.Status == BlogPostStatus.Published);
        }

        var post = await query
            .Select(x => new BlogPostDetailDto
            {
                Id = x.Id,
                AuthorId = x.AuthorId,
                Title = x.Title,
                Summary = x.Summary,
                Content = x.Content,
                Cover = x.Cover,
                Status = x.Status,
                PublishedAt = x.PublishedAt,
                ViewCount = x.ViewCount,
                CommentCount = x.CommentCount,
                LikeCount = x.LikeCount,
                FavoriteCount = x.FavoriteCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            })
            .FirstAsync();

        if (post == null)
        {
            return null;
        }

        post.Tags = await GetPostTagsAsync(id);
        var boundTopics = await topicBindingService.GetTopicsAsync(TopicBindingTargetTypes.BlogPost, id, userId);
        post.TopicIds = boundTopics.Select(x => x.Id).ToList();
        post.Topics = boundTopics.Select(x => new TopicBriefDto { Id = x.Id, Name = x.Name, Code = x.Code }).ToList();
        await FillAuthorsAsync([post]);
        if (userId.HasValue)
        {
            post.Liked = await db.Queryable<BlogLike>().AnyAsync(x => x.PostId == id && x.UserId == userId.Value);
            post.Favorited = await db.Queryable<BlogFavorite>().AnyAsync(x => x.PostId == id && x.UserId == userId.Value);
        }

        if (post.Status == BlogPostStatus.Published)
        {
            await db.Updateable<BlogPost>()
                .SetColumns(x => x.ViewCount == x.ViewCount + 1)
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
            post.ViewCount++;
        }

        return post;
    }

    public async Task<Guid> SaveAsync(SaveBlogPostInput input, Guid userId)
    {
        var title = input.Title.Trim();
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(content))
        {
            throw new UserFriendlyException("标题和正文不能为空。");
        }
        if (input.Status != BlogPostStatus.Draft && input.Status != BlogPostStatus.Published)
        {
            throw new UserFriendlyException("用户端只能保存草稿或发布文章。");
        }

        var tagIds = input.TagIds.Distinct().ToList();
        if (tagIds.Count > 0)
        {
            var tagCount = await db.Queryable<BlogTag>().Where(x => x.Enabled && tagIds.Contains(x.Id)).CountAsync();
            if (tagCount != tagIds.Count)
            {
                throw new UserFriendlyException("存在无效标签。");
            }
        }

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var existing = await db.Queryable<BlogPost>().Where(x => x.Id == id).FirstAsync();
            if (existing == null)
            {
                await db.Insertable(new BlogPost
                {
                    Id = id,
                    AuthorId = userId,
                    Title = title,
                    Summary = input.Summary,
                    Content = content,
                    Cover = input.Cover,
                    Status = input.Status,
                    PublishedAt = input.Status == BlogPostStatus.Published ? now : null,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                if (existing.AuthorId != userId)
                {
                    throw new UserFriendlyException("只能修改自己的博客。");
                }

                var publishedAt = existing.PublishedAt;
                if (input.Status == BlogPostStatus.Published && !publishedAt.HasValue)
                {
                    publishedAt = now;
                }

                await db.Updateable<BlogPost>()
                    .SetColumns(x => new BlogPost
                    {
                        Title = title,
                        Summary = input.Summary,
                        Content = content,
                        Cover = input.Cover,
                        Status = input.Status,
                        PublishedAt = publishedAt,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }

            await db.Deleteable<BlogPostTag>().Where(x => x.PostId == id).ExecuteCommandAsync();
            if (tagIds.Count > 0)
            {
                await db.Insertable(tagIds.Select(tagId => new BlogPostTag { PostId = id, TagId = tagId }).ToList())
                    .ExecuteCommandAsync();
            }
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.BlogPost, id, input.TopicIds, userId);

            var coverFileIds = StorageService.TryGetFileIdFromContentUrl(input.Cover, out var coverFileId)
                ? new[] { coverFileId }
                : Array.Empty<Guid>();
            await storageService.SyncRelationsAsync(StorageBizTypes.BlogCover, id, coverFileIds, userId);

            await SyncRecommendItemAsync(id, userId, input.Status == BlogPostStatus.Published, now);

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
        var post = await db.Queryable<BlogPost>().Where(x => x.Id == id).FirstAsync();
        if (post == null)
        {
            return;
        }
        if (post.AuthorId != userId)
        {
            throw new UserFriendlyException("只能删除自己的博客。");
        }

        await DeletePostDataAsync(id, userId);
    }

    public async Task<PageResult<BlogCommentDto>> GetCommentsAsync(Guid postId, BlogCommentQuery input, Guid? viewerId)
    {
        var post = await db.Queryable<BlogPost>()
            .Where(x => x.Id == postId && x.Status == BlogPostStatus.Published)
            .Select(x => new { x.AuthorId })
            .FirstAsync();
        if (post == null)
        {
            return new PageResult<BlogCommentDto>([], 0, input.PageIndex, input.PageSize);
        }

        var query = db.Queryable<BlogComment>()
            .Where(x => x.PostId == postId)
            .WhereIF(input.ParentId.HasValue, x => x.ParentId == input.ParentId)
            .WhereIF(input.RootOnly, x => x.ParentId == null)
            .WhereIF(input.AuthorOnly, x => x.UserId == post.AuthorId);

        if (string.Equals(input.SortBy, "newest", StringComparison.OrdinalIgnoreCase))
        {
            query = query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .OrderBy(x => x.Id, OrderByType.Desc);
        }
        else
        {
            query = query.OrderBy(x => x.CreatedAt)
                .OrderBy(x => x.Id);
        }

        var projection = query.Select(x => new BlogCommentDto
        {
            Id = x.Id,
            PostId = x.PostId,
            UserId = x.UserId,
            ParentId = x.ParentId,
            ReplyUserId = x.ReplyUserId,
            Content = x.Content,
            ReplyCount = SqlFunc.Subqueryable<BlogComment>().Where(reply => reply.ParentId == x.Id).Count(),
            LikeCount = SqlFunc.Subqueryable<BlogCommentLike>().Where(like => like.CommentId == x.Id).Count(),
            Liked = false,
            CreatedAt = x.CreatedAt
        });

        RefAsync<int> total = 0;
        var items = await projection.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0)
        {
            var userIds = items.Select(x => x.UserId).Distinct().ToList();
            var users = await db.Queryable<SUser>()
                .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => userIds.Contains(user.Id))
                .Select((user, info) => new { user.Id, Name = info.Nickname ?? info.Name ?? user.Account, info.Avatar })
                .ToListAsync();
            var userMap = users.ToDictionary(x => x.Id);

            HashSet<Guid>? likedCommentIds = null;
            if (viewerId.HasValue)
            {
                var commentIds = items.Select(x => x.Id).ToList();
                var likedList = await db.Queryable<BlogCommentLike>()
                    .Where(like => commentIds.Contains(like.CommentId) && like.UserId == viewerId.Value)
                    .Select(like => like.CommentId)
                    .ToListAsync();
                likedCommentIds = [.. likedList];
            }

            foreach (var item in items)
            {
                if (userMap.TryGetValue(item.UserId, out var user))
                {
                    item.AuthorName = user.Name;
                    item.AuthorAvatar = user.Avatar;
                }
                if (likedCommentIds != null && likedCommentIds.Contains(item.Id))
                {
                    item.Liked = true;
                }
            }
            var mentionMap = await mentionService.GetBySourcesAsync(
                MentionSourceTypes.BlogComment,
                items.Select(x => x.Id).ToList());
            foreach (var item in items)
                item.Mentions = mentionMap.GetValueOrDefault(item.Id) ?? [];
        }
        return new PageResult<BlogCommentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> AddCommentAsync(Guid postId, AddBlogCommentInput input, Guid userId)
    {
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(content))
        {
            throw new UserFriendlyException("评论内容不能为空。");
        }
        var post = await db.Queryable<BlogPost>()
            .Where(x => x.Id == postId && x.Status == BlogPostStatus.Published)
            .Select(x => new { x.AuthorId })
            .FirstAsync();
        if (post == null)
        {
            throw new UserFriendlyException("博客不存在或未发布。");
        }
        if (input.ParentId.HasValue &&
            !await db.Queryable<BlogComment>().AnyAsync(x => x.Id == input.ParentId.Value && x.PostId == postId))
        {
            throw new UserFriendlyException("回复的评论不存在。");
        }

        var id = IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new BlogComment
            {
                Id = id,
                PostId = postId,
                UserId = userId,
                ParentId = input.ParentId,
                ReplyUserId = input.ReplyUserId,
                Content = content,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await db.Updateable<BlogPost>()
                .SetColumns(x => x.CommentCount == x.CommentCount + 1)
                .Where(x => x.Id == postId)
                .ExecuteCommandAsync();
            await mentionService.ReplaceAsync(
                MentionSourceTypes.BlogComment,
                id,
                NotificationBizTypes.Blog,
                postId,
                userId,
                content,
                input.Mentions,
                "有人在博客评论中 @ 了你");
            await notificationService.CreateAsync(new CreateNotificationInput
            {
                UserId = input.ReplyUserId ?? post.AuthorId,
                ActorUserId = userId,
                Type = input.ReplyUserId.HasValue ? NotificationTypes.Reply : NotificationTypes.Comment,
                Title = input.ReplyUserId.HasValue ? "有人回复了你的评论" : "有人评论了你的博客",
                BizType = NotificationBizTypes.Blog,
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
        var target = await db.Queryable<BlogComment>().Where(x => x.Id == id).FirstAsync();
        if (target == null)
        {
            return;
        }
        if (target.UserId != userId)
        {
            throw new UserFriendlyException("只能删除自己的评论。");
        }

        var comments = await db.Queryable<BlogComment>().Where(x => x.PostId == target.PostId).ToListAsync();
        var deleteIds = GetCommentTreeIds(comments, id);

        await unitOfWork.BeginAsync();
        try
        {
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.BlogComment, deleteIds);
            await db.Deleteable<BlogCommentLike>().Where(x => deleteIds.Contains(x.CommentId)).ExecuteCommandAsync();
            await db.Deleteable<BlogComment>().Where(x => deleteIds.Contains(x.Id)).ExecuteCommandAsync();
            await db.Updateable<BlogPost>()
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

    public async Task<ToggleBlogResultDto> ToggleCommentLikeAsync(Guid commentId, Guid userId)
    {
        var exists = await db.Queryable<BlogComment, BlogPost>((comment, post) => comment.PostId == post.Id)
            .Where((comment, post) => comment.Id == commentId && post.Status == BlogPostStatus.Published)
            .AnyAsync();
        if (!exists) throw new UserFriendlyException("评论不存在或博客未发布。");

        var active = !await db.Queryable<BlogCommentLike>()
            .AnyAsync(x => x.CommentId == commentId && x.UserId == userId);
        if (active)
        {
            await db.Insertable(new BlogCommentLike
            {
                CommentId = commentId,
                UserId = userId,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Deleteable<BlogCommentLike>()
                .Where(x => x.CommentId == commentId && x.UserId == userId)
                .ExecuteCommandAsync();
        }

        var count = await db.Queryable<BlogCommentLike>().CountAsync(x => x.CommentId == commentId);
        return new ToggleBlogResultDto { Active = active, Count = count };
    }

    public Task<List<BlogTagDto>> GetTagsAsync() => db.Queryable<BlogTag>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .Select(x => new BlogTagDto { Id = x.Id, Name = x.Name })
        .ToListAsync();

    public Task<ToggleBlogResultDto> ToggleLikeAsync(Guid postId, Guid userId) =>
        ToggleRelationAsync<BlogLike>(postId, userId, true);

    public Task<ToggleBlogResultDto> ToggleFavoriteAsync(Guid postId, Guid userId) =>
        ToggleRelationAsync<BlogFavorite>(postId, userId, false);

    private async Task<ToggleBlogResultDto> ToggleRelationAsync<T>(Guid postId, Guid userId, bool like)
        where T : class, new()
    {
        var postOwner = await db.Queryable<BlogPost>()
            .Where(x => x.Id == postId && x.Status == BlogPostStatus.Published)
            .Select(x => new { x.AuthorId })
            .FirstAsync();
        if (postOwner == null)
        {
            throw new UserFriendlyException("博客不存在或未发布。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            bool active;
            if (like)
            {
                var exists = await db.Queryable<BlogLike>().AnyAsync(x => x.PostId == postId && x.UserId == userId);
                if (exists)
                {
                    await db.Deleteable<BlogLike>().Where(x => x.PostId == postId && x.UserId == userId).ExecuteCommandAsync();
                    await db.Updateable<BlogPost>().SetColumns(x => x.LikeCount == x.LikeCount - 1).Where(x => x.Id == postId).ExecuteCommandAsync();
                    active = false;
                }
                else
                {
                    await db.Insertable(new BlogLike { PostId = postId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                    await db.Updateable<BlogPost>().SetColumns(x => x.LikeCount == x.LikeCount + 1).Where(x => x.Id == postId).ExecuteCommandAsync();
                    active = true;
                    await notificationService.CreateAsync(new CreateNotificationInput
                    {
                        UserId = postOwner.AuthorId,
                        ActorUserId = userId,
                        Type = NotificationTypes.Like,
                        Title = "有人赞了你的博客",
                        BizType = NotificationBizTypes.Blog,
                        BizId = postId
                    });
                }
            }
            else
            {
                var exists = await db.Queryable<BlogFavorite>().AnyAsync(x => x.PostId == postId && x.UserId == userId);
                if (exists)
                {
                    await db.Deleteable<BlogFavorite>().Where(x => x.PostId == postId && x.UserId == userId).ExecuteCommandAsync();
                    await db.Deleteable<ContentFavoriteFolderItem>()
                        .Where(x => x.UserId == userId && x.ContentType == RecommendContentTypes.Blog && x.ContentId == postId)
                        .ExecuteCommandAsync();
                    await db.Updateable<BlogPost>().SetColumns(x => x.FavoriteCount == x.FavoriteCount - 1).Where(x => x.Id == postId).ExecuteCommandAsync();
                    active = false;
                }
                else
                {
                    await db.Insertable(new BlogFavorite { PostId = postId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                    await db.Updateable<BlogPost>().SetColumns(x => x.FavoriteCount == x.FavoriteCount + 1).Where(x => x.Id == postId).ExecuteCommandAsync();
                    active = true;
                }
            }

            var post = await db.Queryable<BlogPost>().Where(x => x.Id == postId)
                .Select(x => new { x.LikeCount, x.FavoriteCount }).FirstAsync();
            await unitOfWork.CommitAsync();
            return new ToggleBlogResultDto { Active = active, Count = like ? post.LikeCount : post.FavoriteCount };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task DeletePostDataAsync(Guid postId, Guid userId)
    {
        var commentIds = await db.Queryable<BlogComment>()
            .Where(x => x.PostId == postId)
            .Select(x => x.Id)
            .ToListAsync();
        await unitOfWork.BeginAsync();
        try
        {
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.BlogComment, commentIds);
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Blog && x.ContentId == postId)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Blog, postId);
            if (commentIds.Count > 0)
            {
                await db.Deleteable<BlogCommentLike>().Where(x => commentIds.Contains(x.CommentId)).ExecuteCommandAsync();
            }
            await db.Deleteable<BlogComment>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await db.Deleteable<BlogPostTag>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.BlogPost, postId, Array.Empty<Guid>(), userId);
            await db.Deleteable<BlogLike>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await db.Deleteable<BlogFavorite>().Where(x => x.PostId == postId).ExecuteCommandAsync();
            await db.Deleteable<ContentFavoriteFolderItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Blog && x.ContentId == postId)
                .ExecuteCommandAsync();
            await storageService.RemoveRelationsAsync(StorageBizTypes.BlogCover, postId);
            await db.Deleteable<BlogPost>().Where(x => x.Id == postId).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task SyncRecommendItemAsync(Guid postId, Guid authorId, bool enabled, DateTime now)
    {
        var post = await db.Queryable<BlogPost>()
            .Where(x => x.Id == postId)
            .FirstAsync();
        if (post == null) return;

        var item = await db.Queryable<RecommendItem>()
            .Where(x => x.ContentType == RecommendContentTypes.Blog && x.ContentId == postId)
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
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Blog, postId);
            return;
        }

        var publishedAt = post.PublishedAt ?? now;
        if (item == null)
        {
            await db.Insertable(new RecommendItem
            {
                Id = IdGenerator.New(),
                ContentType = RecommendContentTypes.Blog,
                ContentId = postId,
                AuthorId = authorId,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                PublishedAt = publishedAt,
                Enabled = true
            }).ExecuteCommandAsync();
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Blog,
                ContentId = postId,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                AuthorId = authorId,
                PublishedAt = publishedAt
            });
            return;
        }

        await db.Updateable<RecommendItem>()
            .SetColumns(x => new RecommendItem
            {
                AuthorId = authorId,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                PublishedAt = publishedAt,
                Enabled = true,
                UpdatedAt = now
            })
            .Where(x => x.Id == item.Id)
            .ExecuteCommandAsync();
        await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
        {
            ContentType = SearchContentTypes.Blog,
            ContentId = postId,
            Title = post.Title,
            Summary = post.Summary,
            Cover = post.Cover,
            AuthorId = authorId,
            PublishedAt = publishedAt
        });
    }

    private async Task FillTagsAsync<T>(List<T> posts) where T : BlogPostDto
    {
        if (posts.Count == 0)
        {
            return;
        }

        var postIds = posts.Select(x => x.Id).ToList();
        var tags = await db.Queryable<BlogPostTag, BlogTag>((pt, tag) => pt.TagId == tag.Id)
            .Where((pt, tag) => postIds.Contains(pt.PostId))
            .Select((pt, tag) => new { pt.PostId, Tag = new BlogTagDto { Id = tag.Id, Name = tag.Name } })
            .ToListAsync();
        var map = tags.GroupBy(x => x.PostId).ToDictionary(x => x.Key, x => x.Select(y => y.Tag).ToList());
        foreach (var post in posts)
        {
            if (map.TryGetValue(post.Id, out var postTags))
            {
                post.Tags = postTags;
            }
        }
    }

    private async Task FillAuthorsAsync<T>(IReadOnlyCollection<T> posts) where T : BlogPostDto
    {
        var authorIds = posts.Select(x => x.AuthorId).Distinct().ToList();
        if (authorIds.Count == 0) return;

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
        foreach (var post in posts)
        {
            if (!map.TryGetValue(post.AuthorId, out var author)) continue;
            post.AuthorName = author.Name;
            post.AuthorAvatar = author.Avatar;
        }
    }

    private Task<List<BlogTagDto>> GetPostTagsAsync(Guid postId) =>
        db.Queryable<BlogPostTag, BlogTag>((pt, tag) => pt.TagId == tag.Id)
            .Where((pt, tag) => pt.PostId == postId)
            .OrderBy((pt, tag) => tag.Sort)
            .Select((pt, tag) => new BlogTagDto { Id = tag.Id, Name = tag.Name })
            .ToListAsync();

    private static List<Guid> GetCommentTreeIds(List<BlogComment> comments, Guid rootId)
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
