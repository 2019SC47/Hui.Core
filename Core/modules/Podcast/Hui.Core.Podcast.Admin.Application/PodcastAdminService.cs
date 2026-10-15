using Hui.Core;
using Hui.Core.Paging;
using Hui.Core.Identifiers;
using Hui.Core.Podcast.Entities;
using Hui.Core.Search;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Podcast.Admin;

public sealed class PodcastAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork, ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    public Task<List<PodcastCategoryAdminDto>> GetCategoriesAsync() => db.Queryable<PodcastCategory>()
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new PodcastCategoryAdminDto { Id = x.Id, Name = x.Name, Sort = x.Sort, Enabled = x.Enabled })
        .ToListAsync();

    public async Task<Guid> SaveCategoryAsync(SavePodcastCategoryInput input)
    {
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name)) throw new UserFriendlyException("播客分类名称不能为空。");
        if (name.Length > 80) throw new UserFriendlyException("播客分类名称不能超过 80 个字符。");
        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<PodcastCategory>().AnyAsync(x => x.Id != id && x.Name == name))
            throw new UserFriendlyException("播客分类名称已存在。");
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            await db.Insertable(new PodcastCategory { Id = id, Name = name, Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now })
                .ExecuteCommandAsync();
            return id;
        }
        var affected = await db.Updateable<PodcastCategory>()
            .SetColumns(x => new PodcastCategory { Name = name, Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("播客分类不存在。");
        return id;
    }

    public async Task DeleteCategoryAsync(Guid id)
    {
        if (await db.Queryable<PodcastInfo>().AnyAsync(x => x.CategoryId == id))
            throw new UserFriendlyException("播客分类正在使用，不能删除。");
        await db.Deleteable<PodcastCategory>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<PodcastAdminDto>> GetListAsync(PodcastAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = ParseStatus(input.Status);
        var query = db.Queryable<PodcastInfo, SUser, SUserInfo>((podcast, user, info) => new object[]
            {
                JoinType.Inner, podcast.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (podcast, user, info) =>
                podcast.Title.Contains(keyword!) || podcast.Description!.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .WhereIF(status.HasValue, (podcast, user, info) => podcast.Status == status)
            .WhereIF(input.CategoryId.HasValue, (podcast, user, info) => podcast.CategoryId == input.CategoryId)
            .OrderBy((podcast, user, info) => podcast.CreatedAt, OrderByType.Desc)
            .Select((podcast, user, info) => new PodcastAdminDto
            {
                Id = podcast.Id,
                Title = podcast.Title,
                Cover = podcast.Cover,
                AuthorId = podcast.AuthorId,
                AuthorName = info.Nickname ?? info.Name ?? user.Account,
                CategoryId = podcast.CategoryId,
                EpisodeCount = podcast.EpisodeCount,
                PlayCount = SqlFunc.Subqueryable<PodcastEpisode>().Where(x => x.PodcastId == podcast.Id).Sum(x => x.PlayCount),
                SubscribeCount = podcast.SubscribeCount,
                Description = podcast.Description,
                Status = podcast.Status == PodcastStatuses.Published ? "published" : podcast.Status == PodcastStatuses.Hidden ? "offline" : "draft",
                PublishedAt = podcast.PublishedAt,
                CreatedAt = podcast.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminAuthorNamesAsync(items);
        return new PageResult<PodcastAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ApplyAdminAuthorNamesAsync(List<PodcastAdminDto> items)
    {
        var authorIds = items.Select(x => x.AuthorId).Distinct().ToList();
        if (authorIds.Count == 0)
            return;

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => authorIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, user.LoginName, user.Account, info.Name, info.Nickname })
            .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
        {
            if (names.TryGetValue(item.AuthorId, out var name))
                item.AuthorName = name;
        }
    }

    public async Task SetStatusAsync(Guid id, string status)
    {
        var parsed = ParseStatus(status) ?? throw new UserFriendlyException("播客状态无效。");
        var now = DateTime.UtcNow;
        var affected = parsed == PodcastStatuses.Published
            ? await db.Updateable<PodcastInfo>()
                .SetColumns(x => new PodcastInfo { Status = parsed, UpdatedAt = now })
                .SetColumns(x => x.PublishedAt == (x.PublishedAt ?? now))
                .Where(x => x.Id == id)
                .ExecuteCommandAsync()
            : await db.Updateable<PodcastInfo>()
                .SetColumns(x => new PodcastInfo { Status = parsed, UpdatedAt = now })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("播客不存在。");

        if (parsed == PodcastStatuses.Published)
        {
            var podcast = await db.Queryable<PodcastInfo>().Where(x => x.Id == id).FirstAsync();
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Podcast,
                ContentId = podcast.Id,
                Title = podcast.Title,
                Summary = podcast.Description,
                Cover = podcast.Cover,
                AuthorId = podcast.AuthorId,
                PublishedAt = podcast.PublishedAt ?? podcast.CreatedAt
            });
        }
        else
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Podcast, id);
        }
    }

    public async Task DeleteAsync(Guid id)
    {
        if (!await db.Queryable<PodcastInfo>().AnyAsync(x => x.Id == id)) return;
        var episodeIds = await db.Queryable<PodcastEpisode>()
            .Where(x => x.PodcastId == id)
            .Select(x => x.Id)
            .ToListAsync();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<PodcastSubscribe>().Where(x => x.PodcastId == id).ExecuteCommandAsync();
            await db.Deleteable<PodcastEpisode>().Where(x => x.PodcastId == id).ExecuteCommandAsync();
            if (episodeIds.Count > 0)
            {
                await db.Deleteable<FileRelation>()
                    .Where(x => x.BizType == "podcast-episode" && episodeIds.Contains(x.BizId))
                    .ExecuteCommandAsync();
            }
            await db.Deleteable<FileRelation>()
                .Where(x => x.BizType == "podcast" && x.BizId == id)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Podcast, id);
            await db.Deleteable<PodcastInfo>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static short? ParseStatus(string? status) => status?.Trim().ToLowerInvariant() switch
    {
        null or "" => null,
        "draft" => PodcastStatuses.Draft,
        "published" => PodcastStatuses.Published,
        "offline" => PodcastStatuses.Hidden,
        _ => null
    };
}
