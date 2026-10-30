using Hui.Core.Identifiers;
using Hui.Core.Literature.Entities;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Literature;

public class LiteratureService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter) : ILiteratureService, ITransientDependency
{
    public async Task<Guid> CreateWorkAsync(Guid authorId, CreateWorkInput input)
    {
        var now = DateTime.UtcNow;
        var workId = IdGenerator.New();
        var work = new LiteratureWork
        {
            Id = workId,
            AuthorId = authorId,
            Title = input.Title.Trim(),
            Summary = input.Summary?.Trim(),
            CoverFileId = input.CoverFileId,
            CategoryName = string.IsNullOrWhiteSpace(input.CategoryName) ? "default" : input.CategoryName.Trim(),
            Status = LiteratureStatuses.Draft,
            TotalWords = 0,
            ChapterCount = 0,
            ViewCount = 0,
            Revision = 1,
            CreatedAt = now,
            UpdatedAt = now
        };

        var defaultVolume = new LiteratureVolume
        {
            Id = IdGenerator.New(),
            WorkId = workId,
            Title = "正文卷",
            SortOrder = 1,
            CreatedAt = now,
            UpdatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(work).ExecuteCommandAsync();
            await db.Insertable(defaultVolume).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return workId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateWorkAsync(Guid id, Guid authorId, UpdateWorkInput input)
    {
        var work = await db.Queryable<LiteratureWork>().InSingleAsync(id)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权修改他人的作品。");

        var now = DateTime.UtcNow;
        await db.Updateable<LiteratureWork>()
            .SetColumns(x => new LiteratureWork
            {
                Title = input.Title.Trim(),
                Summary = input.Summary == null ? null : input.Summary.Trim(),
                CoverFileId = input.CoverFileId,
                CategoryName = string.IsNullOrWhiteSpace(input.CategoryName) ? "default" : input.CategoryName.Trim(),
                UpdatedAt = now
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
    }

    public async Task<PageResult<WorkListDto>> GetWorksAsync(WorkQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<LiteratureWork>()
            .Where(x => x.Status == LiteratureStatuses.Published)
            .WhereIF(!string.IsNullOrWhiteSpace(input.CategoryName), x => x.CategoryName == input.CategoryName!.Trim())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!.Trim()) || x.Summary!.Contains(input.Keyword!.Trim()));

        query = input.Sort?.Trim().ToLowerInvariant() switch
        {
            "hot" => query.OrderByDescending(x => x.ViewCount),
            "words" => query.OrderByDescending(x => x.TotalWords),
            _ => query.OrderByDescending(x => x.CreatedAt)
        };

        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var authorIds = rows.Select(x => x.AuthorId).Distinct().ToList();

        var authors = authorIds.Count > 0
            ? await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
                .Where((u, i) => authorIds.Contains(u.Id))
                .Select((u, i) => new { u.Id, u.Account, Name = i.Nickname ?? i.Name ?? u.Account, i.Avatar })
                .ToListAsync()
            : [];
        var authorDict = authors.ToDictionary(x => x.Id, x => (Name: x.Name, Avatar: x.Avatar));

        var dtos = rows.Select(x =>
        {
            var author = authorDict.GetValueOrDefault(x.AuthorId);
            return new WorkListDto
            {
                Id = x.Id,
                AuthorId = x.AuthorId,
                AuthorName = author.Name ?? string.Empty,
                AuthorAvatar = author.Avatar,
                Title = x.Title,
                Summary = x.Summary,
                CoverFileId = x.CoverFileId,
                CategoryName = x.CategoryName,
                Status = x.Status,
                TotalWords = x.TotalWords,
                ChapterCount = x.ChapterCount,
                ViewCount = x.ViewCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            };
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<WorkListDto>> GetMyWorksAsync(Guid authorId, PageRequest input)
    {
        RefAsync<int> total = 0;
        var rows = await db.Queryable<LiteratureWork>()
            .Where(x => x.AuthorId == authorId)
            .OrderByDescending(x => x.CreatedAt)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        var author = await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
            .Where((u, i) => u.Id == authorId)
            .Select((u, i) => new { u.Id, Name = i.Nickname ?? i.Name ?? u.Account, i.Avatar })
            .FirstAsync();

        var authorName = author?.Name ?? string.Empty;
        var authorAvatar = author?.Avatar;

        var dtos = rows.Select(x => new WorkListDto
        {
            Id = x.Id,
            AuthorId = x.AuthorId,
            AuthorName = authorName,
            AuthorAvatar = authorAvatar,
            Title = x.Title,
            Summary = x.Summary,
            CoverFileId = x.CoverFileId,
            CategoryName = x.CategoryName,
            Status = x.Status,
            TotalWords = x.TotalWords,
            ChapterCount = x.ChapterCount,
            ViewCount = x.ViewCount,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WorkDetailDto> GetWorkDetailAsync(Guid id, Guid? currentUserId)
    {
        var work = await db.Queryable<LiteratureWork>().InSingleAsync(id)
            ?? throw new UserFriendlyException("作品不存在。");

        var isAuthor = currentUserId.HasValue && work.AuthorId == currentUserId.Value;
        if (work.Status != LiteratureStatuses.Published && !isAuthor)
            throw new UserFriendlyException("该作品尚未公开发布或已下架。");

        // 异步更新浏览量
        await db.Updateable<LiteratureWork>()
            .SetColumns(x => new LiteratureWork { ViewCount = x.ViewCount + 1 })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();

        var author = await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
            .Where((u, i) => u.Id == work.AuthorId)
            .Select((u, i) => new { u.Id, Name = i.Nickname ?? i.Name ?? u.Account, i.Avatar })
            .FirstAsync();

        var volumes = await db.Queryable<LiteratureVolume>()
            .Where(x => x.WorkId == id)
            .OrderBy(x => x.SortOrder)
            .ToListAsync();

        var chapterQuery = db.Queryable<LiteratureChapter>().Where(x => x.WorkId == id);
        if (!isAuthor)
        {
            chapterQuery = chapterQuery.Where(x => x.Status == LiteratureStatuses.Published);
        }
        var chapters = await chapterQuery.OrderBy(x => x.SortOrder).ToListAsync();
        var chapterGroup = chapters.GroupBy(x => x.VolumeId).ToDictionary(g => g.Key, g => g.ToList());

        var volumeDtos = volumes.Select(v => new VolumeDto
        {
            Id = v.Id,
            WorkId = v.WorkId,
            Title = v.Title,
            SortOrder = v.SortOrder,
            Chapters = chapterGroup.GetValueOrDefault(v.Id, []).Select(c => new ChapterSummaryDto
            {
                Id = c.Id,
                WorkId = c.WorkId,
                VolumeId = c.VolumeId,
                Title = c.Title,
                SortOrder = c.SortOrder,
                WordCount = c.WordCount,
                Status = c.Status,
                PublishedAt = c.PublishedAt
            }).ToList()
        }).ToList();

        var inBookshelf = false;
        Guid? readingChapterId = null;
        int? readingPosition = null;

        if (currentUserId.HasValue)
        {
            inBookshelf = await db.Queryable<LiteratureBookshelf>().AnyAsync(x => x.UserId == currentUserId.Value && x.WorkId == id);
            var progress = await db.Queryable<LiteratureReadingProgress>().FirstAsync(x => x.UserId == currentUserId.Value && x.WorkId == id);
            if (progress != null)
            {
                readingChapterId = progress.ChapterId;
                readingPosition = progress.Position;
            }
        }

        var favoriteCount = await db.Queryable<LiteratureBookshelf>().CountAsync(x => x.WorkId == id);
        var commentCount = await db.Queryable<LiteratureComment>().CountAsync(x => x.WorkId == id && x.Status == LiteratureCommentStatuses.Visible);

        return new WorkDetailDto
        {
            Id = work.Id,
            AuthorId = work.AuthorId,
            AuthorName = author?.Name ?? string.Empty,
            AuthorAvatar = author?.Avatar,
            Title = work.Title,
            Summary = work.Summary,
            CoverFileId = work.CoverFileId,
            CategoryName = work.CategoryName,
            Status = work.Status,
            TotalWords = work.TotalWords,
            ChapterCount = work.ChapterCount,
            ViewCount = work.ViewCount,
            FavoriteCount = favoriteCount,
            CommentCount = commentCount,
            Revision = work.Revision,
            InBookshelf = inBookshelf,
            ReadingChapterId = readingChapterId,
            ReadingPosition = readingPosition,
            CreatedAt = work.CreatedAt,
            UpdatedAt = work.UpdatedAt,
            Volumes = volumeDtos
        };
    }

    public async Task<Guid> CreateVolumeAsync(Guid workId, Guid authorId, CreateVolumeInput input)
    {
        var work = await db.Queryable<LiteratureWork>().InSingleAsync(workId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权操作他人的作品。");

        var now = DateTime.UtcNow;
        var volume = new LiteratureVolume
        {
            Id = IdGenerator.New(),
            WorkId = workId,
            Title = input.Title.Trim(),
            SortOrder = input.SortOrder,
            CreatedAt = now,
            UpdatedAt = now
        };

        await db.Insertable(volume).ExecuteCommandAsync();
        return volume.Id;
    }

    public async Task UpdateVolumeAsync(Guid id, Guid authorId, UpdateVolumeInput input)
    {
        var volume = await db.Queryable<LiteratureVolume>().InSingleAsync(id)
            ?? throw new UserFriendlyException("分卷不存在。");

        var work = await db.Queryable<LiteratureWork>().InSingleAsync(volume.WorkId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权操作他人的作品。");

        var now = DateTime.UtcNow;
        await db.Updateable<LiteratureVolume>()
            .SetColumns(x => new LiteratureVolume
            {
                Title = input.Title.Trim(),
                SortOrder = input.SortOrder,
                UpdatedAt = now
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
    }

    public async Task<Guid> CreateChapterAsync(Guid workId, Guid authorId, CreateChapterInput input)
    {
        var work = await db.Queryable<LiteratureWork>().InSingleAsync(workId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权操作他人的作品。");

        var volume = await db.Queryable<LiteratureVolume>().InSingleAsync(input.VolumeId)
            ?? throw new UserFriendlyException("指定的分卷不存在。");

        if (volume.WorkId != workId)
            throw new UserFriendlyException("分卷不属于该作品。");

        var now = DateTime.UtcNow;
        var chapterId = IdGenerator.New();
        var content = input.Content ?? string.Empty;
        var chapter = new LiteratureChapter
        {
            Id = chapterId,
            WorkId = workId,
            VolumeId = input.VolumeId,
            Title = input.Title.Trim(),
            SortOrder = input.SortOrder,
            WordCount = content.Length,
            Status = LiteratureStatuses.Draft,
            DraftContent = content,
            PublishedContent = string.Empty,
            PublishedAt = null,
            Revision = 1,
            CreatedAt = now,
            UpdatedAt = now
        };

        await db.Insertable(chapter).ExecuteCommandAsync();
        return chapterId;
    }

    public async Task SaveChapterDraftAsync(Guid id, Guid authorId, SaveChapterDraftInput input)
    {
        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(id)
            ?? throw new UserFriendlyException("章节不存在。");

        var work = await db.Queryable<LiteratureWork>().InSingleAsync(chapter.WorkId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权操作他人的作品。");

        if (chapter.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("章节草稿版本已变化，请刷新后重试。");

        var now = DateTime.UtcNow;
        var content = input.Content ?? string.Empty;

        var changed = await db.Updateable<LiteratureChapter>()
            .SetColumns(x => new LiteratureChapter
            {
                Title = input.Title.Trim(),
                SortOrder = input.SortOrder,
                DraftContent = content,
                WordCount = content.Length,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();

        if (changed == 0)
            throw new UserFriendlyException("并发更新冲突，请刷新后重试。");
    }

    public async Task<ChapterDraftDto> GetChapterDraftAsync(Guid id, Guid authorId)
    {
        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(id)
            ?? throw new UserFriendlyException("章节不存在。");

        var work = await db.Queryable<LiteratureWork>().InSingleAsync(chapter.WorkId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权操作他人的作品。");

        return new ChapterDraftDto
        {
            Title = chapter.Title,
            SortOrder = chapter.SortOrder,
            DraftContent = chapter.DraftContent,
            Revision = chapter.Revision
        };
    }

    public async Task PublishChapterAsync(Guid id, Guid authorId, PublishChapterInput input)
    {
        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(id)
            ?? throw new UserFriendlyException("章节不存在。");

        var work = await db.Queryable<LiteratureWork>().InSingleAsync(chapter.WorkId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.AuthorId != authorId)
            throw new UserFriendlyException("无权操作他人的作品。");

        if (work.Status == LiteratureStatuses.Hidden)
            throw new UserFriendlyException("该作品已下架，暂无法发布章节。");

        if (chapter.Status == LiteratureStatuses.Hidden)
            throw new UserFriendlyException("该章节已下架，暂无法再次发布。");

        if (chapter.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("章节版本已变化，请刷新后重试。");

        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<LiteratureChapter>()
                .SetColumns(x => new LiteratureChapter
                {
                    Status = LiteratureStatuses.Published,
                    PublishedContent = x.DraftContent,
                    PublishedAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();

            if (changed == 0)
                throw new UserFriendlyException("并发更新冲突，请刷新后重试。");

            // 重新聚合作品总字数和已发布章节数
            var publishedChapters = await db.Queryable<LiteratureChapter>()
                .Where(x => x.WorkId == work.Id && x.Status == LiteratureStatuses.Published)
                .ToListAsync();

            var totalWords = publishedChapters.Sum(x => x.WordCount);
            var chapterCount = publishedChapters.Count;

            await db.Updateable<LiteratureWork>()
                .SetColumns(x => new LiteratureWork
                {
                    Status = LiteratureStatuses.Published,
                    TotalWords = totalWords,
                    ChapterCount = chapterCount,
                    UpdatedAt = now
                })
                .Where(x => x.Id == work.Id)
                .ExecuteCommandAsync();

            // 向收藏该作品的书架读者推送更新通知
            var readerIds = await db.Queryable<LiteratureBookshelf>()
                .Where(b => b.WorkId == work.Id && b.UserId != authorId)
                .Select(b => b.UserId)
                .ToListAsync();

            if (readerIds.Count > 0)
            {
                var notifications = readerIds.Select(readerId => new SNotification
                {
                    Id = IdGenerator.New(),
                    UserId = readerId,
                    Title = $"您收藏的小说【{work.Title}】更新了新章节",
                    Content = $"最新章节：{chapter.Title}",
                    Type = NotificationTypes.System,
                    IsRead = false,
                    CreatedAt = now
                }).ToList();

                await db.Insertable(notifications).ExecuteCommandAsync();
            }

            // 搜索投影走同一数据库事务。写在提交前，失败才能连同章节、字数和通知一起回滚。
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Literature,
                ContentId = work.Id,
                Title = work.Title,
                Summary = work.Summary,
                Keywords = work.CategoryName,
                AuthorId = work.AuthorId,
                PublishedAt = now
            });

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<ChapterDetailDto> GetChapterDetailAsync(Guid id, Guid? currentUserId)
    {
        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(id)
            ?? throw new UserFriendlyException("章节不存在。");

        var work = await db.Queryable<LiteratureWork>().InSingleAsync(chapter.WorkId)
            ?? throw new UserFriendlyException("作品不存在。");

        var isAuthor = currentUserId.HasValue && work.AuthorId == currentUserId.Value;

        if (work.Status != LiteratureStatuses.Published && !isAuthor)
            throw new UserFriendlyException("该作品尚未公开发布或已下架。");

        if (chapter.Status != LiteratureStatuses.Published && !isAuthor)
            throw new UserFriendlyException("该章节尚未公开或已下架。");

        var volume = await db.Queryable<LiteratureVolume>().InSingleAsync(chapter.VolumeId);

        // 获取上一章和下一章
        var allChapters = await db.Queryable<LiteratureChapter>()
            .Where(x => x.WorkId == work.Id)
            .WhereIF(!isAuthor, x => x.Status == LiteratureStatuses.Published)
            .OrderBy(x => x.SortOrder)
            .Select(x => new { x.Id, x.SortOrder })
            .ToListAsync();

        var currentIndex = allChapters.FindIndex(x => x.Id == id);
        Guid? prevId = currentIndex > 0 ? allChapters[currentIndex - 1].Id : null;
        Guid? nextId = (currentIndex >= 0 && currentIndex < allChapters.Count - 1) ? allChapters[currentIndex + 1].Id : null;

        var content = (isAuthor && chapter.Status == LiteratureStatuses.Draft)
            ? chapter.DraftContent
            : chapter.PublishedContent;

        if (!isAuthor && work.Status == LiteratureStatuses.Published)
        {
            await db.Updateable<LiteratureWork>()
                .SetColumns(w => w.ViewCount == w.ViewCount + 1)
                .Where(w => w.Id == work.Id)
                .ExecuteCommandAsync();
        }

        return new ChapterDetailDto
        {
            Id = chapter.Id,
            WorkId = work.Id,
            WorkTitle = work.Title,
            VolumeId = volume?.Id ?? Guid.Empty,
            VolumeTitle = volume?.Title ?? string.Empty,
            Title = chapter.Title,
            SortOrder = chapter.SortOrder,
            WordCount = chapter.WordCount,
            Status = chapter.Status,
            Content = content,
            PublishedAt = chapter.PublishedAt,
            Revision = chapter.Revision,
            PrevChapterId = prevId,
            NextChapterId = nextId
        };
    }

    public async Task AddToBookshelfAsync(Guid workId, Guid userId)
    {
        var exists = await db.Queryable<LiteratureBookshelf>().AnyAsync(x => x.UserId == userId && x.WorkId == workId);
        if (exists) return;

        var bookshelf = new LiteratureBookshelf
        {
            Id = IdGenerator.New(),
            UserId = userId,
            WorkId = workId,
            CreatedAt = DateTime.UtcNow
        };
        await db.Insertable(bookshelf).ExecuteCommandAsync();
    }

    public async Task RemoveFromBookshelfAsync(Guid workId, Guid userId)
    {
        await db.Deleteable<LiteratureBookshelf>()
            .Where(x => x.UserId == userId && x.WorkId == workId)
            .ExecuteCommandAsync();
    }

    public async Task<List<BookshelfItemDto>> GetMyBookshelfAsync(Guid userId)
    {
        var shelfItems = await db.Queryable<LiteratureBookshelf>()
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();

        if (shelfItems.Count == 0) return [];

        var workIds = shelfItems.Select(x => x.WorkId).Distinct().ToList();
        var works = await db.Queryable<LiteratureWork>().Where(x => workIds.Contains(x.Id)).ToListAsync();
        var workDict = works.ToDictionary(x => x.Id);

        var authorIds = works.Select(x => x.AuthorId).Distinct().ToList();
        var authors = authorIds.Count > 0
            ? await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
                .Where((u, i) => authorIds.Contains(u.Id))
                .Select((u, i) => new { u.Id, Name = i.Nickname ?? i.Name ?? u.Account })
                .ToListAsync()
            : [];
        var authorDict = authors.ToDictionary(x => x.Id, x => x.Name);

        var progresses = await db.Queryable<LiteratureReadingProgress>()
            .Where(x => x.UserId == userId && workIds.Contains(x.WorkId))
            .ToListAsync();
        var progressDict = progresses.ToDictionary(x => x.WorkId);

        var latestChapters = await db.Queryable<LiteratureChapter>()
            .Where(x => workIds.Contains(x.WorkId) && x.Status == LiteratureStatuses.Published)
            .OrderByDescending(x => x.SortOrder)
            .ToListAsync();
        var latestChapterDict = latestChapters.GroupBy(x => x.WorkId).ToDictionary(g => g.Key, g => g.First().Title);

        var progressChapterIds = progresses.Select(x => x.ChapterId).Distinct().ToList();
        var progressChapters = progressChapterIds.Count > 0
            ? await db.Queryable<LiteratureChapter>().Where(x => progressChapterIds.Contains(x.Id)).ToListAsync()
            : [];
        var progressChapterDict = progressChapters.ToDictionary(x => x.Id, x => x.Title);

        return shelfItems.Select(s =>
        {
            var work = workDict.GetValueOrDefault(s.WorkId);
            var authorName = work != null ? authorDict.GetValueOrDefault(work.AuthorId, string.Empty) : string.Empty;
            var progress = progressDict.GetValueOrDefault(s.WorkId);
            var readingTitle = progress != null ? progressChapterDict.GetValueOrDefault(progress.ChapterId) : null;

            return new BookshelfItemDto
            {
                Id = s.Id,
                WorkId = s.WorkId,
                WorkTitle = work?.Title ?? string.Empty,
                CoverFileId = work?.CoverFileId,
                CategoryName = work?.CategoryName ?? string.Empty,
                AuthorName = authorName,
                LatestChapterTitle = latestChapterDict.GetValueOrDefault(s.WorkId),
                ReadingChapterTitle = readingTitle,
                ReadingPosition = progress?.Position,
                JoinedAt = s.CreatedAt
            };
        }).ToList();
    }

    public async Task SaveProgressAsync(Guid userId, SaveProgressInput input)
    {
        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(input.ChapterId)
            ?? throw new UserFriendlyException("章节不存在。");

        if (chapter.WorkId != input.WorkId)
            throw new UserFriendlyException("指定章节不属于该作品。");

        var now = DateTime.UtcNow;
        var existing = await db.Queryable<LiteratureReadingProgress>()
            .FirstAsync(x => x.UserId == userId && x.WorkId == input.WorkId);

        if (existing != null)
        {
            await db.Updateable<LiteratureReadingProgress>()
                .SetColumns(x => new LiteratureReadingProgress
                {
                    ChapterId = input.ChapterId,
                    Position = input.Position,
                    UpdatedAt = now
                })
                .Where(x => x.Id == existing.Id)
                .ExecuteCommandAsync();
        }
        else
        {
            var record = new LiteratureReadingProgress
            {
                Id = IdGenerator.New(),
                UserId = userId,
                WorkId = input.WorkId,
                ChapterId = input.ChapterId,
                Position = input.Position,
                UpdatedAt = now
            };
            await db.Insertable(record).ExecuteCommandAsync();
        }
    }

    public async Task<ReadingProgressDto?> GetProgressAsync(Guid workId, Guid userId)
    {
        var progress = await db.Queryable<LiteratureReadingProgress>()
            .FirstAsync(x => x.UserId == userId && x.WorkId == workId);

        if (progress == null) return null;

        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(progress.ChapterId);

        return new ReadingProgressDto
        {
            WorkId = progress.WorkId,
            ChapterId = progress.ChapterId,
            ChapterTitle = chapter?.Title ?? string.Empty,
            Position = progress.Position,
            UpdatedAt = progress.UpdatedAt
        };
    }

    public async Task<Guid> CreateCommentAsync(Guid userId, CreateLiteratureCommentInput input)
    {
        var work = await db.Queryable<LiteratureWork>().InSingleAsync(input.WorkId)
            ?? throw new UserFriendlyException("作品不存在。");

        if (work.Status != LiteratureStatuses.Published)
            throw new UserFriendlyException("未公开发布的作品不支持发表评论。");

        if (input.ChapterId.HasValue)
        {
            var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(input.ChapterId.Value)
                ?? throw new UserFriendlyException("章节不存在。");
            if (chapter.WorkId != input.WorkId || chapter.Status != LiteratureStatuses.Published)
                throw new UserFriendlyException("指定的章节不存在或未发布。");
        }

        Guid? rootId = null;
        if (input.ParentId.HasValue)
        {
            var parent = await db.Queryable<LiteratureComment>().InSingleAsync(input.ParentId.Value)
                ?? throw new UserFriendlyException("回复的评论不存在。");
            rootId = parent.RootId ?? parent.Id;
        }

        var comment = new LiteratureComment
        {
            Id = IdGenerator.New(),
            WorkId = input.WorkId,
            ChapterId = input.ChapterId,
            UserId = userId,
            ParentId = input.ParentId,
            RootId = rootId,
            Content = input.Content.Trim(),
            LikeCount = 0,
            ReplyCount = 0,
            IsTop = false,
            Status = LiteratureCommentStatuses.Visible,
            CreatedAt = DateTime.UtcNow
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(comment).ExecuteCommandAsync();
            if (input.ParentId.HasValue)
            {
                await db.Updateable<LiteratureComment>()
                    .SetColumns(c => c.ReplyCount == c.ReplyCount + 1)
                    .Where(c => c.Id == input.ParentId.Value || (rootId.HasValue && c.Id == rootId.Value))
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        return comment.Id;
    }

    public async Task<PageResult<LiteratureCommentDto>> GetCommentsAsync(LiteratureCommentQueryInput input, Guid? currentUserId)
    {
        var query = db.Queryable<LiteratureComment>()
            .Where(c => c.WorkId == input.WorkId && c.Status == LiteratureCommentStatuses.Visible)
            .WhereIF(input.ChapterId.HasValue, c => c.ChapterId == input.ChapterId)
            .WhereIF(input.RootId.HasValue, c => c.RootId == input.RootId || c.Id == input.RootId);

        query = input.Sort?.ToLowerInvariant() switch
        {
            "hot" => query.OrderBy(c => c.IsTop, OrderByType.Desc).OrderBy(c => c.LikeCount, OrderByType.Desc).OrderBy(c => c.CreatedAt, OrderByType.Desc),
            _ => query.OrderBy(c => c.IsTop, OrderByType.Desc).OrderBy(c => c.CreatedAt, OrderByType.Desc)
        };

        RefAsync<int> total = 0;
        var list = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (list.Count == 0)
            return new PageResult<LiteratureCommentDto>([], total.Value, input.PageIndex, input.PageSize);

        var userIds = list.Select(c => c.UserId).Distinct().ToList();
        var users = await db.Queryable<SUser, SUserInfo>((u, info) => new JoinQueryInfos(JoinType.Left, u.Id == info.UserId))
            .Where((u, info) => userIds.Contains(u.Id))
            .Select((u, info) => new
            {
                u.Id,
                u.Account,
                u.LoginName,
                info.Name,
                info.Nickname,
                info.Avatar
            })
            .ToListAsync();
        var userMap = users.ToDictionary(u => u.Id);

        var chapterIds = list.Where(c => c.ChapterId.HasValue).Select(c => c.ChapterId!.Value).Distinct().ToList();
        var chapters = chapterIds.Count > 0
            ? await db.Queryable<LiteratureChapter>().Where(c => chapterIds.Contains(c.Id)).Select(c => new { c.Id, c.Title }).ToListAsync()
            : [];
        var chapterMap = chapters.ToDictionary(c => c.Id, c => c.Title);

        var likedCommentIds = new HashSet<Guid>();
        if (currentUserId.HasValue)
        {
            var commentIds = list.Select(c => c.Id).ToList();
            var likes = await db.Queryable<LiteratureCommentLike>()
                .Where(l => l.UserId == currentUserId.Value && commentIds.Contains(l.CommentId))
                .Select(l => l.CommentId)
                .ToListAsync();
            likedCommentIds = likes.ToHashSet();
        }

        var dtos = list.Select(c =>
        {
            var userName = c.UserId.ToString();
            string? userAvatar = null;
            if (userMap.TryGetValue(c.UserId, out var u))
            {
                userName = !string.IsNullOrWhiteSpace(u.Nickname) ? u.Nickname.Trim()
                    : !string.IsNullOrWhiteSpace(u.Name) ? u.Name.Trim()
                    : !string.IsNullOrWhiteSpace(u.LoginName) ? u.LoginName.Trim()
                    : u.Account;
                userAvatar = u.Avatar;
            }

            string? chapterTitle = null;
            if (c.ChapterId.HasValue && chapterMap.TryGetValue(c.ChapterId.Value, out var chTitle))
                chapterTitle = chTitle;

            return new LiteratureCommentDto
            {
                Id = c.Id,
                WorkId = c.WorkId,
                ChapterId = c.ChapterId,
                ChapterTitle = chapterTitle,
                UserId = c.UserId,
                UserName = userName,
                UserAvatar = userAvatar,
                ParentId = c.ParentId,
                RootId = c.RootId,
                Content = c.Content,
                LikeCount = c.LikeCount,
                ReplyCount = c.ReplyCount,
                IsLiked = likedCommentIds.Contains(c.Id),
                IsTop = c.IsTop,
                Status = c.Status,
                CreatedAt = c.CreatedAt
            };
        }).ToList();

        return new PageResult<LiteratureCommentDto>(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task LikeCommentAsync(Guid commentId, Guid userId)
    {
        var comment = await db.Queryable<LiteratureComment>().InSingleAsync(commentId)
            ?? throw new UserFriendlyException("评论不存在。");

        var exists = await db.Queryable<LiteratureCommentLike>()
            .AnyAsync(l => l.CommentId == commentId && l.UserId == userId);
        if (exists) return;

        var like = new LiteratureCommentLike
        {
            Id = IdGenerator.New(),
            CommentId = commentId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(like).ExecuteCommandAsync();
            await db.Updateable<LiteratureComment>()
                .SetColumns(c => c.LikeCount == c.LikeCount + 1)
                .Where(c => c.Id == commentId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UnlikeCommentAsync(Guid commentId, Guid userId)
    {
        var like = await db.Queryable<LiteratureCommentLike>()
            .FirstAsync(l => l.CommentId == commentId && l.UserId == userId);
        if (like == null) return;

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<LiteratureCommentLike>().Where(l => l.Id == like.Id).ExecuteCommandAsync();
            await db.Updateable<LiteratureComment>()
                .SetColumns(c => c.LikeCount == SqlFunc.IIF(c.LikeCount > 0, c.LikeCount - 1, 0))
                .Where(c => c.Id == commentId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteMyCommentAsync(Guid commentId, Guid userId)
    {
        var comment = await db.Queryable<LiteratureComment>().InSingleAsync(commentId)
            ?? throw new UserFriendlyException("评论不存在。");

        if (comment.UserId != userId)
            throw new UserFriendlyException("只能删除自己的评论。");

        await db.Updateable<LiteratureComment>()
            .SetColumns(c => c.Status == 2)
            .Where(c => c.Id == commentId)
            .ExecuteCommandAsync();
    }
}
