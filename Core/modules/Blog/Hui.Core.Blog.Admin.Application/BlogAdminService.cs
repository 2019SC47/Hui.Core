using Hui.Core;
using Hui.Core.Blog.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Blog.Admin;

public sealed class BlogAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
{
    public async Task<PageResult<BlogAdminPostDto>> GetPostsAsync(BlogAdminPostQuery input)
    {
        var query = db.Queryable<BlogPost, SUser, SUserInfo>((post, user, info) => new object[]
            {
                JoinType.Inner, post.AuthorId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (post, user, info) =>
                post.Title.Contains(input.Keyword!) || post.Summary!.Contains(input.Keyword!))
            .WhereIF(input.AuthorId.HasValue, (post, user, info) => post.AuthorId == input.AuthorId)
            .WhereIF(input.Status.HasValue, (post, user, info) => post.Status == input.Status)
            .OrderBy((post, user, info) => post.CreatedAt, OrderByType.Desc)
            .Select((post, user, info) => new BlogAdminPostDto
            {
                Id = post.Id,
                AuthorId = post.AuthorId,
                AuthorName = info.Nickname ?? info.Name ?? user.Account,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                Status = post.Status,
                PublishedAt = post.PublishedAt,
                ViewCount = post.ViewCount,
                CommentCount = post.CommentCount,
                LikeCount = post.LikeCount,
                FavoriteCount = post.FavoriteCount,
                CreatedAt = post.CreatedAt,
                UpdatedAt = post.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminAuthorNamesAsync(items);
        return new PageResult<BlogAdminPostDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ApplyAdminAuthorNamesAsync(List<BlogAdminPostDto> items)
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

    public async Task ChangeStatusAsync(Guid id, short status)
    {
        if (status != BlogPostStatus.Draft && status != BlogPostStatus.Published && status != BlogPostStatus.Hidden)
        {
            throw new UserFriendlyException("无效的博客状态。");
        }

        var post = await db.Queryable<BlogPost>().Where(x => x.Id == id).FirstAsync();
        if (post == null)
        {
            throw new UserFriendlyException("博客不存在。");
        }

        var publishedAt = post.PublishedAt;
        if (status == BlogPostStatus.Published && !publishedAt.HasValue)
        {
            publishedAt = DateTime.UtcNow;
        }

        await db.Updateable<BlogPost>()
            .SetColumns(x => new BlogPost
            {
                Status = status,
                PublishedAt = publishedAt,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();

        var recommendItem = await db.Queryable<RecommendItem>()
            .Where(x => x.ContentType == RecommendContentTypes.Blog && x.ContentId == id)
            .FirstAsync();
        if (status == BlogPostStatus.Published && recommendItem == null)
        {
            await db.Insertable(new RecommendItem
            {
                Id = IdGenerator.New(),
                ContentType = RecommendContentTypes.Blog,
                ContentId = post.Id,
                AuthorId = post.AuthorId,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                PublishedAt = publishedAt ?? DateTime.UtcNow,
                Enabled = true
            }).ExecuteCommandAsync();
        }
        else if (recommendItem != null)
        {
            await db.Updateable<RecommendItem>()
                .SetColumns(x => new RecommendItem
                {
                    AuthorId = post.AuthorId,
                    Title = post.Title,
                    Summary = post.Summary,
                    Cover = post.Cover,
                    PublishedAt = publishedAt ?? post.CreatedAt,
                    Enabled = status == BlogPostStatus.Published,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == recommendItem.Id)
                .ExecuteCommandAsync();
        }

        if (status == BlogPostStatus.Published)
        {
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Blog,
                ContentId = post.Id,
                Title = post.Title,
                Summary = post.Summary,
                Cover = post.Cover,
                AuthorId = post.AuthorId,
                PublishedAt = publishedAt ?? post.CreatedAt
            });
        }
        else
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Blog, id);
        }
    }

    public async Task DeletePostAsync(Guid id)
    {
        var commentIds = await db.Queryable<BlogComment>()
            .Where(x => x.PostId == id)
            .Select(x => x.Id)
            .ToListAsync();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Blog && x.ContentId == id)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Blog, id);
            if (commentIds.Count > 0)
            {
                await db.Deleteable<BlogCommentLike>().Where(x => commentIds.Contains(x.CommentId)).ExecuteCommandAsync();
            }
            await db.Deleteable<BlogComment>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<BlogPostTag>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<BlogLike>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<BlogFavorite>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.BlogPost, id, Array.Empty<Guid>(), Guid.Empty);
            await db.Deleteable<BlogPost>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<List<BlogAdminCommentDto>> GetCommentsAsync(Guid? postId) => db.Queryable<BlogComment>()
        .WhereIF(postId.HasValue, x => x.PostId == postId)
        .OrderBy(x => x.CreatedAt, OrderByType.Desc)
        .Select(x => new BlogAdminCommentDto
        {
            Id = x.Id,
            PostId = x.PostId,
            UserId = x.UserId,
            ParentId = x.ParentId,
            ReplyUserId = x.ReplyUserId,
            Content = x.Content,
            CreatedAt = x.CreatedAt
        }).ToListAsync();

    public async Task<PageResult<BlogAdminCommentDto>> GetCommentsPageAsync(BlogAdminCommentQuery input)
    {
        var query = db.Queryable<BlogComment>()
            .WhereIF(input.PostId.HasValue, x => x.PostId == input.PostId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new BlogAdminCommentDto
            {
                Id = x.Id,
                PostId = x.PostId,
                UserId = x.UserId,
                ParentId = x.ParentId,
                ReplyUserId = x.ReplyUserId,
                Content = x.Content,
                CreatedAt = x.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<BlogAdminCommentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task DeleteCommentAsync(Guid id)
    {
        var target = await db.Queryable<BlogComment>().Where(x => x.Id == id).FirstAsync();
        if (target == null)
        {
            return;
        }

        var comments = await db.Queryable<BlogComment>().Where(x => x.PostId == target.PostId).ToListAsync();
        var ids = GetCommentTreeIds(comments, id);

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<BlogCommentLike>().Where(x => ids.Contains(x.CommentId)).ExecuteCommandAsync();
            await db.Deleteable<BlogComment>().Where(x => ids.Contains(x.Id)).ExecuteCommandAsync();
            await db.Updateable<BlogPost>()
                .SetColumns(x => x.CommentCount == x.CommentCount - ids.Count)
                .Where(x => x.Id == target.PostId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<List<BlogAdminTagDto>> GetTagsAsync() => db.Queryable<BlogTag>()
        .OrderBy(x => x.Sort)
        .Select(x => new BlogAdminTagDto { Id = x.Id, Name = x.Name, Sort = x.Sort, Enabled = x.Enabled })
        .ToListAsync();

    public async Task<Guid> SaveTagAsync(SaveBlogTagInput input)
    {
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new UserFriendlyException("标签名称不能为空。");
        }

        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<BlogTag>().AnyAsync(x => x.Id != id && x.Name == name))
        {
            throw new UserFriendlyException("标签名称已存在。");
        }

        var now = DateTime.UtcNow;
        var existing = await db.Queryable<BlogTag>().AnyAsync(x => x.Id == id);
        if (existing)
        {
            await db.Updateable<BlogTag>()
                .SetColumns(x => new BlogTag { Name = name, Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
        }
        else
        {
            await db.Insertable(new BlogTag
            {
                Id = id,
                Name = name,
                Sort = input.Sort,
                Enabled = input.Enabled,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteTagAsync(Guid id)
    {
        if (await db.Queryable<BlogPostTag>().AnyAsync(x => x.TagId == id))
        {
            throw new UserFriendlyException("标签仍被博客使用，不能删除。");
        }
        await db.Deleteable<BlogTag>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    private static List<Guid> GetCommentTreeIds(List<BlogComment> comments, Guid rootId)
    {
        var result = new List<Guid> { rootId };
        for (var i = 0; i < result.Count; i++)
        {
            var parentId = result[i];
            result.AddRange(comments.Where(x => x.ParentId == parentId).Select(x => x.Id));
        }
        return result.Distinct().ToList();
    }
}
