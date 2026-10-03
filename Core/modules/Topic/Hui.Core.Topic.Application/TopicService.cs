using System.Text.RegularExpressions;
using Hui.Core.Identifiers;
using Hui.Core.Topic.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Topic;

public sealed class TopicService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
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
