using Hui.Core;
using Hui.Core.Identifiers;
using Hui.Core.Literature.Entities;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Literature.Admin;

public class LiteratureAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter) : ILiteratureAdminService, ITransientDependency
{
    public async Task<PageResult<LiteratureAdminWorkDto>> GetWorksAsync(LiteratureAdminWorkQuery input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<LiteratureWork>()
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status!.Value)
            .WhereIF(input.AuthorId.HasValue, x => x.AuthorId == input.AuthorId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.CategoryName), x => x.CategoryName == input.CategoryName!.Trim())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!.Trim()) || x.Summary!.Contains(input.Keyword!.Trim()))
            .OrderByDescending(x => x.CreatedAt);

        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var authorIds = rows.Select(x => x.AuthorId).Distinct().ToList();

        var authors = authorIds.Count > 0
            ? await db.Queryable<SUser, SUserInfo>((u, i) => new object[] { JoinType.Left, u.Id == i.UserId })
                .Where((u, i) => authorIds.Contains(u.Id))
                .Select((u, i) => new { u.Id, u.Account, u.LoginName, i.Name, i.Nickname })
                .ToListAsync()
            : [];
        var authorDict = authors.ToDictionary(
            x => x.Id,
            x => (Account: x.Account, Name: UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account)));

        var dtos = rows.Select(x =>
        {
            var author = authorDict.GetValueOrDefault(x.AuthorId);
            return new LiteratureAdminWorkDto
            {
                Id = x.Id,
                AuthorId = x.AuthorId,
                AuthorAccount = author.Account ?? string.Empty,
                AuthorName = author.Name ?? string.Empty,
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

    public async Task<List<LiteratureAdminChapterDto>> GetChaptersAsync(Guid workId)
    {
        if (!await db.Queryable<LiteratureWork>().AnyAsync(x => x.Id == workId))
            throw new UserFriendlyException("作品不存在。");

        return await db.Queryable<LiteratureChapter, LiteratureVolume>((chapter, volume) => new object[]
            {
                JoinType.Inner, chapter.VolumeId == volume.Id
            })
            .Where((chapter, volume) => chapter.WorkId == workId)
            .OrderBy((chapter, volume) => volume.SortOrder)
            .OrderBy((chapter, volume) => chapter.SortOrder)
            .Select((chapter, volume) => new LiteratureAdminChapterDto
            {
                Id = chapter.Id,
                WorkId = chapter.WorkId,
                VolumeId = chapter.VolumeId,
                VolumeTitle = volume.Title,
                VolumeSort = volume.SortOrder,
                Title = chapter.Title,
                SortOrder = chapter.SortOrder,
                WordCount = chapter.WordCount,
                Status = chapter.Status,
                PublishedAt = chapter.PublishedAt
            })
            .ToListAsync();
    }

    public async Task ChangeWorkStatusAsync(Guid id, Guid operatorUserId, ChangeWorkStatusInput input)
    {
        if (!LiteratureStatuses.IsValid(input.Status))
            throw new UserFriendlyException("目标作品状态无效。");

        var work = await db.Queryable<LiteratureWork>().InSingleAsync(id)
            ?? throw new UserFriendlyException("作品不存在。");

        if (!LiteratureStatuses.CanAdminTransition(work.Status, input.Status))
            throw new UserFriendlyException($"当前作品状态（{work.Status}）不支持变更为目标状态（{input.Status}），管理端仅支持已发布与已下架之间的违规处置与恢复。");

        var now = DateTime.UtcNow;
        var audit = new LiteratureWorkAudit
        {
            Id = IdGenerator.New(),
            TargetType = "work",
            TargetId = id,
            OperatorUserId = operatorUserId,
            FromStatus = work.Status,
            ToStatus = input.Status,
            Reason = input.Reason.Trim(),
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(audit).ExecuteCommandAsync();
            await db.Updateable<LiteratureWork>()
                .SetColumns(x => new LiteratureWork
                {
                    Status = input.Status,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();

            if (input.Status == LiteratureStatuses.Hidden)
            {
                await searchIndexWriter.RemoveAsync(SearchContentTypes.Literature, id);
            }
            else if (input.Status == LiteratureStatuses.Published)
            {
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
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ChangeChapterStatusAsync(Guid id, Guid operatorUserId, ChangeChapterStatusInput input)
    {
        if (!LiteratureStatuses.IsValid(input.Status))
            throw new UserFriendlyException("目标章节状态无效。");

        var chapter = await db.Queryable<LiteratureChapter>().InSingleAsync(id)
            ?? throw new UserFriendlyException("章节不存在。");

        if (!LiteratureStatuses.CanAdminTransition(chapter.Status, input.Status))
            throw new UserFriendlyException($"当前章节状态（{chapter.Status}）不支持变更为目标状态（{input.Status}），管理端仅支持已发布与已下架之间的违规处置与恢复。");

        var now = DateTime.UtcNow;
        var audit = new LiteratureWorkAudit
        {
            Id = IdGenerator.New(),
            TargetType = "chapter",
            TargetId = id,
            OperatorUserId = operatorUserId,
            FromStatus = chapter.Status,
            ToStatus = input.Status,
            Reason = input.Reason.Trim(),
            CreatedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(audit).ExecuteCommandAsync();
            await db.Updateable<LiteratureChapter>()
                .SetColumns(x => new LiteratureChapter
                {
                    Status = input.Status,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();

            // 重新聚合作品字数
            var publishedChapters = await db.Queryable<LiteratureChapter>()
                .Where(x => x.WorkId == chapter.WorkId && x.Status == LiteratureStatuses.Published)
                .ToListAsync();

            var totalWords = publishedChapters.Sum(x => x.WordCount);
            var chapterCount = publishedChapters.Count;

            await db.Updateable<LiteratureWork>()
                .SetColumns(x => new LiteratureWork
                {
                    TotalWords = totalWords,
                    ChapterCount = chapterCount,
                    UpdatedAt = now
                })
                .Where(x => x.Id == chapter.WorkId)
                .ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<LiteratureAdminCommentDto>> GetCommentsAsync(LiteratureAdminCommentQuery input)
    {
        var query = db.Queryable<LiteratureComment, LiteratureWork>((c, w) => new JoinQueryInfos(JoinType.Inner, c.WorkId == w.Id))
            .WhereIF(input.WorkId.HasValue, (c, w) => c.WorkId == input.WorkId)
            .WhereIF(input.ChapterId.HasValue, (c, w) => c.ChapterId == input.ChapterId)
            .WhereIF(input.UserId.HasValue, (c, w) => c.UserId == input.UserId)
            .WhereIF(input.Status.HasValue, (c, w) => c.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (c, w) => c.Content.Contains(input.Keyword!))
            .OrderBy((c, w) => c.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var list = await query.Select((c, w) => new
        {
            c.Id,
            c.WorkId,
            WorkTitle = w.Title,
            c.ChapterId,
            c.UserId,
            c.Content,
            c.LikeCount,
            c.ReplyCount,
            c.IsTop,
            c.Status,
            c.CreatedAt
        }).ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (list.Count == 0)
            return new PageResult<LiteratureAdminCommentDto>([], total.Value, input.PageIndex, input.PageSize);

        var userIds = list.Select(c => c.UserId).Distinct().ToList();
        var users = await db.Queryable<SUser, SUserInfo>((u, info) => new JoinQueryInfos(JoinType.Left, u.Id == info.UserId))
            .Where((u, info) => userIds.Contains(u.Id))
            .Select((u, info) => new
            {
                u.Id,
                u.Account,
                u.LoginName,
                info.Name,
                info.Nickname
            })
            .ToListAsync();
        var userMap = users.ToDictionary(u => u.Id);

        var chapterIds = list.Where(c => c.ChapterId.HasValue).Select(c => c.ChapterId!.Value).Distinct().ToList();
        var chapters = chapterIds.Count > 0
            ? await db.Queryable<LiteratureChapter>().Where(c => chapterIds.Contains(c.Id)).Select(c => new { c.Id, c.Title }).ToListAsync()
            : [];
        var chapterMap = chapters.ToDictionary(c => c.Id, c => c.Title);

        var dtos = list.Select(c =>
        {
            var userAccount = string.Empty;
            var userName = c.UserId.ToString();
            if (userMap.TryGetValue(c.UserId, out var u))
            {
                userAccount = u.Account;
                // 管理端责任主体真实姓名优先口径：Name -> Nickname -> LoginName -> Account (严格非空白校验)
                userName = !string.IsNullOrWhiteSpace(u.Name) ? u.Name.Trim()
                    : !string.IsNullOrWhiteSpace(u.Nickname) ? u.Nickname.Trim()
                    : !string.IsNullOrWhiteSpace(u.LoginName) ? u.LoginName.Trim()
                    : u.Account;
            }

            string? chapterTitle = null;
            if (c.ChapterId.HasValue && chapterMap.TryGetValue(c.ChapterId.Value, out var chTitle))
                chapterTitle = chTitle;

            return new LiteratureAdminCommentDto
            {
                Id = c.Id,
                WorkId = c.WorkId,
                WorkTitle = c.WorkTitle,
                ChapterId = c.ChapterId,
                ChapterTitle = chapterTitle,
                UserId = c.UserId,
                UserAccount = userAccount,
                UserName = userName,
                Content = c.Content,
                LikeCount = c.LikeCount,
                ReplyCount = c.ReplyCount,
                IsTop = c.IsTop,
                Status = c.Status,
                CreatedAt = c.CreatedAt
            };
        }).ToList();

        return new PageResult<LiteratureAdminCommentDto>(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task ChangeCommentStatusAsync(Guid id, ChangeCommentStatusInput input)
    {
        var comment = await db.Queryable<LiteratureComment>().InSingleAsync(id)
            ?? throw new UserFriendlyException("评论不存在。");

        if (!LiteratureCommentStatuses.IsValid(input.Status))
            throw new UserFriendlyException("评论状态无效。");

        await db.Updateable<LiteratureComment>()
            .SetColumns(c => c.Status == input.Status)
            .Where(c => c.Id == id)
            .ExecuteCommandAsync();
    }
}
