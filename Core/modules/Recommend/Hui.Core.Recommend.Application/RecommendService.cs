using System.Text;
using Hui.Core.Blog;
using Hui.Core.Blog.Entities;
using Hui.Core.Forum.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend.Entities;
using Hui.Core.Social.Entities;
using Hui.Core.Space.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Video;
using Hui.Core.Video.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Recommend;

public sealed class RecommendService(ISqlSugarClient db) : ITransientDependency
{
    private const int CandidateCount = 300;

    public async Task<RecommendFeedDto> GetHomeAsync(string? cursor, int pageSize, Guid? userId)
    {
        pageSize = Math.Clamp(pageSize, 1, 50);
        var offset = DecodeCursor(cursor);
        var now = DateTime.UtcNow;
        var candidates = await db.Queryable<RecommendItem>()
            .Where(x => x.Enabled && x.PublishedAt <= now)
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .Take(CandidateCount)
            .ToListAsync();

        var hidden = new HashSet<(string Type, Guid Id)>();
        var typeInterest = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
        var followingUsers = new HashSet<Guid>();
        if (userId.HasValue)
        {
            var since = now.AddDays(-60);
            var hiddenRows = await db.Queryable<RecommendEvent>()
                .Where(x => x.UserId == userId.Value && x.CreatedAt >= since &&
                    (x.EventType == RecommendEventTypes.Hide || x.EventType == RecommendEventTypes.Report))
                .GroupBy(x => new { x.ContentType, x.ContentId })
                .Select(x => new { x.ContentType, x.ContentId })
                .ToListAsync();
            hidden = hiddenRows.Select(x => (x.ContentType, x.ContentId)).ToHashSet();

            var interestRows = await db.Queryable<RecommendEvent>()
                .Where(x => x.UserId == userId.Value && x.CreatedAt >= since &&
                    x.EventType != RecommendEventTypes.Hide && x.EventType != RecommendEventTypes.Report)
                .GroupBy(x => new { x.ContentType, x.EventType })
                .Select(x => new
                {
                    x.ContentType,
                    x.EventType,
                    Count = SqlFunc.AggregateCount(x.Id)
                })
                .ToListAsync();
            foreach (var item in interestRows)
            {
                var weight = GetEventWeight(item.EventType);
                if (weight <= 0) continue;
                typeInterest[item.ContentType] = typeInterest.GetValueOrDefault(item.ContentType) + weight * item.Count;
            }

            followingUsers = (await db.Queryable<SocialFollow>()
                    .Where(x => x.FollowerUserId == userId.Value)
                    .Select(x => x.FollowingUserId)
                    .ToListAsync())
                .ToHashSet();
        }

        var maxInterest = typeInterest.Count == 0 ? 1m : Math.Max(1m, typeInterest.Values.Max());
        var ranked = candidates
            .Where(x => !hidden.Contains((x.ContentType, x.ContentId)))
            .Select(x => new RankedItem
            {
                Item = x,
                Score = GetScore(x, now, typeInterest, maxInterest, followingUsers),
                Reason = GetReason(x, now, typeInterest, followingUsers)
            })
            .OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.Item.PublishedAt)
            .ToList();

