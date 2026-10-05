using System.Text.Json;
using Hui.Core.Content;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.System.Mentions;
using Hui.Core.System.Notifications;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using Hui.Core.Video.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Video;

public sealed class VideoService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService,
    MentionService mentionService,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
{
    public Task<List<VideoCategoryDto>> GetCategoriesAsync() => db.Queryable<VideoCategory>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new VideoCategoryDto { Id = x.Id, Name = x.Name, Sort = x.Sort })
        .ToListAsync();

    public async Task<PageResult<VideoDto>> GetListAsync(VideoQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var sort = input.Sort?.Trim().ToLowerInvariant();
        var query = db.Queryable<VideoInfo>()
            .Where(x => x.Status == VideoStatuses.Published)
            .WhereIF(input.CategoryId.HasValue, x => x.CategoryId == input.CategoryId)
            .WhereIF(input.AuthorId.HasValue, x => x.AuthorId == input.AuthorId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!) || x.Description!.Contains(keyword!));

        query = sort switch
        {
            "popular" => query.OrderBy(x => x.PlayCount, OrderByType.Desc).OrderBy(x => x.PublishedAt, OrderByType.Desc),
            "liked" => query.OrderBy(x => x.LikeCount, OrderByType.Desc).OrderBy(x => x.PublishedAt, OrderByType.Desc),
            _ => query.OrderBy(x => x.PublishedAt, OrderByType.Desc).OrderBy(x => x.CreatedAt, OrderByType.Desc)
        };

        RefAsync<int> total = 0;
        var items = await query.Select(ToDtoExpression()).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillAuthorsAsync(items);
        return new PageResult<VideoDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<VideoDto>> GetMineAsync(VideoMineQuery input, Guid userId)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<VideoInfo>()
            .Where(x => x.AuthorId == userId)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!))
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var items = await query.Select(ToDtoExpression()).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillAuthorsAsync(items);
        return new PageResult<VideoDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<VideoFavoriteDto>> GetFavoritesAsync(PageRequest input, Guid userId)
    {
        var query = db.Queryable<VideoFavorite>()
            .InnerJoin<VideoInfo>((favorite, video) => favorite.VideoId == video.Id)
            .Where((favorite, video) => favorite.UserId == userId && video.Status == VideoStatuses.Published)
            .OrderBy((favorite, video) => favorite.CreatedAt, OrderByType.Desc)
            .Select((favorite, video) => new VideoFavoriteDto
            {
                Id = video.Id,
                Title = video.Title,
                Cover = video.Cover,
                DurationSeconds = video.DurationSeconds,
                AuthorId = video.AuthorId,
                CategoryId = video.CategoryId,
                PublishedAt = video.PublishedAt,
                PlayCount = video.PlayCount,
                DanmakuCount = video.DanmakuCount,
                LikeCount = video.LikeCount,
                FavoriteCount = video.FavoriteCount,
                Status = video.Status,
                FavoriteAt = favorite.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillAuthorsAsync(items);
        return new PageResult<VideoFavoriteDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<VideoDetailDto?> GetAsync(Guid id, Guid? userId)
    {
        var query = db.Queryable<VideoInfo>().Where(x => x.Id == id);
        if (userId.HasValue)
        {
            var uid = userId.Value;
            query = query.Where(x => x.Status == VideoStatuses.Published || x.AuthorId == uid);
        }
        else
        {
            query = query.Where(x => x.Status == VideoStatuses.Published);
        }

        var item = await query
            .Select(x => new VideoDetailDto
            {
                Id = x.Id,
                Title = x.Title,
                Cover = x.Cover,
                DurationSeconds = x.DurationSeconds,
                AuthorId = x.AuthorId,
                CategoryId = x.CategoryId,
                PublishedAt = x.PublishedAt,
                PlayCount = x.PlayCount,
                DanmakuCount = x.DanmakuCount,
                LikeCount = x.LikeCount,
                FavoriteCount = x.FavoriteCount,
                Status = x.Status,
                Description = x.Description,
                VideoUrl = x.VideoUrl,
                DanmakuEnabled = x.DanmakuEnabled,
                Liked = false,
                Favorited = false
            }).FirstAsync();
        if (item == null) return null;
        var tags = await db.Queryable<VideoInfo>().Where(x => x.Id == id).Select(x => x.Tags).FirstAsync();
        item.Tags = DeserializeTags(tags);
        var boundTopics = await topicBindingService.GetTopicsAsync(TopicBindingTargetTypes.Video, id, userId);
        item.TopicIds = boundTopics.Select(x => x.Id).ToList();
        item.Topics = boundTopics.Select(x => new TopicBriefDto { Id = x.Id, Name = x.Name, Code = x.Code }).ToList();
        if (userId.HasValue)
        {
            var uid = userId.Value;
            item.Liked = await db.Queryable<VideoLike>().AnyAsync(l => l.VideoId == id && l.UserId == uid);
            item.Favorited = await db.Queryable<VideoFavorite>().AnyAsync(f => f.VideoId == id && f.UserId == uid);
            item.ProgressSeconds = await db.Queryable<VideoPlayProgress>()
                .Where(x => x.UserId == uid && x.VideoId == id)
                .Select(x => (int?)x.Seconds)
                .FirstAsync();
        }
        await FillAuthorsAsync([item]);
        return item;
    }

    public async Task<Guid> SaveAsync(SaveVideoInput input, Guid userId)
    {
        var title = input.Title.Trim();
        var videoUrl = input.VideoUrl.Trim();
        if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(videoUrl))
            throw new UserFriendlyException("标题和视频地址不能为空。");
        if (input.DurationSeconds < 0) throw new UserFriendlyException("视频时长不能小于 0。");
        if (input.Status is not (VideoStatuses.Draft or VideoStatuses.Published))
            throw new UserFriendlyException("视频状态无效。");
        if (input.CategoryId.HasValue &&
            !await db.Queryable<VideoCategory>().AnyAsync(x => x.Id == input.CategoryId.Value && x.Enabled))
            throw new UserFriendlyException("视频分类不存在或已停用。");

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<VideoInfo>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("视频不存在。");
        if (current != null && current.AuthorId != userId) throw new AbpAuthorizationException("只能编辑自己的视频。");

        var publishedAt = input.Status == VideoStatuses.Published
            ? current?.PublishedAt ?? now
            : current?.PublishedAt;
        var tagsJson = JsonSerializer.Serialize(input.Tags.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct().Take(20));
        var fileIds = new List<Guid>();
        if (StorageService.TryGetFileIdFromContentUrl(videoUrl, out var videoFileId)) fileIds.Add(videoFileId);
        if (StorageService.TryGetFileIdFromContentUrl(input.Cover, out var coverFileId)) fileIds.Add(coverFileId);

        await unitOfWork.BeginAsync();
        try
        {
            if (current == null)
            {
                await db.Insertable(new VideoInfo
                {
                    Id = id,
                    AuthorId = userId,
                    CategoryId = input.CategoryId,
                    Title = title,
                    Description = NormalizeOptional(input.Description),
                    Cover = NormalizeOptional(input.Cover),
                    VideoUrl = videoUrl,
                    DurationSeconds = input.DurationSeconds,
                    Tags = tagsJson,
                    Status = input.Status,
                    DanmakuEnabled = input.DanmakuEnabled,
                    PublishedAt = publishedAt,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<VideoInfo>()
                    .SetColumns(x => new VideoInfo
                    {
                        CategoryId = input.CategoryId,
                        Title = title,
                        Description = NormalizeOptional(input.Description),
                        Cover = NormalizeOptional(input.Cover),
                        VideoUrl = videoUrl,
                        DurationSeconds = input.DurationSeconds,
                        Tags = tagsJson,
                        Status = input.Status,
                        DanmakuEnabled = input.DanmakuEnabled,
                        PublishedAt = publishedAt,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.Video, id, input.TopicIds, userId);
            await storageService.SyncRelationsAsync("video", id, fileIds, userId);
            await SyncRecommendItemAsync(
                id,
                userId,
                input.Status == VideoStatuses.Published,
                publishedAt ?? now,
                title,
                NormalizeOptional(input.Description),
                NormalizeOptional(input.Cover),
                now);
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
        var video = await GetOwnedVideoAsync(id, userId);
        var commentIds = await db.Queryable<VideoComment>().Where(x => x.VideoId == id).Select(x => x.Id).ToListAsync();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Video && x.ContentId == id)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Video, id);
            if (commentIds.Count > 0)
                await db.Deleteable<VideoCommentLike>().Where(x => commentIds.Contains(x.CommentId)).ExecuteCommandAsync();
            await db.Deleteable<VideoComment>().Where(x => x.VideoId == id).ExecuteCommandAsync();
            await db.Deleteable<VideoDanmaku>().Where(x => x.VideoId == id).ExecuteCommandAsync();
            await db.Deleteable<VideoLike>().Where(x => x.VideoId == id).ExecuteCommandAsync();
            await db.Deleteable<VideoFavorite>().Where(x => x.VideoId == id).ExecuteCommandAsync();
            await db.Deleteable<VideoPlayProgress>().Where(x => x.VideoId == id).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.Video, id, Array.Empty<Guid>(), userId);
            await db.Deleteable<VideoInfo>().Where(x => x.Id == video.Id).ExecuteCommandAsync();
            await storageService.RemoveRelationsAsync("video", id);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task AddPlayAsync(Guid id)
    {
        await db.Updateable<VideoInfo>()
            .SetColumns(x => x.PlayCount == x.PlayCount + 1)
            .Where(x => x.Id == id && x.Status == VideoStatuses.Published)
            .ExecuteCommandAsync();
    }

    public async Task SaveProgressAsync(Guid id, SaveVideoProgressInput input, Guid userId)
    {
        var video = await db.Queryable<VideoInfo>()
            .Where(x => x.Id == id && x.Status == VideoStatuses.Published)
            .Select(x => new { x.Id, x.DurationSeconds })
            .FirstAsync();
        if (video == null) throw new UserFriendlyException("视频不存在或未发布。");

        var duration = input.DurationSeconds > 0 ? input.DurationSeconds : video.DurationSeconds;
        var seconds = duration > 0 ? Math.Min(input.Seconds, duration) : input.Seconds;
        await db.Storageable(new VideoPlayProgress
        {
            UserId = userId,
            VideoId = id,
            Seconds = seconds,
            DurationSeconds = duration,
            UpdatedAt = DateTime.UtcNow
        }).WhereColumns(x => new { x.UserId, x.VideoId }).ExecuteCommandAsync();
    }

    public Task<ToggleVideoResultDto> ToggleLikeAsync(Guid id, Guid userId) => ToggleVideoRelationAsync<VideoLike>(id, userId, true);
    public Task<ToggleVideoResultDto> ToggleFavoriteAsync(Guid id, Guid userId) => ToggleVideoRelationAsync<VideoFavorite>(id, userId, false);

    private async Task SyncRecommendItemAsync(
        Guid videoId,
        Guid authorId,
        bool enabled,
        DateTime publishedAt,
        string title,
        string? summary,
        string? cover,
        DateTime now)
    {
        var item = await db.Queryable<RecommendItem>()
            .Where(x => x.ContentType == RecommendContentTypes.Video && x.ContentId == videoId)
            .FirstAsync();
        if (item == null)
        {
            await db.Insertable(new RecommendItem
            {
                Id = IdGenerator.New(),
                ContentType = RecommendContentTypes.Video,
                ContentId = videoId,
                AuthorId = authorId,
                Title = title,
                Summary = summary,
                Cover = cover,
                PublishedAt = publishedAt,
                Enabled = enabled
            }).ExecuteCommandAsync();
            if (enabled)
            {
                await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
                {
                    ContentType = SearchContentTypes.Video,
                    ContentId = videoId,
                    Title = title,
                    Summary = summary,
                    Cover = cover,
                    AuthorId = authorId,
                    PublishedAt = publishedAt
                });
            }
            else
            {
                await searchIndexWriter.RemoveAsync(SearchContentTypes.Video, videoId);
            }
            return;
        }

        await db.Updateable<RecommendItem>()
            .SetColumns(x => new RecommendItem
            {
                AuthorId = authorId,
                Title = title,
                Summary = summary,
                Cover = cover,
                PublishedAt = publishedAt,
                Enabled = enabled,
                UpdatedAt = now
            })
            .Where(x => x.Id == item.Id)
            .ExecuteCommandAsync();
        if (enabled)
        {
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Video,
                ContentId = videoId,
                Title = title,
                Summary = summary,
                Cover = cover,
                AuthorId = authorId,
                PublishedAt = publishedAt
            });
        }
        else
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Video, videoId);
        }
    }

    public async Task<PageResult<VideoCommentDto>> GetCommentsAsync(Guid videoId, VideoCommentQuery input, Guid? userId)
    {
        var video = await db.Queryable<VideoInfo>().Where(x => x.Id == videoId && x.Status == VideoStatuses.Published).FirstAsync();
        if (video == null) throw new UserFriendlyException("视频不存在或未发布。");
        var query = db.Queryable<VideoComment>()
            .Where(x => x.VideoId == videoId && !x.Hidden)
            .OrderBy(x => x.IsTop, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt)
            .OrderBy(x => x.Id)
            .Select(x => new VideoCommentDto
            {
                Id = x.Id,
                VideoId = x.VideoId,
                UserId = x.UserId,
                ParentId = x.ParentId,
                ReplyUserId = x.ReplyUserId,
                Content = x.Content,
                LikeCount = x.LikeCount,
                Liked = false,
                IsAuthor = x.UserId == video.AuthorId,
                IsTop = x.IsTop,
                CreatedAt = x.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0)
        {
            if (userId.HasValue)
            {
                var commentIds = items.Select(x => x.Id).ToList();
                var likedList = await db.Queryable<VideoCommentLike>()
                    .Where(l => commentIds.Contains(l.CommentId) && l.UserId == userId.Value)
                    .Select(l => l.CommentId)
                    .ToListAsync();
                var likedSet = new HashSet<Guid>(likedList);
                foreach (var item in items)
                {
                    if (likedSet.Contains(item.Id))
                    {
                        item.Liked = true;
                    }
                }
            }
            await FillCommentAuthorsAsync(items);
            var mentionMap = await mentionService.GetBySourcesAsync(
                MentionSourceTypes.VideoComment,
                items.Select(x => x.Id).ToList());
            foreach (var item in items)
                item.Mentions = mentionMap.GetValueOrDefault(item.Id) ?? [];
        }
        return new PageResult<VideoCommentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<VideoCommentDto> AddCommentAsync(Guid videoId, AddVideoCommentInput input, Guid userId)
    {
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(content)) throw new UserFriendlyException("评论内容不能为空。");
        var video = await db.Queryable<VideoInfo>().Where(x => x.Id == videoId && x.Status == VideoStatuses.Published).FirstAsync();
        if (video == null) throw new UserFriendlyException("视频不存在或未发布。");

        Guid? parentId = null;
        Guid? replyUserId = null;
        if (input.ParentId.HasValue)
        {
            var parent = await db.Queryable<VideoComment>().Where(x => x.Id == input.ParentId.Value && x.VideoId == videoId).FirstAsync();
            if (parent == null) throw new UserFriendlyException("回复的评论不存在。");
            parentId = parent.ParentId ?? parent.Id;
            replyUserId = parent.UserId;
        }

        var row = new VideoComment
        {
            Id = IdGenerator.New(), VideoId = videoId, UserId = userId, ParentId = parentId,
            ReplyUserId = replyUserId, Content = content, CreatedAt = DateTime.UtcNow
        };
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(row).ExecuteCommandAsync();
            await mentionService.ReplaceAsync(
                MentionSourceTypes.VideoComment,
                row.Id,
                NotificationBizTypes.Video,
                videoId,
                userId,
                content,
                input.Mentions,
                "有人在视频评论中 @ 了你");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        var result = new VideoCommentDto
        {
            Id = row.Id, VideoId = row.VideoId, UserId = row.UserId, ParentId = row.ParentId,
            ReplyUserId = row.ReplyUserId, Content = row.Content, IsAuthor = userId == video.AuthorId, CreatedAt = row.CreatedAt,
            Mentions = (await mentionService.GetBySourcesAsync(MentionSourceTypes.VideoComment, [row.Id])).GetValueOrDefault(row.Id) ?? []
        };
        await FillCommentAuthorsAsync([result]);
        return result;
    }

    public async Task DeleteCommentAsync(Guid commentId, Guid userId)
    {
        var row = await db.Queryable<VideoComment>().Where(x => x.Id == commentId).FirstAsync();
        if (row == null) return;
        if (row.UserId != userId) throw new AbpAuthorizationException("只能删除自己的评论。");
        var ids = await db.Queryable<VideoComment>()
            .Where(x => x.Id == commentId || x.ParentId == commentId)
            .Select(x => x.Id).ToListAsync();
        await unitOfWork.BeginAsync();
        try
        {
            await mentionService.DeleteBySourcesAsync(MentionSourceTypes.VideoComment, ids);
            await db.Deleteable<VideoCommentLike>().Where(x => ids.Contains(x.CommentId)).ExecuteCommandAsync();
            await db.Deleteable<VideoComment>().Where(x => ids.Contains(x.Id)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<ToggleVideoResultDto> ToggleCommentLikeAsync(Guid commentId, Guid userId)
    {
        var comment = await db.Queryable<VideoComment>().Where(x => x.Id == commentId).FirstAsync();
        if (comment == null) throw new UserFriendlyException("评论不存在。");
        var active = !await db.Queryable<VideoCommentLike>().AnyAsync(x => x.CommentId == commentId && x.UserId == userId);
        await unitOfWork.BeginAsync();
        try
        {
            if (active)
            {
                await db.Insertable(new VideoCommentLike { CommentId = commentId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                await db.Updateable<VideoComment>().SetColumns(x => x.LikeCount == x.LikeCount + 1).Where(x => x.Id == commentId).ExecuteCommandAsync();
            }
            else
            {
                await db.Deleteable<VideoCommentLike>().Where(x => x.CommentId == commentId && x.UserId == userId).ExecuteCommandAsync();
                await db.Updateable<VideoComment>().SetColumns(x => x.LikeCount == x.LikeCount - 1).Where(x => x.Id == commentId && x.LikeCount > 0).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
        var count = await db.Queryable<VideoComment>().Where(x => x.Id == commentId).Select(x => x.LikeCount).FirstAsync();
        return new ToggleVideoResultDto { Active = active, Count = count };
    }

    public async Task SetCommentTopAsync(Guid commentId, SetVideoCommentTopInput input, Guid userId)
    {
        var row = await db.Queryable<VideoComment>().Where(x => x.Id == commentId).FirstAsync();
        if (row == null) throw new UserFriendlyException("评论不存在。");
        var video = await GetOwnedVideoAsync(row.VideoId, userId);
        await db.Updateable<VideoComment>()
            .SetColumns(x => x.IsTop == input.IsTop)
            .Where(x => x.Id == commentId && x.VideoId == video.Id)
            .ExecuteCommandAsync();
    }

    public async Task<List<VideoDanmakuDto>> GetDanmakuAsync(Guid videoId)
    {
        var enabled = await db.Queryable<VideoInfo>()
            .Where(x => x.Id == videoId && x.Status == VideoStatuses.Published)
            .Select(x => x.DanmakuEnabled).FirstAsync();
        if (!enabled) return [];
        return await db.Queryable<VideoDanmaku>()
            .Where(x => x.VideoId == videoId && x.Enabled)
            .OrderBy(x => x.TimeSec)
            .OrderBy(x => x.CreatedAt)
            .Select(x => new VideoDanmakuDto
            {
                Id = x.Id, VideoId = x.VideoId, UserId = x.UserId, TimeSec = x.TimeSec,
                Content = x.Content, Color = x.Color, Mode = x.Mode, CreatedAt = x.CreatedAt
            }).ToListAsync();
    }

    public async Task<VideoDanmakuDto> AddDanmakuAsync(Guid videoId, AddVideoDanmakuInput input, Guid userId)
    {
        var video = await db.Queryable<VideoInfo>().Where(x => x.Id == videoId && x.Status == VideoStatuses.Published).FirstAsync();
        if (video == null) throw new UserFriendlyException("视频不存在或未发布。");
        if (!video.DanmakuEnabled) throw new UserFriendlyException("该视频已关闭弹幕。");
        if (input.TimeSec < 0 || (video.DurationSeconds > 0 && input.TimeSec > video.DurationSeconds))
            throw new UserFriendlyException("弹幕时间点无效。");
        var content = input.Content.Trim();
        if (string.IsNullOrWhiteSpace(content)) throw new UserFriendlyException("弹幕内容不能为空。");
        if (input.Mode is < 0 or > 2) throw new UserFriendlyException("弹幕模式无效。");
        var color = NormalizeColor(input.Color);
        var row = new VideoDanmaku
        {
            Id = IdGenerator.New(), VideoId = videoId, UserId = userId, TimeSec = input.TimeSec,
            Content = content, Color = color, Mode = input.Mode, Enabled = true, CreatedAt = DateTime.UtcNow
        };
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(row).ExecuteCommandAsync();
            await db.Updateable<VideoInfo>().SetColumns(x => x.DanmakuCount == x.DanmakuCount + 1).Where(x => x.Id == videoId).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
        return new VideoDanmakuDto
        {
            Id = row.Id, VideoId = row.VideoId, UserId = row.UserId, TimeSec = row.TimeSec,
            Content = row.Content, Color = row.Color, Mode = row.Mode, CreatedAt = row.CreatedAt
        };
    }

    public async Task DeleteDanmakuAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<VideoDanmaku>().Where(x => x.Id == id).FirstAsync();
        if (row == null) return;
        if (row.UserId != userId) throw new AbpAuthorizationException("只能删除自己的弹幕。");
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<VideoDanmaku>().Where(x => x.Id == id).ExecuteCommandAsync();
            await db.Updateable<VideoInfo>().SetColumns(x => x.DanmakuCount == x.DanmakuCount - 1).Where(x => x.Id == row.VideoId && x.DanmakuCount > 0).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task SetDanmakuEnabledAsync(Guid id, bool enabled, Guid userId)
    {
        await GetOwnedVideoAsync(id, userId);
        await db.Updateable<VideoInfo>()
            .SetColumns(x => new VideoInfo { DanmakuEnabled = enabled, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == id).ExecuteCommandAsync();
    }

    private async Task<ToggleVideoResultDto> ToggleVideoRelationAsync<TRelation>(Guid id, Guid userId, bool like)
        where TRelation : class, new()
    {
        if (!await db.Queryable<VideoInfo>().AnyAsync(x => x.Id == id && x.Status == VideoStatuses.Published))
            throw new UserFriendlyException("视频不存在或未发布。");
        var active = like
            ? !await db.Queryable<VideoLike>().AnyAsync(x => x.VideoId == id && x.UserId == userId)
            : !await db.Queryable<VideoFavorite>().AnyAsync(x => x.VideoId == id && x.UserId == userId);
        await unitOfWork.BeginAsync();
        try
        {
            if (like)
            {
                if (active) await db.Insertable(new VideoLike { VideoId = id, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                else await db.Deleteable<VideoLike>().Where(x => x.VideoId == id && x.UserId == userId).ExecuteCommandAsync();
                await db.Updateable<VideoInfo>()
                    .SetColumns(x => active ? x.LikeCount == x.LikeCount + 1 : x.LikeCount == x.LikeCount - 1)
                    .Where(x => x.Id == id && (active || x.LikeCount > 0)).ExecuteCommandAsync();
            }
            else
            {
                if (active) await db.Insertable(new VideoFavorite { VideoId = id, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                else
                {
                    await db.Deleteable<VideoFavorite>().Where(x => x.VideoId == id && x.UserId == userId).ExecuteCommandAsync();
                    await db.Deleteable<ContentFavoriteFolderItem>()
                        .Where(x => x.UserId == userId && x.ContentType == RecommendContentTypes.Video && x.ContentId == id)
                        .ExecuteCommandAsync();
                }
                await db.Updateable<VideoInfo>()
                    .SetColumns(x => active ? x.FavoriteCount == x.FavoriteCount + 1 : x.FavoriteCount == x.FavoriteCount - 1)
                    .Where(x => x.Id == id && (active || x.FavoriteCount > 0)).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
        var count = like
            ? await db.Queryable<VideoInfo>().Where(x => x.Id == id).Select(x => x.LikeCount).FirstAsync()
            : await db.Queryable<VideoInfo>().Where(x => x.Id == id).Select(x => x.FavoriteCount).FirstAsync();
        return new ToggleVideoResultDto { Active = active, Count = count };
    }

    private async Task<VideoInfo> GetOwnedVideoAsync(Guid id, Guid userId)
    {
        var row = await db.Queryable<VideoInfo>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("视频不存在。");
        if (row.AuthorId != userId) throw new AbpAuthorizationException("只能操作自己的视频。");
        return row;
    }

    private async Task FillAuthorsAsync<T>(IReadOnlyCollection<T> videos) where T : VideoDto
    {
        var authorIds = videos.Select(x => x.AuthorId).Distinct().ToList();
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
        foreach (var video in videos)
        {
            if (!map.TryGetValue(video.AuthorId, out var author)) continue;
            video.AuthorName = author.Name;
            video.AuthorAvatar = author.Avatar;
        }
    }

    private async Task FillCommentAuthorsAsync(IReadOnlyCollection<VideoCommentDto> comments)
    {
        var userIds = comments
            .SelectMany(x => new[] { (Guid?)x.UserId, x.ReplyUserId })
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .Distinct()
            .ToList();
        if (userIds.Count == 0) return;

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new
            {
                user.Id,
                Name = info.Nickname ?? info.Name ?? user.Account,
                Avatar = info.Avatar
            })
            .ToListAsync();
        var map = users.ToDictionary(x => x.Id);
        foreach (var comment in comments)
        {
            if (map.TryGetValue(comment.UserId, out var author))
            {
                comment.AuthorName = author.Name;
                comment.AuthorAvatar = author.Avatar;
            }
            if (comment.ReplyUserId.HasValue && map.TryGetValue(comment.ReplyUserId.Value, out var replyUser))
                comment.ReplyUserName = replyUser.Name;
        }
    }

    private static global::System.Linq.Expressions.Expression<Func<VideoInfo, VideoDto>> ToDtoExpression() => x => new VideoDto
    {
        Id = x.Id, Title = x.Title, Cover = x.Cover, DurationSeconds = x.DurationSeconds,
        AuthorId = x.AuthorId, CategoryId = x.CategoryId, PublishedAt = x.PublishedAt,
        PlayCount = x.PlayCount, DanmakuCount = x.DanmakuCount, LikeCount = x.LikeCount,
        FavoriteCount = x.FavoriteCount, Status = x.Status
    };

    private static List<string> DeserializeTags(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch { return []; }
    }

    private static string NormalizeColor(string? color)
    {
        var value = string.IsNullOrWhiteSpace(color) ? "#ffffff" : color.Trim().ToLowerInvariant();
        if (value.Length != 7 || value[0] != '#' || !value[1..].All(Uri.IsHexDigit))
            throw new UserFriendlyException("弹幕颜色格式无效。");
        return value;
    }

    private static string? NormalizeOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
