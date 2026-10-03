using System.Text.RegularExpressions;
using Hui.Core.Blog;
using Hui.Core.Blog.Entities;
using Hui.Core.Forum;
using Hui.Core.Forum.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Space;
using Hui.Core.Space.Entities;
using Hui.Core.Topic.Entities;
using Hui.Core.UnitOfWork;
using Hui.Core.Video;
using Hui.Core.Video.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Topic;

public sealed class TopicService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    private const int ContentScanBatchSize = 50;
    private const int MaxContentScanCount = 200;

    public async Task<Guid> CreateAsync(CreateTopicInput input, Guid userId)
    {
        var code = NormalizeCode(input.Code);
        var draft = Normalize(input.Name, input.Description);
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var inserted = await db.Ado.ExecuteCommandAsync(
            """
            insert into topic(id,creator_user_id,code,name,description,cover_file_id,status,follower_count,content_count,revision,created_at)
            values(@id,@creatorUserId,@code,@name,@description,@coverFileId,'active',0,0,0,@createdAt)
            on conflict(code) do nothing
            """,
            new SugarParameter("@id", id),
            new SugarParameter("@creatorUserId", userId),
            new SugarParameter("@code", code),
            new SugarParameter("@name", draft.Name),
            new SugarParameter("@description", (object?)draft.Description ?? DBNull.Value),
            new SugarParameter("@coverFileId", (object?)input.CoverFileId ?? DBNull.Value),
            new SugarParameter("@createdAt", now));
        if (inserted == 0) throw new UserFriendlyException("Topic 编码已存在。");
        return id;
    }

    public async Task UpdateAsync(Guid id, UpdateTopicInput input, Guid userId)
    {
        var draft = Normalize(input.Name, input.Description);
        var affected = await db.Updateable<TopicInfo>()
            .SetColumns(x => new TopicInfo
            {
                Name = draft.Name,
                Description = draft.Description,
                CoverFileId = input.CoverFileId,
                Revision = x.Revision + 1,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id && x.CreatorUserId == userId && x.Status == TopicStatuses.Active &&
                x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("Topic 不存在、无权修改或版本已变化，请刷新后重试。");
    }

    public async Task<TopicDto?> GetAsync(Guid id, Guid? userId)
    {
        var topic = await db.Queryable<TopicInfo>()
            .Where(x => x.Id == id && x.Status == TopicStatuses.Active)
            .FirstAsync();
        if (topic == null) return null;
        var followed = userId.HasValue && await db.Queryable<TopicFollow>()
            .AnyAsync(x => x.TopicId == id && x.UserId == userId.Value);
        return ToDto(topic, followed);
    }

    public async Task<TopicCursorResultDto> GetListAsync(TopicListQuery input, Guid? userId)
    {
        var limit = Math.Clamp(input.Limit, 1, TopicLimits.MaxPageSize);
        var query = db.Queryable<TopicInfo>().Where(x => x.Status == TopicStatuses.Active);
        if (input.FollowedOnly)
        {
            if (!userId.HasValue) throw new AbpAuthorizationException("请先登录。");
            var uid = userId.Value;
            query = query.Where(x => SqlFunc.Subqueryable<TopicFollow>()
                .Where(follow => follow.TopicId == x.Id && follow.UserId == uid)
                .Any());
        }
        if (!string.IsNullOrWhiteSpace(input.Keyword))
        {
            var keyword = input.Keyword.Trim();
            query = query.Where(x => x.Name.Contains(keyword) || x.Code.Contains(keyword));
        }
        if (input.BeforeCreatedAt.HasValue && input.BeforeId.HasValue)
        {
            query = query.Where(
                "(created_at, id) < (@beforeCreatedAt, @beforeId)",
                new { beforeCreatedAt = input.BeforeCreatedAt.Value, beforeId = input.BeforeId.Value });
        }
        else if (input.BeforeCreatedAt.HasValue)
        {
            query = query.Where(x => x.CreatedAt < input.BeforeCreatedAt.Value);
        }

        var rows = await query
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id, OrderByType.Desc)
            .Take(limit + 1)
            .ToListAsync();
        var hasMore = rows.Count > limit;
        if (hasMore) rows.RemoveAt(rows.Count - 1);

        var followedIds = new HashSet<Guid>();
        if (userId.HasValue && rows.Count > 0)
        {
            var ids = rows.Select(x => x.Id).ToArray();
            followedIds = (await db.Queryable<TopicFollow>()
                    .Where(x => x.UserId == userId.Value && ids.Contains(x.TopicId))
                    .Select(x => x.TopicId)
                    .ToListAsync())
                .ToHashSet();
        }

        return new TopicCursorResultDto
        {
            Items = rows.Select(x => ToDto(x, followedIds.Contains(x.Id))).ToList(),
            HasMore = hasMore,
            NextBeforeCreatedAt = hasMore && rows.Count > 0 ? rows[^1].CreatedAt : null,
            NextBeforeId = hasMore && rows.Count > 0 ? rows[^1].Id : null
        };
    }

    public async Task FollowAsync(Guid id, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await LockTopicAsync(id);
            if (!await db.Queryable<TopicInfo>().AnyAsync(x => x.Id == id && x.Status == TopicStatuses.Active))
                throw new UserFriendlyException("Topic 不存在或已停用。");
            var inserted = await db.Ado.ExecuteCommandAsync(
                """
                insert into topic_follow(topic_id,user_id,followed_at)
                values(@topicId,@userId,@followedAt)
                on conflict(topic_id,user_id) do nothing
                """,
                new SugarParameter("@topicId", id),
                new SugarParameter("@userId", userId),
                new SugarParameter("@followedAt", DateTime.UtcNow));
            if (inserted > 0)
            {
                await db.Updateable<TopicInfo>()
                    .SetColumns(x => new TopicInfo { FollowerCount = x.FollowerCount + 1, UpdatedAt = DateTime.UtcNow })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UnfollowAsync(Guid id, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await LockTopicAsync(id);
            var deleted = await db.Deleteable<TopicFollow>()
                .Where(x => x.TopicId == id && x.UserId == userId)
                .ExecuteCommandAsync();
            if (deleted > 0)
            {
                await db.Updateable<TopicInfo>()
                    .SetColumns(x => new TopicInfo { FollowerCount = x.FollowerCount - 1, UpdatedAt = DateTime.UtcNow })
                    .Where(x => x.Id == id && x.FollowerCount > 0)
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<TopicContentCursorResultDto> GetContentsAsync(Guid topicId, TopicContentQuery input)
    {
        if (!await db.Queryable<TopicInfo>().AnyAsync(x => x.Id == topicId && x.Status == TopicStatuses.Active))
            throw new UserFriendlyException("Topic 不存在或已停用。");

        var limit = Math.Clamp(input.Limit, 1, TopicLimits.MaxPageSize);
        var beforeBoundAt = input.BeforeBoundAt;
        var beforeTargetType = input.BeforeTargetType?.Trim().ToLowerInvariant();
        var beforeTargetId = input.BeforeTargetId;
        var cursorPartCount = (beforeBoundAt.HasValue ? 1 : 0) +
                              (!string.IsNullOrWhiteSpace(beforeTargetType) ? 1 : 0) +
                              (beforeTargetId.HasValue ? 1 : 0);
        if (cursorPartCount is not (0 or 3))
            throw new UserFriendlyException("Topic 内容游标必须同时提供 boundAt、targetType 和 targetId。");
        if (cursorPartCount == 3 && !TopicBindingTargetTypes.All.Contains(beforeTargetType!))
            throw new UserFriendlyException("Topic 内容游标的 targetType 无效。");
        var items = new List<TopicContentDto>(limit + 1);
        TopicBinding? lastScanned = null;
        var scanned = 0;
        var sourceHasMore = false;

        while (items.Count <= limit && scanned < MaxContentScanCount)
        {
            var query = db.Queryable<TopicBinding>().Where(x => x.TopicId == topicId);
            if (beforeBoundAt.HasValue && !string.IsNullOrWhiteSpace(beforeTargetType) && beforeTargetId.HasValue)
            {
                query = query.Where(
                    "(created_at, target_type, target_id) < (@beforeBoundAt, @beforeTargetType, @beforeTargetId)",
                    new
                    {
                        beforeBoundAt = beforeBoundAt.Value,
                        beforeTargetType,
                        beforeTargetId = beforeTargetId.Value
                    });
            }
            else if (beforeBoundAt.HasValue)
            {
                query = query.Where(x => x.CreatedAt < beforeBoundAt.Value);
            }

            var rows = await query
                .OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .OrderBy(x => x.TargetType, OrderByType.Desc)
                .OrderBy(x => x.TargetId, OrderByType.Desc)
                .Take(ContentScanBatchSize)
                .ToListAsync();
            if (rows.Count == 0) break;

            var visible = await LoadVisibleContentsAsync(rows);
            foreach (var row in rows)
            {
                lastScanned = row;
                scanned++;
                if (visible.TryGetValue((row.TargetType, row.TargetId), out var content))
                {
                    content.BoundAt = row.CreatedAt;
                    items.Add(content);
                    if (items.Count > limit) break;
                }
                if (scanned >= MaxContentScanCount) break;
            }

            if (items.Count > limit) break;
            if (rows.Count < ContentScanBatchSize) break;
            sourceHasMore = true;
            beforeBoundAt = rows[^1].CreatedAt;
            beforeTargetType = rows[^1].TargetType;
            beforeTargetId = rows[^1].TargetId;
        }

        if (items.Count <= limit && scanned >= MaxContentScanCount && lastScanned != null)
        {
            sourceHasMore = await db.Queryable<TopicBinding>()
                .Where(x => x.TopicId == topicId)
                .Where(
                    "(created_at, target_type, target_id) < (@beforeBoundAt, @beforeTargetType, @beforeTargetId)",
                    new
                    {
                        beforeBoundAt = lastScanned.CreatedAt,
                        beforeTargetType = lastScanned.TargetType,
                        beforeTargetId = lastScanned.TargetId
                    })
                .AnyAsync();
        }
        var hasMore = items.Count > limit || scanned >= MaxContentScanCount && sourceHasMore;
        if (items.Count > limit) items.RemoveAt(items.Count - 1);

        DateTime? nextBoundAt = null;
        string? nextTargetType = null;
        Guid? nextTargetId = null;
        if (hasMore)
        {
            if (items.Count > 0 && scanned < MaxContentScanCount)
            {
                var last = items[^1];
                nextBoundAt = last.BoundAt;
                nextTargetType = last.TargetType;
                nextTargetId = last.TargetId;
            }
            else if (lastScanned != null)
            {
                nextBoundAt = lastScanned.CreatedAt;
                nextTargetType = lastScanned.TargetType;
                nextTargetId = lastScanned.TargetId;
            }
        }

        return new TopicContentCursorResultDto
        {
            Items = items,
            HasMore = hasMore,
            NextBeforeBoundAt = nextBoundAt,
            NextBeforeTargetType = nextTargetType,
            NextBeforeTargetId = nextTargetId
        };
    }

    private async Task<Dictionary<(string Type, Guid Id), TopicContentDto>> LoadVisibleContentsAsync(
        IReadOnlyCollection<TopicBinding> bindings)
    {
        var result = new Dictionary<(string Type, Guid Id), TopicContentDto>();

        var blogIds = bindings.Where(x => x.TargetType == TopicBindingTargetTypes.BlogPost)
            .Select(x => x.TargetId).Distinct().ToList();
        if (blogIds.Count > 0)
        {
            var rows = await db.Queryable<BlogPost>()
                .Where(x => blogIds.Contains(x.Id) && x.Status == BlogPostStatus.Published)
                .Select(x => new TopicContentDto
                {
                    TargetType = TopicBindingTargetTypes.BlogPost,
                    TargetId = x.Id,
                    Title = x.Title,
                    Summary = x.Summary,
                    Cover = x.Cover,
                    AuthorId = x.AuthorId,
                    ContentCreatedAt = x.PublishedAt ?? x.CreatedAt
                }).ToListAsync();
            foreach (var row in rows) result[(row.TargetType, row.TargetId)] = row;
        }

        var forumIds = bindings.Where(x => x.TargetType == TopicBindingTargetTypes.ForumTopic)
            .Select(x => x.TargetId).Distinct().ToList();
        if (forumIds.Count > 0)
        {
            var rows = await db.Queryable<ForumTopic>()
                .Where(x => forumIds.Contains(x.Id) &&
                    (x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed))
                .Select(x => new TopicContentDto
                {
                    TargetType = TopicBindingTargetTypes.ForumTopic,
                    TargetId = x.Id,
                    Title = x.Title,
                    AuthorId = x.AuthorId,
                    ContentCreatedAt = x.CreatedAt
                }).ToListAsync();
            foreach (var row in rows) result[(row.TargetType, row.TargetId)] = row;
        }

        var spaceIds = bindings.Where(x => x.TargetType == TopicBindingTargetTypes.SpacePost)
            .Select(x => x.TargetId).Distinct().ToList();
        if (spaceIds.Count > 0)
        {
            var rows = await db.Queryable<SpacePost>()
                .Where(x => spaceIds.Contains(x.Id) && x.Visibility == SpaceVisibility.Public)
                .Select(x => new TopicContentDto
                {
                    TargetType = TopicBindingTargetTypes.SpacePost,
                    TargetId = x.Id,
                    Summary = x.Content,
                    AuthorId = x.UserId,
                    ContentCreatedAt = x.CreatedAt
                }).ToListAsync();
            foreach (var row in rows)
            {
                row.Summary = Clip(row.Summary);
                result[(row.TargetType, row.TargetId)] = row;
            }
        }

        var videoIds = bindings.Where(x => x.TargetType == TopicBindingTargetTypes.Video)
            .Select(x => x.TargetId).Distinct().ToList();
        if (videoIds.Count > 0)
        {
            var rows = await db.Queryable<VideoInfo>()
                .Where(x => videoIds.Contains(x.Id) && x.Status == VideoStatuses.Published)
                .Select(x => new TopicContentDto
                {
                    TargetType = TopicBindingTargetTypes.Video,
                    TargetId = x.Id,
                    Title = x.Title,
                    Summary = x.Description,
                    Cover = x.Cover,
                    AuthorId = x.AuthorId,
                    ContentCreatedAt = x.PublishedAt ?? x.CreatedAt
                }).ToListAsync();
            foreach (var row in rows) result[(row.TargetType, row.TargetId)] = row;
        }

        return result;
    }

    private static string? Clip(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var text = value.Trim();
        return text.Length <= 240 ? text : text[..240];
    }

    private async Task LockTopicAsync(Guid id)
    {
        var rows = await db.Ado.SqlQueryAsync<Guid>(
            "select id from topic where id = @id for update",
            new SugarParameter("@id", id));
        if (rows.Count == 0) throw new UserFriendlyException("Topic 不存在。");
    }

    private static TopicDto ToDto(TopicInfo topic, bool followed) => new()
    {
        Id = topic.Id,
        CreatorUserId = topic.CreatorUserId,
        Code = topic.Code,
        Name = topic.Name,
        Description = topic.Description,
        CoverFileId = topic.CoverFileId,
        Status = topic.Status,
        FollowerCount = topic.FollowerCount,
        ContentCount = topic.ContentCount,
        Revision = topic.Revision,
        Followed = followed,
        CreatedAt = topic.CreatedAt,
        UpdatedAt = topic.UpdatedAt
    };

    private static TopicDraft Normalize(string name, string? description)
    {
        var cleanName = name.Trim();
        var cleanDescription = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (string.IsNullOrWhiteSpace(cleanName)) throw new UserFriendlyException("Topic 名称不能为空。");
        if (cleanName.Length > TopicLimits.MaxNameLength) throw new UserFriendlyException("Topic 名称过长。");
        if (cleanDescription?.Length > TopicLimits.MaxDescriptionLength) throw new UserFriendlyException("Topic 说明过长。");
        return new TopicDraft(cleanName, cleanDescription);
    }

    private static string NormalizeCode(string code)
    {
        var value = code.Trim().ToLowerInvariant();
        if (!Regex.IsMatch(value, "^[a-z0-9][a-z0-9_-]{1,63}$"))
            throw new UserFriendlyException("Topic 编码只支持 2-64 位小写字母、数字、下划线和短横线，且必须以字母或数字开头。");
        return value;
    }

    private sealed record TopicDraft(string Name, string? Description);
}
