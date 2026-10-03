using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Hui.Core.Podcast.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Podcast;

public sealed class PodcastService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService,
    ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    public Task<List<PodcastCategoryDto>> GetCategoriesAsync() => db.Queryable<PodcastCategory>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new PodcastCategoryDto { Id = x.Id, Name = x.Name, Sort = x.Sort })
        .ToListAsync();

    public async Task<PageResult<PodcastDto>> GetListAsync(PodcastQuery input, Guid? userId)
    {
        var keyword = input.Keyword?.Trim();
        var currentUserId = userId ?? Guid.Empty;
        var query = db.Queryable<PodcastInfo, SUser, SUserInfo>((podcast, user, info) => new object[]
            {
                JoinType.Inner, podcast.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .Where((podcast, user, info) => podcast.Status == PodcastStatuses.Published)
            .WhereIF(input.CategoryId.HasValue, (podcast, user, info) => podcast.CategoryId == input.CategoryId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (podcast, user, info) =>
                podcast.Title.Contains(keyword!) || podcast.Description!.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((podcast, user, info) => podcast.UpdatedAt, OrderByType.Desc)
            .OrderBy((podcast, user, info) => podcast.PublishedAt, OrderByType.Desc)
            .Select((podcast, user, info) => new PodcastDto
            {
                Id = podcast.Id,
                Title = podcast.Title,
                AuthorId = podcast.AuthorId,
                Author = info.Nickname ?? info.Name ?? user.Account,
                Cover = podcast.Cover,
                Description = podcast.Description,
                CategoryId = podcast.CategoryId,
                Status = podcast.Status,

                EpisodeCount = podcast.EpisodeCount,
                SubscribeCount = podcast.SubscribeCount,
                Subscribed = false,
                UpdatedAt = podcast.UpdatedAt ?? podcast.PublishedAt ?? podcast.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0 && userId.HasValue)
        {
            var podcastIds = items.Select(x => x.Id).ToList();
            var subscribedList = await db.Queryable<PodcastSubscribe>()
                .Where(s => podcastIds.Contains(s.PodcastId) && s.UserId == userId.Value)
                .Select(s => s.PodcastId)
                .ToListAsync();
            var subscribedSet = new HashSet<Guid>(subscribedList);
            foreach (var item in items)
            {
                if (subscribedSet.Contains(item.Id))
                {
                    item.Subscribed = true;
                }
            }
        }
        return new PageResult<PodcastDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<PodcastDto>> GetMineAsync(PodcastQuery input, Guid userId)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<PodcastInfo, SUser, SUserInfo>((podcast, user, info) => new object[]
            {
                JoinType.Inner, podcast.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .Where((podcast, user, info) => podcast.AuthorId == userId)
            .WhereIF(input.CategoryId.HasValue, (podcast, user, info) => podcast.CategoryId == input.CategoryId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (podcast, user, info) =>
                podcast.Title.Contains(keyword!) || podcast.Description!.Contains(keyword!))
            .OrderBy((podcast, user, info) => podcast.UpdatedAt, OrderByType.Desc)
            .OrderBy((podcast, user, info) => podcast.CreatedAt, OrderByType.Desc)
            .Select((podcast, user, info) => new PodcastDto
            {
                Id = podcast.Id,
                Title = podcast.Title,
                AuthorId = podcast.AuthorId,
                Author = info.Nickname ?? info.Name ?? user.Account,
                Cover = podcast.Cover,
                Description = podcast.Description,
                CategoryId = podcast.CategoryId,
                Status = podcast.Status,
                EpisodeCount = podcast.EpisodeCount,
                SubscribeCount = podcast.SubscribeCount,
                Subscribed = false,
                UpdatedAt = podcast.UpdatedAt ?? podcast.PublishedAt ?? podcast.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<PodcastDto>(items, total.Value, input.PageIndex, input.PageSize);
    }


    public async Task<PodcastDetailDto?> GetAsync(Guid id, Guid? userId)
    {
        var query = db.Queryable<PodcastInfo, SUser, SUserInfo>((podcast, user, info) => new object[]
            {
                JoinType.Inner, podcast.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .Where((podcast, user, info) => podcast.Id == id);

        if (userId.HasValue)
        {
            var uid = userId.Value;
            query = query.Where((podcast, user, info) => podcast.Status == PodcastStatuses.Published || podcast.AuthorId == uid);
        }
        else
        {
            query = query.Where((podcast, user, info) => podcast.Status == PodcastStatuses.Published);
        }

        var detail = await query
            .Select((podcast, user, info) => new PodcastDetailDto
            {
                Id = podcast.Id,
                Title = podcast.Title,
                AuthorId = podcast.AuthorId,
                Author = info.Nickname ?? info.Name ?? user.Account,
                Cover = podcast.Cover,
                Description = podcast.Description,
                CategoryId = podcast.CategoryId,
                Status = podcast.Status,

                EpisodeCount = podcast.EpisodeCount,
                SubscribeCount = podcast.SubscribeCount,
                Subscribed = false,
                UpdatedAt = podcast.UpdatedAt ?? podcast.PublishedAt ?? podcast.CreatedAt,
                PublishedAt = podcast.PublishedAt
            }).FirstAsync();

        if (detail != null && userId.HasValue)
        {
            detail.Subscribed = await db.Queryable<PodcastSubscribe>()
                .AnyAsync(s => s.PodcastId == id && s.UserId == userId.Value);
        }

        return detail;
    }

    public async Task<PageResult<PodcastEpisodeDto>> GetEpisodesAsync(Guid podcastId, PodcastEpisodeQuery input, Guid? userId)
    {
        var podcast = await db.Queryable<PodcastInfo>().Where(x => x.Id == podcastId).FirstAsync();
        if (podcast == null) throw new UserFriendlyException("播客不存在。");
        var canSeeDraft = userId.HasValue && podcast.AuthorId == userId.Value;
        var query = db.Queryable<PodcastEpisode>()
            .Where(x => x.PodcastId == podcastId && (x.Status == PodcastStatuses.Published || canSeeDraft))
            .OrderBy(x => x.Sort, OrderByType.Desc)
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new PodcastEpisodeDto
            {
                Id = x.Id,
                PodcastId = x.PodcastId,
                Title = x.Title,
                Description = x.Description,
                DurationSeconds = x.DurationSeconds,
                AudioUrl = x.AudioUrl,
                Status = x.Status,

                PublishDate = x.PublishedAt,
                PlayCount = x.PlayCount,
                Sort = x.Sort
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<PodcastEpisodeDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PodcastEpisodeDto?> GetEpisodeAsync(Guid podcastId, Guid episodeId, Guid? userId)
    {
        var podcast = await db.Queryable<PodcastInfo>().Where(x => x.Id == podcastId).FirstAsync();
        if (podcast == null) return null;
        var canSeeDraft = userId.HasValue && podcast.AuthorId == userId.Value;
        return await db.Queryable<PodcastEpisode>()
            .Where(x => x.Id == episodeId && x.PodcastId == podcastId &&
                        (x.Status == PodcastStatuses.Published || canSeeDraft))
            .Select(x => new PodcastEpisodeDto
            {
                Id = x.Id,
                PodcastId = x.PodcastId,
                Title = x.Title,
                Description = x.Description,
                DurationSeconds = x.DurationSeconds,
                AudioUrl = x.AudioUrl,
                Status = x.Status,
                PublishDate = x.PublishedAt,
                PlayCount = x.PlayCount,
                Sort = x.Sort
            }).FirstAsync();
    }


    public async Task<Guid> SaveAsync(SavePodcastInput input, Guid userId)
    {
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("播客标题不能为空。");
        ValidateStatus(input.Status);
        if (input.CategoryId.HasValue &&
            !await db.Queryable<PodcastCategory>().AnyAsync(x => x.Id == input.CategoryId.Value && x.Enabled))
            throw new UserFriendlyException("播客分类不存在或已停用。");
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<PodcastInfo>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("播客不存在。");
        if (current != null && current.AuthorId != userId) throw new AbpAuthorizationException("只能编辑自己的播客。");

        var fileIds = new List<Guid>();
        if (StorageService.TryGetFileIdFromContentUrl(input.Cover, out var coverFileId)) fileIds.Add(coverFileId);
        var publishedAt = input.Status == PodcastStatuses.Published ? current?.PublishedAt ?? now : current?.PublishedAt;
        await unitOfWork.BeginAsync();
        try
        {
            if (current == null)
            {
                await db.Insertable(new PodcastInfo
                {
                    Id = id, AuthorId = userId, CategoryId = input.CategoryId, Title = title,
                    Cover = NormalizeOptional(input.Cover), Description = NormalizeOptional(input.Description),
                    Status = input.Status, PublishedAt = publishedAt, CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<PodcastInfo>()
                    .SetColumns(x => new PodcastInfo
                    {
                        CategoryId = input.CategoryId, Title = title, Cover = NormalizeOptional(input.Cover),
                        Description = NormalizeOptional(input.Description), Status = input.Status,
                        PublishedAt = publishedAt, UpdatedAt = now
                    }).Where(x => x.Id == id).ExecuteCommandAsync();
            }
            await storageService.SyncRelationsAsync("podcast", id, fileIds, userId);
            if (input.Status == PodcastStatuses.Published)
            {
                await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
                {
                    ContentType = SearchContentTypes.Podcast,
                    ContentId = id,
                    Title = title,
                    Summary = NormalizeOptional(input.Description),
                    Cover = NormalizeOptional(input.Cover),
                    AuthorId = userId,
                    PublishedAt = now
                });
            }
            else
            {
                await searchIndexWriter.RemoveAsync(SearchContentTypes.Podcast, id);
            }
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> SaveEpisodeAsync(Guid podcastId, SavePodcastEpisodeInput input, Guid userId)
    {
        var podcast = await GetOwnedPodcastAsync(podcastId, userId);
        var title = input.Title.Trim();
        var audioUrl = input.AudioUrl.Trim();
        if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(audioUrl))
            throw new UserFriendlyException("单集标题和音频地址不能为空。");
        if (input.DurationSeconds < 0) throw new UserFriendlyException("音频时长不能小于 0。");
        ValidateStatus(input.Status);
        var id = input.Id ?? IdGenerator.New();
        var current = input.Id.HasValue ? await db.Queryable<PodcastEpisode>().Where(x => x.Id == id && x.PodcastId == podcastId).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("播客单集不存在。");
        var now = DateTime.UtcNow;
        var publishedAt = input.Status == PodcastStatuses.Published ? current?.PublishedAt ?? now : current?.PublishedAt;
        var fileIds = new List<Guid>();
        if (StorageService.TryGetFileIdFromContentUrl(audioUrl, out var audioFileId)) fileIds.Add(audioFileId);

        await unitOfWork.BeginAsync();
        try
        {
            if (current == null)
            {
                await db.Insertable(new PodcastEpisode
                {
                    Id = id, PodcastId = podcastId, Title = title, Description = NormalizeOptional(input.Description),
                    AudioUrl = audioUrl, DurationSeconds = input.DurationSeconds, Sort = input.Sort,
                    Status = input.Status, PublishedAt = publishedAt, CreatedAt = now
                }).ExecuteCommandAsync();
                await db.Updateable<PodcastInfo>()
                    .SetColumns(x => new PodcastInfo { EpisodeCount = x.EpisodeCount + 1, UpdatedAt = now })
                    .Where(x => x.Id == podcastId).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<PodcastEpisode>()
                    .SetColumns(x => new PodcastEpisode
                    {
                        Title = title, Description = NormalizeOptional(input.Description), AudioUrl = audioUrl,
                        DurationSeconds = input.DurationSeconds, Sort = input.Sort, Status = input.Status,
                        PublishedAt = publishedAt, UpdatedAt = now
                    }).Where(x => x.Id == id).ExecuteCommandAsync();
                await db.Updateable<PodcastInfo>().SetColumns(x => x.UpdatedAt == now).Where(x => x.Id == podcastId).ExecuteCommandAsync();
            }
            await storageService.SyncRelationsAsync("podcast-episode", id, fileIds, userId);
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteEpisodeAsync(Guid podcastId, Guid episodeId, Guid userId)
    {
        await GetOwnedPodcastAsync(podcastId, userId);
        var exists = await db.Queryable<PodcastEpisode>().AnyAsync(x => x.Id == episodeId && x.PodcastId == podcastId);
        if (!exists) return;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<PodcastEpisode>().Where(x => x.Id == episodeId && x.PodcastId == podcastId).ExecuteCommandAsync();
            await db.Updateable<PodcastInfo>()
                .SetColumns(x => new PodcastInfo { EpisodeCount = x.EpisodeCount - 1, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == podcastId && x.EpisodeCount > 0).ExecuteCommandAsync();
            await storageService.RemoveRelationsAsync("podcast-episode", episodeId);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task AddEpisodePlayAsync(Guid episodeId)
    {
        await db.Updateable<PodcastEpisode>()
            .SetColumns(x => x.PlayCount == x.PlayCount + 1)
            .Where(x => x.Id == episodeId && x.Status == PodcastStatuses.Published)
            .ExecuteCommandAsync();
    }

    public async Task<TogglePodcastSubscribeDto> ToggleSubscribeAsync(Guid podcastId, Guid userId)
    {
        if (!await db.Queryable<PodcastInfo>().AnyAsync(x => x.Id == podcastId && x.Status == PodcastStatuses.Published))
            throw new UserFriendlyException("播客不存在或未发布。");
        var active = !await db.Queryable<PodcastSubscribe>().AnyAsync(x => x.PodcastId == podcastId && x.UserId == userId);
        await unitOfWork.BeginAsync();
        try
        {
            if (active)
            {
                await db.Insertable(new PodcastSubscribe { PodcastId = podcastId, UserId = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
                await db.Updateable<PodcastInfo>().SetColumns(x => x.SubscribeCount == x.SubscribeCount + 1).Where(x => x.Id == podcastId).ExecuteCommandAsync();
            }
            else
            {
                await db.Deleteable<PodcastSubscribe>().Where(x => x.PodcastId == podcastId && x.UserId == userId).ExecuteCommandAsync();
                await db.Updateable<PodcastInfo>().SetColumns(x => x.SubscribeCount == x.SubscribeCount - 1)
                    .Where(x => x.Id == podcastId && x.SubscribeCount > 0).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
        var count = await db.Queryable<PodcastInfo>().Where(x => x.Id == podcastId).Select(x => x.SubscribeCount).FirstAsync();
        return new TogglePodcastSubscribeDto { Active = active, Count = count };
    }

    public async Task<PageResult<PodcastDto>> GetSubscriptionsAsync(PageRequest input, Guid userId)
    {
        var query = db.Queryable<PodcastSubscribe, PodcastInfo, SUser, SUserInfo>((subscribe, podcast, user, info) => new object[]
            {
                JoinType.Inner, subscribe.PodcastId == podcast.Id,
                JoinType.Inner, podcast.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .Where((subscribe, podcast, user, info) => subscribe.UserId == userId && podcast.Status == PodcastStatuses.Published)
            .OrderBy((subscribe, podcast, user, info) => subscribe.CreatedAt, OrderByType.Desc)
            .Select((subscribe, podcast, user, info) => new PodcastDto
            {
                Id = podcast.Id, Title = podcast.Title, AuthorId = podcast.AuthorId,
                Author = info.Nickname ?? info.Name ?? user.Account, Cover = podcast.Cover,
                Description = podcast.Description, CategoryId = podcast.CategoryId, Status = podcast.Status, EpisodeCount = podcast.EpisodeCount,
                SubscribeCount = podcast.SubscribeCount, Subscribed = true,
                UpdatedAt = podcast.UpdatedAt ?? podcast.PublishedAt ?? podcast.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<PodcastDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task<PodcastInfo> GetOwnedPodcastAsync(Guid id, Guid userId)
    {
        var podcast = await db.Queryable<PodcastInfo>().Where(x => x.Id == id).FirstAsync();
        if (podcast == null) throw new UserFriendlyException("播客不存在。");
        if (podcast.AuthorId != userId) throw new AbpAuthorizationException("只能维护自己的播客。");
        return podcast;
    }

    private static void ValidateStatus(short status)
    {
        if (status is not (PodcastStatuses.Draft or PodcastStatuses.Published))
            throw new UserFriendlyException("播客状态无效。");
    }

    private static string? NormalizeOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
