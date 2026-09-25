using System.Text;
using Hui.Core.Identifiers;
using Hui.Core.Recommend.Entities;
using Hui.Core.Social.Entities;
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
            var events = await db.Queryable<RecommendEvent>()
                .Where(x => x.UserId == userId.Value && x.CreatedAt >= since)
                .ToListAsync();
            foreach (var item in events)
            {
                if (item.EventType is RecommendEventTypes.Hide or RecommendEventTypes.Report)
                {
                    hidden.Add((item.ContentType, item.ContentId));
                    continue;
                }

                var weight = GetEventWeight(item.EventType);
                if (weight <= 0) continue;
                typeInterest[item.ContentType] = typeInterest.GetValueOrDefault(item.ContentType) + weight;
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
        return new RecommendFeedDto
        {
            Items = page.Select(x => new RecommendItemDto
            {
                ContentType = x.Item.ContentType,
                ContentId = x.Item.ContentId,
                Reason = x.Reason
            }).ToList(),
            NextCursor = nextOffset < diversified.Count ? EncodeCursor(nextOffset) : null
        };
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

    private sealed class RankedItem
    {
        public RecommendItem Item { get; init; } = new();
        public decimal Score { get; init; }
        public string Reason { get; init; } = string.Empty;
    }
}