        var diversified = ApplyDiversity(ranked);
        var page = diversified.Skip(offset).Take(pageSize).ToList();
        var nextOffset = offset + page.Count;
        var authorMap = await GetAuthorMapAsync(page.Select(x => x.Item.AuthorId));
        var items = page.Select(x =>
        {
            var author = x.Item.AuthorId.HasValue
                ? authorMap.GetValueOrDefault(x.Item.AuthorId.Value)
                : null;
            return new RecommendItemDto
            {
                ContentType = x.Item.ContentType,
                ContentId = x.Item.ContentId,
                Title = x.Item.Title,
                Summary = x.Item.Summary,
                Cover = x.Item.Cover,
                AuthorId = x.Item.AuthorId,
                AuthorName = author?.Name,
                AuthorAvatar = author?.Avatar,
                PublishedAt = x.Item.PublishedAt,
                Reason = x.Reason
            };
        }).ToList();
        return new RecommendFeedDto
        {
            Items = items,
            NextCursor = nextOffset < diversified.Count ? EncodeCursor(nextOffset) : null
        };
    }

    public async Task<RecommendFeedDto> GetFollowingAsync(string? cursor, int pageSize, Guid userId)
    {
        pageSize = Math.Clamp(pageSize, 1, 50);
        var cursorValue = DecodeFollowingCursor(cursor);
        var now = DateTime.UtcNow;
        var hiddenSince = now.AddDays(-60);
        var query = db.Queryable<RecommendItem>()
            .Where(x => x.Enabled && x.PublishedAt <= now && x.AuthorId != null &&
                (x.ContentType == RecommendContentTypes.Blog ||
                 x.ContentType == RecommendContentTypes.Forum ||
                 x.ContentType == RecommendContentTypes.Space ||
                 x.ContentType == RecommendContentTypes.Video))
            .Where(x => SqlFunc.Subqueryable<SocialFollow>()
                .Where(follow => follow.FollowerUserId == userId && follow.FollowingUserId == x.AuthorId!.Value)
                .Any())
            .Where(x => !SqlFunc.Subqueryable<RecommendEvent>()
                .Where(ev => ev.UserId == userId && ev.ContentType == x.ContentType && ev.ContentId == x.ContentId &&
                    ev.CreatedAt >= hiddenSince &&
                    (ev.EventType == RecommendEventTypes.Hide || ev.EventType == RecommendEventTypes.Report))
                .Any());

        if (cursorValue != null)
        {
            query = query.Where(
                "(published_at, content_type, content_id) < (@publishedAt, @contentType, @contentId)",
                new
                {
                    publishedAt = cursorValue.PublishedAt,
                    contentType = cursorValue.ContentType,
                    contentId = cursorValue.ContentId
                });
        }

        var rows = await query
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .OrderBy(x => x.ContentType, OrderByType.Desc)
            .OrderBy(x => x.ContentId, OrderByType.Desc)
            .Take(pageSize + 1)
            .ToListAsync();
        var hasMore = rows.Count > pageSize;
        if (hasMore) rows.RemoveAt(rows.Count - 1);

        var authorMap = await GetAuthorMapAsync(rows.Select(x => x.AuthorId));
        var items = rows.Select(x =>
        {
            var author = x.AuthorId.HasValue ? authorMap.GetValueOrDefault(x.AuthorId.Value) : null;
            return new RecommendItemDto
            {
                ContentType = x.ContentType,
                ContentId = x.ContentId,
                Title = x.Title,
                Summary = x.Summary,
                Cover = x.Cover,
                AuthorId = x.AuthorId,
                AuthorName = author?.Name,
                AuthorAvatar = author?.Avatar,
                PublishedAt = x.PublishedAt,
                Reason = "来自你关注的作者"
            };
        }).ToList();

        return new RecommendFeedDto
        {
            Items = items,
            NextCursor = hasMore && rows.Count > 0 ? EncodeFollowingCursor(rows[^1]) : null
        };
    }

    public Task<PageResult<UserContentActivityDto>> GetLikesAsync(UserContentActivityQuery input, Guid userId) =>
        GetActivityAsync(input, userId, false);

    public Task<PageResult<UserContentActivityDto>> GetFavoritesAsync(UserContentActivityQuery input, Guid userId) =>
        GetActivityAsync(input, userId, true);

    public Task<UserContentActivityCountDto> GetLikeCountsAsync(Guid userId) => GetActivityCountsAsync(userId, false);

    public Task<UserContentActivityCountDto> GetFavoriteCountsAsync(Guid userId) => GetActivityCountsAsync(userId, true);

    public async Task<UserContentActivityCountDto> GetHistoryCountsAsync(Guid userId)
    {
        var rows = await db.Queryable<RecommendEvent>()
            .Where(x => x.UserId == userId &&
                (x.EventType == RecommendEventTypes.View || x.EventType == RecommendEventTypes.Dwell))
            .GroupBy(x => new { x.ContentType, x.ContentId })
            .Select(x => new ActivityRow { ContentType = x.ContentType, ContentId = x.ContentId })
            .ToListAsync();
        var result = new UserContentActivityCountDto
        {
            TotalCount = rows.Count,
            ByType = rows.GroupBy(x => x.ContentType).ToDictionary(x => x.Key, x => (long)x.Count())
        };
        foreach (var type in new[] { RecommendContentTypes.Blog, RecommendContentTypes.Forum, RecommendContentTypes.Space, RecommendContentTypes.Video })
            result.ByType.TryAdd(type, 0);
        return result;
    }

    public async Task<List<FavoriteFolderDto>> GetFavoriteFoldersAsync(Guid userId)
    {
        var folders = await db.Queryable<ContentFavoriteFolder>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();
        if (folders.Count == 0) return [];

        var folderIds = folders.Select(x => x.Id).ToList();
        var items = await db.Queryable<ContentFavoriteFolderItem>()
            .Where(x => folderIds.Contains(x.FolderId))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToListAsync();
        var contentIds = items.Select(x => x.ContentId).Distinct().ToList();
        var contentMap = contentIds.Count == 0
            ? new Dictionary<(string, Guid), RecommendItem>()
            : (await db.Queryable<RecommendItem>().Where(x => contentIds.Contains(x.ContentId)).ToListAsync())
                .ToDictionary(x => (x.ContentType, x.ContentId));

        return folders.Select(folder =>
        {
            var folderItems = items.Where(x => x.FolderId == folder.Id).ToList();
            var cover = folderItems
                .Select(x => contentMap.GetValueOrDefault((x.ContentType, x.ContentId)))
                .FirstOrDefault(x => x is { Enabled: true } && !string.IsNullOrWhiteSpace(x.Cover))?.Cover;
            return new FavoriteFolderDto
            {
                Id = folder.Id,
                Name = folder.Name,
                Description = folder.Description,
                IsPublic = folder.IsPublic,
                Count = folderItems.Count,
                Cover = cover,
                CreatedAt = folder.CreatedAt,
                UpdatedAt = folder.UpdatedAt
            };
        }).ToList();
    }

    public async Task<Guid> CreateFavoriteFolderAsync(SaveFavoriteFolderInput input, Guid userId)
    {
        var name = NormalizeFolderName(input.Name);
        if (await db.Queryable<ContentFavoriteFolder>().AnyAsync(x => x.UserId == userId && x.Name == name))
            throw new UserFriendlyException("收藏夹名称已存在。");
        var row = new ContentFavoriteFolder
        {
            Id = IdGenerator.New(),
            UserId = userId,
            Name = name,
            Description = NormalizeFolderDescription(input.Description),
            IsPublic = input.IsPublic,
            CreatedAt = DateTime.UtcNow
        };
        await db.Insertable(row).ExecuteCommandAsync();
        return row.Id;
    }

    public async Task UpdateFavoriteFolderAsync(Guid id, SaveFavoriteFolderInput input, Guid userId)
    {
        var name = NormalizeFolderName(input.Name);
        if (!await db.Queryable<ContentFavoriteFolder>().AnyAsync(x => x.Id == id && x.UserId == userId))
            throw new UserFriendlyException("收藏夹不存在。");
        if (await db.Queryable<ContentFavoriteFolder>().AnyAsync(x => x.UserId == userId && x.Id != id && x.Name == name))
            throw new UserFriendlyException("收藏夹名称已存在。");
        await db.Updateable<ContentFavoriteFolder>()
            .SetColumns(x => new ContentFavoriteFolder
            {
                Name = name,
                Description = NormalizeFolderDescription(input.Description),
                IsPublic = input.IsPublic,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id && x.UserId == userId)
            .ExecuteCommandAsync();
    }

    public async Task DeleteFavoriteFolderAsync(Guid id, Guid userId)
    {
        if (!await db.Queryable<ContentFavoriteFolder>().AnyAsync(x => x.Id == id && x.UserId == userId)) return;
        await db.Deleteable<ContentFavoriteFolderItem>().Where(x => x.FolderId == id && x.UserId == userId).ExecuteCommandAsync();
        await db.Deleteable<ContentFavoriteFolder>().Where(x => x.Id == id && x.UserId == userId).ExecuteCommandAsync();
    }

    public async Task<PageResult<UserContentActivityDto>> GetFavoriteFolderItemsAsync(Guid folderId, UserContentActivityQuery input, Guid userId)
    {
        if (!await db.Queryable<ContentFavoriteFolder>().AnyAsync(x => x.Id == folderId && x.UserId == userId))
            throw new UserFriendlyException("收藏夹不存在。");
        var total = await db.Queryable<ContentFavoriteFolderItem>().CountAsync(x => x.FolderId == folderId && x.UserId == userId);
        var rows = await db.Queryable<ContentFavoriteFolderItem>()
            .Where(x => x.FolderId == folderId && x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = x.ContentType, ContentId = x.ContentId, At = x.CreatedAt })
            .ToPageListAsync(input.PageIndex, input.PageSize);
        return new PageResult<UserContentActivityDto>(await FillActivityItemsAsync(rows), total, input.PageIndex, input.PageSize);
    }

    public Task<List<Guid>> GetFavoriteFolderIdsByContentAsync(string contentType, Guid contentId, Guid userId)
    {
        var type = NormalizeFavoriteContentType(contentType);
        return db.Queryable<ContentFavoriteFolderItem, ContentFavoriteFolder>((item, folder) => new object[]
            {
                JoinType.Inner, item.FolderId == folder.Id
            })
            .Where((item, folder) => item.UserId == userId && folder.UserId == userId &&
                item.ContentType == type && item.ContentId == contentId)
            .OrderBy((item, folder) => item.CreatedAt)
            .Select((item, folder) => item.FolderId)
            .ToListAsync();
    }

    public async Task AddFavoriteFolderItemAsync(Guid folderId, AddFavoriteFolderItemInput input, Guid userId)
    {
        var contentType = NormalizeFavoriteContentType(input.ContentType);
        if (input.ContentId == Guid.Empty) throw new UserFriendlyException("内容参数无效。");
        if (!await db.Queryable<ContentFavoriteFolder>().AnyAsync(x => x.Id == folderId && x.UserId == userId))
            throw new UserFriendlyException("收藏夹不存在。");
        if (!await IsFavoritedAsync(contentType, input.ContentId, userId))
            throw new UserFriendlyException("请先收藏该内容。");
        if (await db.Queryable<ContentFavoriteFolderItem>().AnyAsync(x => x.FolderId == folderId && x.ContentType == contentType && x.ContentId == input.ContentId)) return;
        await db.Insertable(new ContentFavoriteFolderItem
        {
            FolderId = folderId,
            ContentType = contentType,
            ContentId = input.ContentId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        await db.Updateable<ContentFavoriteFolder>().SetColumns(x => new ContentFavoriteFolder { UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == folderId).ExecuteCommandAsync();
    }

    public async Task RemoveFavoriteFolderItemAsync(Guid folderId, string contentType, Guid contentId, Guid userId)
    {
        var type = NormalizeFavoriteContentType(contentType);
        await db.Deleteable<ContentFavoriteFolderItem>()
            .Where(x => x.FolderId == folderId && x.UserId == userId && x.ContentType == type && x.ContentId == contentId)
            .ExecuteCommandAsync();
        await db.Updateable<ContentFavoriteFolder>().SetColumns(x => new ContentFavoriteFolder { UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == folderId && x.UserId == userId).ExecuteCommandAsync();
    }

    public async Task<UserReplyCountDto> GetReplyCountsAsync(Guid userId)
    {
        var result = new UserReplyCountDto();
        result.ByType[RecommendContentTypes.Blog] = await db.Queryable<BlogComment>().CountAsync(x => x.UserId == userId);
        result.ByType[RecommendContentTypes.Forum] = await db.Queryable<ForumReply>().CountAsync(x => x.UserId == userId);
        result.ByType[RecommendContentTypes.Space] = await db.Queryable<SpaceComment>().CountAsync(x => x.UserId == userId);
        result.ByType[RecommendContentTypes.Video] = await db.Queryable<VideoComment>().CountAsync(x => x.UserId == userId);
        result.TotalCount = result.ByType.Values.Sum();
        return result;
    }

    public async Task<PageResult<UserReplyDto>> GetRepliesAsync(UserReplyQuery input, Guid userId)
    {
        var type = string.IsNullOrWhiteSpace(input.ContentType) ? null : NormalizeFavoriteContentType(input.ContentType);
        var counts = await GetReplyCountsAsync(userId);
        var total = type == null ? counts.TotalCount : counts.ByType.GetValueOrDefault(type);
        var skip = (input.PageIndex - 1) * input.PageSize;
        if (skip >= total) return new PageResult<UserReplyDto>([], total, input.PageIndex, input.PageSize);
        var limit = skip + input.PageSize;
        var rows = new List<UserReplyRow>();
        if (type is null or RecommendContentTypes.Blog)
            rows.AddRange(await db.Queryable<BlogComment>().Where(x => x.UserId == userId).OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new UserReplyRow { Id = x.Id, ContentType = RecommendContentTypes.Blog, TargetId = x.PostId, Content = x.Content, CreatedAt = x.CreatedAt }).Take(limit).ToListAsync());
        if (type is null or RecommendContentTypes.Forum)
            rows.AddRange(await db.Queryable<ForumReply>().Where(x => x.UserId == userId).OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new UserReplyRow { Id = x.Id, ContentType = RecommendContentTypes.Forum, TargetId = x.TopicId, Content = x.Content, CreatedAt = x.CreatedAt }).Take(limit).ToListAsync());
        if (type is null or RecommendContentTypes.Space)
            rows.AddRange(await db.Queryable<SpaceComment>().Where(x => x.UserId == userId).OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new UserReplyRow { Id = x.Id, ContentType = RecommendContentTypes.Space, TargetId = x.PostId, Content = x.Content, CreatedAt = x.CreatedAt }).Take(limit).ToListAsync());
        if (type is null or RecommendContentTypes.Video)
            rows.AddRange(await db.Queryable<VideoComment>().Where(x => x.UserId == userId).OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new UserReplyRow { Id = x.Id, ContentType = RecommendContentTypes.Video, TargetId = x.VideoId, Content = x.Content, LikeCount = x.LikeCount, CreatedAt = x.CreatedAt }).Take(limit).ToListAsync());
        var page = rows.OrderByDescending(x => x.CreatedAt).Skip(skip).Take(input.PageSize).ToList();
        await FillReplyCountsAsync(page);
        return new PageResult<UserReplyDto>(await FillRepliesAsync(page), total, input.PageIndex, input.PageSize);
    }

    public async Task<UserDraftCountDto> GetDraftCountsAsync(Guid userId)
    {
        var result = new UserDraftCountDto();
        result.ByType[RecommendContentTypes.Blog] = await db.Queryable<BlogPost>()
            .CountAsync(x => x.AuthorId == userId && x.Status == BlogPostStatus.Draft);
        result.ByType[RecommendContentTypes.Video] = await db.Queryable<VideoInfo>()
            .CountAsync(x => x.AuthorId == userId && x.Status == VideoStatuses.Draft);
        result.TotalCount = result.ByType.Values.Sum();
        return result;
    }

    public async Task<PageResult<UserDraftDto>> GetDraftsAsync(UserDraftQuery input, Guid userId)
    {
        var type = string.IsNullOrWhiteSpace(input.ContentType) ? null : NormalizeDraftContentType(input.ContentType);
        var counts = await GetDraftCountsAsync(userId);
        var total = type == null ? counts.TotalCount : counts.ByType.GetValueOrDefault(type);
        var skip = (input.PageIndex - 1) * input.PageSize;
        if (skip >= total) return new PageResult<UserDraftDto>([], total, input.PageIndex, input.PageSize);

        var limit = skip + input.PageSize;
        var rows = new List<UserDraftDto>();
        if (type is null or RecommendContentTypes.Blog)
        {
            rows.AddRange(await db.Queryable<BlogPost>()
                .Where(x => x.AuthorId == userId && x.Status == BlogPostStatus.Draft)
                .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
                .OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new UserDraftDto
                {
                    ContentType = RecommendContentTypes.Blog,
                    ContentId = x.Id,
                    Title = x.Title,
                    Summary = x.Summary,
                    Cover = x.Cover,
                    CreatedAt = x.CreatedAt,
                    UpdatedAt = x.UpdatedAt ?? x.CreatedAt
                })
                .Take(limit)
                .ToListAsync());
        }
        if (type is null or RecommendContentTypes.Video)
        {
            rows.AddRange(await db.Queryable<VideoInfo>()
                .Where(x => x.AuthorId == userId && x.Status == VideoStatuses.Draft)
                .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
                .OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new UserDraftDto
                {
                    ContentType = RecommendContentTypes.Video,
                    ContentId = x.Id,
                    Title = x.Title,
                    Summary = x.Description,
                    Cover = x.Cover,
                    CreatedAt = x.CreatedAt,
                    UpdatedAt = x.UpdatedAt ?? x.CreatedAt
                })
                .Take(limit)
                .ToListAsync());
        }

        var page = rows.OrderByDescending(x => x.UpdatedAt).ThenByDescending(x => x.CreatedAt)
            .Skip(skip).Take(input.PageSize).ToList();
        return new PageResult<UserDraftDto>(page, total, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<UserContentActivityDto>> GetHistoryAsync(UserContentActivityQuery input, Guid userId)
    {
        var type = string.IsNullOrWhiteSpace(input.ContentType) ? null : NormalizeFavoriteContentType(input.ContentType);
        var query = db.Queryable<RecommendEvent>()
            .Where(x => x.UserId == userId &&
                (x.EventType == RecommendEventTypes.View || x.EventType == RecommendEventTypes.Dwell))
            .WhereIF(type != null, x => x.ContentType == type)
            .GroupBy(x => new { x.ContentType, x.ContentId })
            .Select(x => new ActivityRow
            {
                ContentType = x.ContentType,
                ContentId = x.ContentId,
                At = SqlFunc.AggregateMax(x.CreatedAt)
            })
            .MergeTable();

        var total = await query.CountAsync();
        if ((long)(input.PageIndex - 1) * input.PageSize >= total)
            return new PageResult<UserContentActivityDto>([], total, input.PageIndex, input.PageSize);

        var rows = await query
            .OrderBy(x => x.At, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize);
        var items = await FillActivityItemsAsync(rows);
        await FillVideoProgressAsync(items, userId);
        return new PageResult<UserContentActivityDto>(items, total, input.PageIndex, input.PageSize);
    }

    public Task ClearHistoryAsync(Guid userId) => db.Deleteable<RecommendEvent>()
        .Where(x => x.UserId == userId &&
            (x.EventType == RecommendEventTypes.View || x.EventType == RecommendEventTypes.Dwell))
        .ExecuteCommandAsync();

    public Task RemoveHistoryAsync(string contentType, Guid contentId, Guid userId)
    {
        var type = NormalizeFavoriteContentType(contentType);
        return db.Deleteable<RecommendEvent>()
            .Where(x => x.UserId == userId && x.ContentType == type && x.ContentId == contentId &&
                (x.EventType == RecommendEventTypes.View || x.EventType == RecommendEventTypes.Dwell))
            .ExecuteCommandAsync();
    }

    public async Task AddEventsAsync(RecommendEventBatchInput input, Guid userId)
    {
        if (input.Events.Count == 0) return;
        if (input.Events.Count > 200)
        {
            throw new UserFriendlyException("单次最多上报 200 条推荐事件。");
        }

        var now = DateTime.UtcNow;
        var rows = new List<RecommendEvent>(input.Events.Count);
        foreach (var item in input.Events)
        {
            var contentType = item.ContentType.Trim().ToLowerInvariant();
            var eventType = item.EventType.Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(contentType) || item.ContentId == Guid.Empty || !RecommendEventTypes.IsValid(eventType))
            {
                throw new UserFriendlyException("推荐事件参数无效。");
            }
            rows.Add(new RecommendEvent
            {
                Id = IdGenerator.New(),
                UserId = userId,
                ContentType = contentType,
                ContentId = item.ContentId,
                EventType = eventType,
                Value = item.Value,
                CreatedAt = now
            });
        }
        await db.Insertable(rows).ExecuteCommandAsync();
        await RefreshScoresAsync(rows, now);
    }

    public Task HideAsync(string contentType, Guid contentId, Guid userId) => AddEventsAsync(new RecommendEventBatchInput
    {
        Events = [new RecommendEventInput
        {
            ContentType = contentType,
            ContentId = contentId,
            EventType = RecommendEventTypes.Hide
        }]
    }, userId);

    private async Task<PageResult<UserContentActivityDto>> GetActivityAsync(
        UserContentActivityQuery input,
        Guid userId,
        bool favorites)
    {
        var type = string.IsNullOrWhiteSpace(input.ContentType) ? null : NormalizeFavoriteContentType(input.ContentType);
        var counts = await GetActivityCountsAsync(userId, favorites);
        var totalCount = type == null ? counts.TotalCount : counts.ByType.GetValueOrDefault(type);

        var skipLong = (long)(input.PageIndex - 1) * input.PageSize;
        if (skipLong >= totalCount || skipLong > int.MaxValue)
        {
            return new PageResult<UserContentActivityDto>([], totalCount, input.PageIndex, input.PageSize);
        }

        var skip = (int)skipLong;
        var rowLimit = (int)Math.Min(skipLong + input.PageSize, int.MaxValue);
        var rows = favorites
            ? await GetFavoriteRowsAsync(userId, rowLimit, type)
            : await GetLikeRowsAsync(userId, rowLimit, type);
        var pageRows = rows
            .OrderByDescending(x => x.At)
            .Skip(skip)
            .Take(input.PageSize)
            .ToList();
        var items = await FillActivityItemsAsync(pageRows);
        return new PageResult<UserContentActivityDto>(items, totalCount, input.PageIndex, input.PageSize);
    }

    private async Task<UserContentActivityCountDto> GetActivityCountsAsync(Guid userId, bool favorites)
    {
        var result = new UserContentActivityCountDto();
        result.ByType[RecommendContentTypes.Blog] = favorites
            ? await db.Queryable<BlogFavorite>().CountAsync(x => x.UserId == userId)
            : await db.Queryable<BlogLike>().CountAsync(x => x.UserId == userId);
        result.ByType[RecommendContentTypes.Forum] = favorites
            ? await db.Queryable<ForumTopicFavorite>().CountAsync(x => x.UserId == userId)
            : await db.Queryable<ForumTopicLike>().CountAsync(x => x.UserId == userId);
        result.ByType[RecommendContentTypes.Space] = favorites
            ? await db.Queryable<SpaceFavorite>().CountAsync(x => x.UserId == userId)
            : await db.Queryable<SpaceLike>().CountAsync(x => x.UserId == userId);
        result.ByType[RecommendContentTypes.Video] = favorites
            ? await db.Queryable<VideoFavorite>().CountAsync(x => x.UserId == userId)
            : await db.Queryable<VideoLike>().CountAsync(x => x.UserId == userId);
        result.TotalCount = result.ByType.Values.Sum();
        return result;
    }

    private async Task<List<ActivityRow>> GetLikeRowsAsync(Guid userId, int rowLimit, string? contentType)
    {
        var rows = contentType is null or RecommendContentTypes.Blog
            ? await db.Queryable<BlogLike>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Blog, ContentId = x.PostId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync()
            : [];
        if (contentType is null or RecommendContentTypes.Forum) rows.AddRange(await db.Queryable<ForumTopicLike>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Forum, ContentId = x.TopicId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync());
        if (contentType is null or RecommendContentTypes.Space) rows.AddRange(await db.Queryable<SpaceLike>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Space, ContentId = x.PostId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync());
        if (contentType is null or RecommendContentTypes.Video) rows.AddRange(await db.Queryable<VideoLike>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Video, ContentId = x.VideoId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync());
        return rows;
    }

    private async Task<List<ActivityRow>> GetFavoriteRowsAsync(Guid userId, int rowLimit, string? contentType)
    {
        var rows = contentType is null or RecommendContentTypes.Blog
            ? await db.Queryable<BlogFavorite>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Blog, ContentId = x.PostId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync()
            : [];
        if (contentType is null or RecommendContentTypes.Forum) rows.AddRange(await db.Queryable<ForumTopicFavorite>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Forum, ContentId = x.TopicId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync());
        if (contentType is null or RecommendContentTypes.Space) rows.AddRange(await db.Queryable<SpaceFavorite>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Space, ContentId = x.PostId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync());
        if (contentType is null or RecommendContentTypes.Video) rows.AddRange(await db.Queryable<VideoFavorite>()
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ActivityRow { ContentType = RecommendContentTypes.Video, ContentId = x.VideoId, At = x.CreatedAt })
            .Take(rowLimit)
            .ToListAsync());
        return rows;
    }

    private async Task<List<UserContentActivityDto>> FillActivityItemsAsync(List<ActivityRow> rows)
    {
        if (rows.Count == 0) return [];

        var contentIds = rows.Select(x => x.ContentId).Distinct().ToList();
        var contentMap = (await db.Queryable<RecommendItem>()
                .Where(x => contentIds.Contains(x.ContentId))
                .ToListAsync())
            .ToDictionary(x => (x.ContentType, x.ContentId));
        var authorMap = await GetAuthorMapAsync(contentMap.Values.Where(x => x.Enabled).Select(x => x.AuthorId));

        return rows.Select(row =>
        {
            if (!contentMap.TryGetValue((row.ContentType, row.ContentId), out var content) || !content.Enabled)
            {
                return new UserContentActivityDto
                {
                    ContentType = row.ContentType,
                    ContentId = row.ContentId,
                    At = row.At,
                    Available = false
                };
            }

            var author = content.AuthorId.HasValue
                ? authorMap.GetValueOrDefault(content.AuthorId.Value)
                : null;
            return new UserContentActivityDto
            {
                ContentType = row.ContentType,
                ContentId = row.ContentId,
                At = row.At,
                Available = true,
                Title = content.Title,
                Summary = content.Summary,
                Cover = content.Cover,
                AuthorId = content.AuthorId,
                AuthorName = author?.Name,
                AuthorAvatar = author?.Avatar,
                PublishedAt = content.PublishedAt
            };
        }).ToList();
    }

    private async Task FillVideoProgressAsync(IReadOnlyCollection<UserContentActivityDto> items, Guid userId)
    {
        var videoIds = items
            .Where(x => x.ContentType == RecommendContentTypes.Video)
            .Select(x => x.ContentId)
            .Distinct()
            .ToList();
        if (videoIds.Count == 0) return;

        var progresses = await db.Queryable<VideoPlayProgress>()
            .Where(x => x.UserId == userId && videoIds.Contains(x.VideoId))
            .ToListAsync();
        var map = progresses.ToDictionary(x => x.VideoId);
        foreach (var item in items.Where(x => x.ContentType == RecommendContentTypes.Video))
        {
            if (!map.TryGetValue(item.ContentId, out var progress)) continue;
            item.ProgressSeconds = progress.Seconds;
            item.DurationSeconds = progress.DurationSeconds;
        }
    }

    private async Task<bool> IsFavoritedAsync(string contentType, Guid contentId, Guid userId) => contentType switch
    {
        RecommendContentTypes.Blog => await db.Queryable<BlogFavorite>().AnyAsync(x => x.PostId == contentId && x.UserId == userId),
        RecommendContentTypes.Forum => await db.Queryable<ForumTopicFavorite>().AnyAsync(x => x.TopicId == contentId && x.UserId == userId),
        RecommendContentTypes.Space => await db.Queryable<SpaceFavorite>().AnyAsync(x => x.PostId == contentId && x.UserId == userId),
        RecommendContentTypes.Video => await db.Queryable<VideoFavorite>().AnyAsync(x => x.VideoId == contentId && x.UserId == userId),
        _ => false
    };

    private async Task FillReplyCountsAsync(List<UserReplyRow> rows)
    {
        var blogIds = rows.Where(x => x.ContentType == RecommendContentTypes.Blog).Select(x => x.Id).ToList();
        if (blogIds.Count > 0)
        {
            var counts = (await db.Queryable<BlogComment>()
                    .Where(x => x.ParentId.HasValue && blogIds.Contains(x.ParentId.Value))
                    .GroupBy(x => x.ParentId)
                    .Select(x => new { ParentId = x.ParentId, Count = SqlFunc.AggregateCount(x.Id) })
                    .ToListAsync())
                .ToDictionary(x => x.ParentId!.Value, x => x.Count);
            foreach (var row in rows.Where(x => x.ContentType == RecommendContentTypes.Blog)) row.ReplyCount = counts.GetValueOrDefault(row.Id);
        }
        var forumIds = rows.Where(x => x.ContentType == RecommendContentTypes.Forum).Select(x => x.Id).ToList();
        if (forumIds.Count > 0)
        {
            var counts = (await db.Queryable<ForumReply>()
                    .Where(x => x.ParentId.HasValue && forumIds.Contains(x.ParentId.Value))
                    .GroupBy(x => x.ParentId)
                    .Select(x => new { ParentId = x.ParentId, Count = SqlFunc.AggregateCount(x.Id) })
                    .ToListAsync())
                .ToDictionary(x => x.ParentId!.Value, x => x.Count);
            foreach (var row in rows.Where(x => x.ContentType == RecommendContentTypes.Forum)) row.ReplyCount = counts.GetValueOrDefault(row.Id);
        }
        var spaceIds = rows.Where(x => x.ContentType == RecommendContentTypes.Space).Select(x => x.Id).ToList();
        if (spaceIds.Count > 0)
        {
            var counts = (await db.Queryable<SpaceComment>()
                    .Where(x => x.ParentId.HasValue && spaceIds.Contains(x.ParentId.Value))
                    .GroupBy(x => x.ParentId)
                    .Select(x => new { ParentId = x.ParentId, Count = SqlFunc.AggregateCount(x.Id) })
                    .ToListAsync())
                .ToDictionary(x => x.ParentId!.Value, x => x.Count);
            foreach (var row in rows.Where(x => x.ContentType == RecommendContentTypes.Space)) row.ReplyCount = counts.GetValueOrDefault(row.Id);
        }
        var videoIds = rows.Where(x => x.ContentType == RecommendContentTypes.Video).Select(x => x.Id).ToList();
        if (videoIds.Count > 0)
        {
            var counts = (await db.Queryable<VideoComment>()
                    .Where(x => x.ParentId.HasValue && videoIds.Contains(x.ParentId.Value))
                    .GroupBy(x => x.ParentId)
                    .Select(x => new { ParentId = x.ParentId, Count = SqlFunc.AggregateCount(x.Id) })
                    .ToListAsync())
                .ToDictionary(x => x.ParentId!.Value, x => x.Count);
            foreach (var row in rows.Where(x => x.ContentType == RecommendContentTypes.Video)) row.ReplyCount = counts.GetValueOrDefault(row.Id);
        }
    }

    private async Task<List<UserReplyDto>> FillRepliesAsync(List<UserReplyRow> rows)
    {
        if (rows.Count == 0) return [];
        var targetIds = rows.Select(x => x.TargetId).Distinct().ToList();
        var contentMap = (await db.Queryable<RecommendItem>().Where(x => targetIds.Contains(x.ContentId)).ToListAsync())
            .ToDictionary(x => (x.ContentType, x.ContentId));
        var authorMap = await GetAuthorMapAsync(contentMap.Values.Where(x => x.Enabled).Select(x => x.AuthorId));
        return rows.Select(row =>
        {
            contentMap.TryGetValue((row.ContentType, row.TargetId), out var target);
            var available = target is { Enabled: true };
            var author = available && target!.AuthorId.HasValue ? authorMap.GetValueOrDefault(target.AuthorId.Value) : null;
            return new UserReplyDto
            {
                Id = row.Id,
                ContentType = row.ContentType,
                TargetId = row.TargetId,
                Available = available,
                TargetTitle = available ? target!.Title : null,
                TargetAuthorId = available ? target!.AuthorId : null,
                TargetAuthorName = author?.Name,
                TargetAuthorAvatar = author?.Avatar,
                Content = row.Content,
                LikeCount = row.LikeCount,
                ReplyCount = row.ReplyCount,
                CreatedAt = row.CreatedAt
            };
        }).ToList();
    }

    private static string NormalizeFolderName(string value)
    {
        var name = value.Trim();
        if (name.Length == 0) throw new UserFriendlyException("收藏夹名称不能为空。");
        if (name.Length > 50) throw new UserFriendlyException("收藏夹名称不能超过 50 个字符。");
        return name;
    }

    private static string? NormalizeFolderDescription(string? value)
    {
        var description = value?.Trim();
        if (string.IsNullOrEmpty(description)) return null;
        if (description.Length > 200) throw new UserFriendlyException("收藏夹描述不能超过 200 个字符。");
        return description;
    }

    private static string NormalizeFavoriteContentType(string value)
    {
        var type = value.Trim().ToLowerInvariant();
        if (type is not (RecommendContentTypes.Blog or RecommendContentTypes.Forum or RecommendContentTypes.Space or RecommendContentTypes.Video))
            throw new UserFriendlyException("不支持的内容类型。");
        return type;
    }

    private static string NormalizeDraftContentType(string value)
    {
        var type = value.Trim().ToLowerInvariant();
        if (type is not (RecommendContentTypes.Blog or RecommendContentTypes.Video))
            throw new UserFriendlyException("不支持的草稿类型。");
        return type;
    }

    private async Task<Dictionary<Guid, AuthorDisplay>> GetAuthorMapAsync(IEnumerable<Guid?> authorIds)
    {
        var ids = authorIds.Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();
        if (ids.Count == 0) return [];

        var users = await db.Queryable<SUser, SUserInfo>((user, info) => new object[]
            {
                JoinType.Left, user.Id == info.UserId
            })
            .Where((user, info) => ids.Contains(user.Id))
            .Select((user, info) => new AuthorRow
            {
                Id = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar
            })
            .ToListAsync();
        return users.ToDictionary(
            x => x.Id,
            x => new AuthorDisplay(x.Nickname ?? x.Name ?? x.Account, x.Avatar));
    }

    private static decimal GetScore(
        RecommendItem item,
        DateTime now,
        Dictionary<string, decimal> typeInterest,
        decimal maxInterest,
        HashSet<Guid> followingUsers)
    {
        var ageDays = Math.Max(0, (now - item.PublishedAt).TotalDays);
        var freshness = (decimal)Math.Max(0, 1 - ageDays / 30d);
        var interest = typeInterest.GetValueOrDefault(item.ContentType) / maxInterest;
        var social = item.AuthorId.HasValue && followingUsers.Contains(item.AuthorId.Value) ? 1m : 0m;
        var quality = Math.Clamp(item.QualityScore / 100m, 0m, 1m);
        var hot = Math.Clamp(item.HotScore / 100m, 0m, 1m);
        var explore = Math.Abs(item.ContentId.GetHashCode() % 100) / 100m;
        return interest * 0.30m + quality * 0.20m + freshness * 0.20m + social * 0.15m + hot * 0.10m + explore * 0.05m;
    }

    private static string GetReason(
        RecommendItem item,
        DateTime now,
        Dictionary<string, decimal> typeInterest,
        HashSet<Guid> followingUsers)
    {
        if (item.AuthorId.HasValue && followingUsers.Contains(item.AuthorId.Value)) return "来自你关注的作者";
        if (typeInterest.GetValueOrDefault(item.ContentType) > 0) return "根据你最近浏览的内容推荐";
        if ((now - item.PublishedAt).TotalDays <= 3) return "新发布内容";
        if (item.HotScore > 0) return "热门内容";
        return "发现更多内容";
    }

    private static List<RankedItem> ApplyDiversity(List<RankedItem> ranked)
    {
        var result = new List<RankedItem>(ranked.Count);
        var authorCounts = new Dictionary<Guid, int>();
        foreach (var item in ranked)
        {
            if (item.Item.AuthorId.HasValue && authorCounts.GetValueOrDefault(item.Item.AuthorId.Value) >= 2)
            {
                continue;
            }
            if (result.Count >= 2 &&
                result[^1].Item.ContentType == item.Item.ContentType &&
                result[^2].Item.ContentType == item.Item.ContentType)
            {
                continue;
            }

            result.Add(item);
            if (item.Item.AuthorId.HasValue)
            {
                authorCounts[item.Item.AuthorId.Value] = authorCounts.GetValueOrDefault(item.Item.AuthorId.Value) + 1;
            }
        }
        return result;
    }

    private static decimal GetEventWeight(string eventType) => eventType switch
    {
        RecommendEventTypes.View => 1,
        RecommendEventTypes.Dwell => 2,
        RecommendEventTypes.Like => 4,
        RecommendEventTypes.Comment => 5,
        RecommendEventTypes.Favorite => 6,
        RecommendEventTypes.Share => 7,
        RecommendEventTypes.Follow => 8,
        _ => 0
    };

    private async Task RefreshScoresAsync(List<RecommendEvent> currentRows, DateTime now)
    {
        var affected = currentRows
            .Select(x => (x.ContentType, x.ContentId))
            .Distinct()
            .ToHashSet();
        var contentIds = affected.Select(x => x.ContentId).Distinct().ToList();
        if (contentIds.Count == 0) return;

        var since = now.AddDays(-7);
        var eventCounts = await db.Queryable<RecommendEvent>()
            .Where(x => contentIds.Contains(x.ContentId) && x.CreatedAt >= since)
            .GroupBy(x => new { x.ContentType, x.ContentId, x.EventType })
            .Select(x => new
            {
                x.ContentType,
                x.ContentId,
                x.EventType,
                Count = SqlFunc.AggregateCount(x.Id)
            })
            .ToListAsync();
        var engagedUsers = await db.Queryable<RecommendEvent>()
            .Where(x => contentIds.Contains(x.ContentId) && x.CreatedAt >= since &&
                (x.EventType == RecommendEventTypes.Like || x.EventType == RecommendEventTypes.Comment ||
                 x.EventType == RecommendEventTypes.Favorite || x.EventType == RecommendEventTypes.Share))
            .GroupBy(x => new { x.ContentType, x.ContentId, x.UserId })
            .Select(x => new { x.ContentType, x.ContentId, x.UserId })
            .ToListAsync();
        var exposedUsers = await db.Queryable<RecommendEvent>()
            .Where(x => contentIds.Contains(x.ContentId) && x.CreatedAt >= since &&
                (x.EventType == RecommendEventTypes.View || x.EventType == RecommendEventTypes.Dwell ||
                 x.EventType == RecommendEventTypes.Like || x.EventType == RecommendEventTypes.Comment ||
                 x.EventType == RecommendEventTypes.Favorite || x.EventType == RecommendEventTypes.Share))
            .GroupBy(x => new { x.ContentType, x.ContentId, x.UserId })
            .Select(x => new { x.ContentType, x.ContentId, x.UserId })
            .ToListAsync();
        var items = await db.Queryable<RecommendItem>()
            .Where(x => contentIds.Contains(x.ContentId))
            .ToListAsync();
        var eventCountMap = eventCounts
            .GroupBy(x => (x.ContentType, x.ContentId))
            .ToDictionary(x => x.Key, x => x.ToDictionary(row => row.EventType, row => row.Count));
        var engagedUserMap = engagedUsers
            .GroupBy(x => (x.ContentType, x.ContentId))
            .ToDictionary(x => x.Key, x => x.Count());
        var exposedUserMap = exposedUsers
            .GroupBy(x => (x.ContentType, x.ContentId))
            .ToDictionary(x => x.Key, x => x.Count());

        var updates = new List<RecommendItem>();
        foreach (var item in items)
        {
            var key = (item.ContentType, item.ContentId);
            if (!affected.Contains(key)) continue;

            var counts = eventCountMap.GetValueOrDefault(key);
            var hot = counts?.Sum(x => GetEventWeight(x.Key) * x.Value) ?? 0m;
            var engagedUserCount = engagedUserMap.GetValueOrDefault(key);
            var exposedUserCount = exposedUserMap.GetValueOrDefault(key);
            var negative = (counts?.GetValueOrDefault(RecommendEventTypes.Hide) ?? 0) * 8 +
                           (counts?.GetValueOrDefault(RecommendEventTypes.Report) ?? 0) * 15;

            item.HotScore = Math.Clamp(hot, 0m, 100m);
            item.QualityScore = exposedUserCount == 0
                ? 0
                : Math.Clamp(engagedUserCount * 100m / exposedUserCount - negative, 0m, 100m);
            item.UpdatedAt = now;
            updates.Add(item);
        }

        if (updates.Count > 0)
        {
            await db.Updateable(updates)
                .UpdateColumns(x => new { x.QualityScore, x.HotScore, x.UpdatedAt })
                .ExecuteCommandAsync();
        }
    }

    private static string EncodeCursor(int offset) => Convert.ToBase64String(Encoding.UTF8.GetBytes(offset.ToString()));

    private static int DecodeCursor(string? cursor)
    {
        if (string.IsNullOrWhiteSpace(cursor)) return 0;
        try
        {
            var value = Encoding.UTF8.GetString(Convert.FromBase64String(cursor));
            return int.TryParse(value, out var offset) && offset >= 0 ? offset : 0;
        }
        catch
        {
            return 0;
        }
    }

    private static string EncodeFollowingCursor(RecommendItem item)
    {
        var value = $"{item.PublishedAt.ToUniversalTime().Ticks}|{item.ContentType}|{item.ContentId:N}";
        return Convert.ToBase64String(Encoding.UTF8.GetBytes(value));
    }

    private static FollowingCursor? DecodeFollowingCursor(string? cursor)
    {
        if (string.IsNullOrWhiteSpace(cursor)) return null;
        try
        {
            var value = Encoding.UTF8.GetString(Convert.FromBase64String(cursor));
            var parts = value.Split('|');
            if (parts.Length != 3 ||
                !long.TryParse(parts[0], out var ticks) ||
                ticks <= 0 ||
                parts[1] is not (RecommendContentTypes.Blog or RecommendContentTypes.Forum or
                    RecommendContentTypes.Space or RecommendContentTypes.Video) ||
                !Guid.TryParseExact(parts[2], "N", out var contentId))
                throw new UserFriendlyException("Feed 游标无效。");
            return new FollowingCursor(new DateTime(ticks, DateTimeKind.Utc), parts[1], contentId);
        }
        catch (UserFriendlyException)
        {
            throw;
        }
        catch
        {
            throw new UserFriendlyException("Feed 游标无效。");
        }
    }

    private sealed class RankedItem
    {
        public RecommendItem Item { get; init; } = new();
        public decimal Score { get; init; }
        public string Reason { get; init; } = string.Empty;
    }

    private sealed class ActivityRow
    {
        public string ContentType { get; set; } = string.Empty;
        public Guid ContentId { get; set; }
        public DateTime At { get; set; }
    }

    private sealed class UserReplyRow
    {
        public Guid Id { get; set; }
        public string ContentType { get; set; } = string.Empty;
        public Guid TargetId { get; set; }
        public string Content { get; set; } = string.Empty;
        public int LikeCount { get; set; }
        public int ReplyCount { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    private sealed class AuthorRow
    {
        public Guid Id { get; set; }
        public string Account { get; set; } = string.Empty;
        public string? Name { get; set; }
        public string? Nickname { get; set; }
        public string? Avatar { get; set; }
    }

    private sealed record AuthorDisplay(string Name, string? Avatar);

    private sealed record FollowingCursor(DateTime PublishedAt, string ContentType, Guid ContentId);
}
