using Hui.Core;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using Hui.Core.Video.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Video.Admin;

public sealed class VideoAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
{
    public Task<List<VideoCategoryAdminDto>> GetCategoriesAsync() => db.Queryable<VideoCategory>()
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new VideoCategoryAdminDto { Id = x.Id, Name = x.Name, Sort = x.Sort, Enabled = x.Enabled })
        .ToListAsync();

    public async Task<Guid> SaveCategoryAsync(SaveVideoCategoryInput input)
    {
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name)) throw new UserFriendlyException("视频分类名称不能为空。");
        if (name.Length > 80) throw new UserFriendlyException("视频分类名称不能超过 80 个字符。");
        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<VideoCategory>().AnyAsync(x => x.Id != id && x.Name == name))
            throw new UserFriendlyException("视频分类名称已存在。");
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            await db.Insertable(new VideoCategory { Id = id, Name = name, Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now })
                .ExecuteCommandAsync();
            return id;
        }
        var affected = await db.Updateable<VideoCategory>()
            .SetColumns(x => new VideoCategory { Name = name, Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("视频分类不存在。");
        return id;
    }

    public async Task DeleteCategoryAsync(Guid id)
    {
        if (await db.Queryable<VideoInfo>().AnyAsync(x => x.CategoryId == id))
            throw new UserFriendlyException("视频分类正在使用，不能删除。");
        await db.Deleteable<VideoCategory>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<VideoAdminDto>> GetVideosAsync(VideoAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = ParseVideoStatus(input.Status);
        var query = db.Queryable<VideoInfo, SUser, SUserInfo>((video, user, info) => new object[]
            {
                JoinType.Inner, video.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (video, user, info) =>
                video.Title.Contains(keyword!) || user.Account.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .WhereIF(status.HasValue, (video, user, info) => video.Status == status)
            .WhereIF(input.CategoryId.HasValue, (video, user, info) => video.CategoryId == input.CategoryId)
            .OrderBy((video, user, info) => video.CreatedAt, OrderByType.Desc)
            .Select((video, user, info) => new VideoAdminDto
            {
                Id = video.Id,
                Title = video.Title,
                Cover = video.Cover,
                AuthorId = video.AuthorId,
                AuthorName = info.Nickname ?? info.Name ?? user.Account,
                CategoryId = video.CategoryId,
                DurationSeconds = video.DurationSeconds,
                PlayCount = video.PlayCount,
                LikeCount = video.LikeCount,
                CommentCount = SqlFunc.Subqueryable<VideoComment>().Where(c => c.VideoId == video.Id).Count(),
                DanmakuCount = video.DanmakuCount,
                Status = video.Status == VideoStatuses.Published ? "published" : video.Status == VideoStatuses.Hidden ? "offline" : "draft",
                PublishedAt = video.PublishedAt,
                CreatedAt = video.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminAuthorNamesAsync(items, x => x.AuthorId, (x, name) => x.AuthorName = name);
        return new PageResult<VideoAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task SetVideoStatusAsync(Guid id, string status)
    {
        var parsed = ParseVideoStatus(status) ?? throw new UserFriendlyException("视频状态无效。");
        var now = DateTime.UtcNow;
        var affected = await db.Updateable<VideoInfo>()
            .SetColumns(x => new VideoInfo
            {
                Status = parsed,
                PublishedAt = parsed == VideoStatuses.Published ? (x.PublishedAt ?? now) : x.PublishedAt,
                UpdatedAt = now
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("视频不存在。");

        var video = await db.Queryable<VideoInfo>().Where(x => x.Id == id).FirstAsync();
        var item = await db.Queryable<RecommendItem>()
            .Where(x => x.ContentType == RecommendContentTypes.Video && x.ContentId == id)
            .FirstAsync();
        if (item == null)
        {
            await db.Insertable(new RecommendItem
            {
                Id = IdGenerator.New(),
                ContentType = RecommendContentTypes.Video,
                ContentId = video.Id,
                AuthorId = video.AuthorId,
                Title = video.Title,
                Summary = video.Description,
                Cover = video.Cover,
                PublishedAt = video.PublishedAt ?? video.CreatedAt,
                Enabled = parsed == VideoStatuses.Published
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<RecommendItem>()
                .SetColumns(x => new RecommendItem
                {
                    AuthorId = video.AuthorId,
                    Title = video.Title,
                    Summary = video.Description,
                    Cover = video.Cover,
                    PublishedAt = video.PublishedAt ?? video.CreatedAt,
                    Enabled = parsed == VideoStatuses.Published,
                    UpdatedAt = now
                })
                .Where(x => x.Id == item.Id)
                .ExecuteCommandAsync();
        }

        if (parsed == VideoStatuses.Published)
        {
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Video,
                ContentId = video.Id,
                Title = video.Title,
                Summary = video.Description,
                Cover = video.Cover,
                AuthorId = video.AuthorId,
                PublishedAt = video.PublishedAt ?? video.CreatedAt
            });
        }
        else
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Video, id);
        }
    }

    public async Task DeleteVideoAsync(Guid id)
    {
        if (!await db.Queryable<VideoInfo>().AnyAsync(x => x.Id == id)) return;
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
                TopicBindingTargetTypes.Video, id, Array.Empty<Guid>(), Guid.Empty);
            await db.Deleteable<VideoInfo>().Where(x => x.Id == id).ExecuteCommandAsync();
            await storageService.RemoveRelationsAsync("video", id);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<VideoCommentAdminDto>> GetCommentsAsync(VideoCommentAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var hidden = ParseCommentHidden(input.Status);
        var query = db.Queryable<VideoComment, VideoInfo, SUser, SUserInfo>((comment, video, user, info) => new object[]
            {
                JoinType.Inner, comment.VideoId == video.Id,
                JoinType.Inner, comment.UserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.VideoId.HasValue, (comment, video, user, info) => comment.VideoId == input.VideoId)
            .WhereIF(hidden.HasValue, (comment, video, user, info) => comment.Hidden == hidden)
            .WhereIF(input.OnlyTop == true, (comment, video, user, info) => comment.IsTop)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (comment, video, user, info) =>
                comment.Content.Contains(keyword!) || user.Account.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((comment, video, user, info) => comment.CreatedAt, OrderByType.Desc)
            .Select((comment, video, user, info) => new VideoCommentAdminDto
            {
                Id = comment.Id,
                VideoId = comment.VideoId,
                VideoTitle = video.Title,
                AuthorId = comment.UserId,
                AuthorName = info.Nickname ?? info.Name ?? user.Account,
                AuthorAvatar = info.Avatar,
                Content = comment.Content,
                LikeCount = comment.LikeCount,
                ReplyCount = SqlFunc.Subqueryable<VideoComment>().Where(c => c.ParentId == comment.Id).Count(),
                IsTop = comment.IsTop,
                Status = comment.Hidden ? "hidden" : "normal",
                CreatedAt = comment.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminAuthorNamesAsync(items, x => x.AuthorId, (x, name) => x.AuthorName = name);
        return new PageResult<VideoCommentAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task SetCommentTopAsync(Guid id, bool isTop)
    {
        var affected = await db.Updateable<VideoComment>().SetColumns(x => x.IsTop == isTop).Where(x => x.Id == id).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("评论不存在。");
    }

    public async Task SetCommentStatusAsync(Guid id, string status)
    {
        var hidden = ParseCommentHidden(status) ?? throw new UserFriendlyException("评论状态无效。");
        var affected = await db.Updateable<VideoComment>().SetColumns(x => x.Hidden == hidden).Where(x => x.Id == id).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("评论不存在。");
    }

    public async Task DeleteCommentAsync(Guid id)
    {
        var ids = await db.Queryable<VideoComment>().Where(x => x.Id == id || x.ParentId == id).Select(x => x.Id).ToListAsync();
        if (ids.Count == 0) return;
        await unitOfWork.BeginAsync();
        try
        {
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

    public async Task<PageResult<VideoDanmakuAdminDto>> GetDanmakuAsync(VideoDanmakuAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var mode = ParseDanmakuMode(input.Mode);
        var query = db.Queryable<VideoDanmaku, VideoInfo, SUser, SUserInfo>((danmaku, video, user, info) => new object[]
            {
                JoinType.Inner, danmaku.VideoId == video.Id,
                JoinType.Inner, danmaku.UserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.VideoId.HasValue, (danmaku, video, user, info) => danmaku.VideoId == input.VideoId)
            .WhereIF(input.Enabled.HasValue, (danmaku, video, user, info) => danmaku.Enabled == input.Enabled)
            .WhereIF(mode.HasValue, (danmaku, video, user, info) => danmaku.Mode == mode)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (danmaku, video, user, info) =>
                danmaku.Content.Contains(keyword!) || user.Account.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((danmaku, video, user, info) => danmaku.CreatedAt, OrderByType.Desc)
            .Select((danmaku, video, user, info) => new VideoDanmakuAdminDto
            {
                Id = danmaku.Id,
                VideoId = danmaku.VideoId,
                VideoTitle = video.Title,
                AuthorId = danmaku.UserId,
                AuthorName = info.Nickname ?? info.Name ?? user.Account,
                Content = danmaku.Content,
                Time = danmaku.TimeSec,
                Color = danmaku.Color,
                Mode = danmaku.Mode == 1 ? "top" : danmaku.Mode == 2 ? "bottom" : "scroll",
                Enabled = danmaku.Enabled,
                CreatedAt = danmaku.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminAuthorNamesAsync(items, x => x.AuthorId, (x, name) => x.AuthorName = name);
        return new PageResult<VideoDanmakuAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ApplyAdminAuthorNamesAsync<T>(List<T> items, Func<T, Guid> userId, Action<T, string> setName)
    {
        var ids = items.Select(userId).Distinct().ToList();
        if (ids.Count == 0)
            return;

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => ids.Contains(user.Id))
            .Select((user, info) => new { user.Id, user.LoginName, user.Account, info.Name, info.Nickname })
            .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
        {
            if (names.TryGetValue(userId(item), out var name))
                setName(item, name);
        }
    }

    public async Task SetDanmakuEnabledAsync(Guid id, bool enabled)
    {
        var affected = await db.Updateable<VideoDanmaku>().SetColumns(x => x.Enabled == enabled).Where(x => x.Id == id).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("弹幕不存在。");
    }

    public async Task DeleteDanmakuAsync(Guid id)
    {
        var row = await db.Queryable<VideoDanmaku>().Where(x => x.Id == id).FirstAsync();
        if (row == null) return;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<VideoDanmaku>().Where(x => x.Id == id).ExecuteCommandAsync();
            await db.Updateable<VideoInfo>().SetColumns(x => x.DanmakuCount == x.DanmakuCount - 1)
                .Where(x => x.Id == row.VideoId && x.DanmakuCount > 0).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static short? ParseVideoStatus(string? status) => status?.Trim().ToLowerInvariant() switch
    {
        null or "" => null,
        "draft" => VideoStatuses.Draft,
        "published" => VideoStatuses.Published,
        "offline" => VideoStatuses.Hidden,
        _ => null
    };

    private static bool? ParseCommentHidden(string? status) => status?.Trim().ToLowerInvariant() switch
    {
        null or "" => null,
        "normal" => false,
        "hidden" => true,
        _ => null
    };

    private static short? ParseDanmakuMode(string? mode) => mode?.Trim().ToLowerInvariant() switch
    {
        null or "" => null,
        "scroll" => 0,
        "top" => 1,
        "bottom" => 2,
        _ => null
    };
}
