using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Space.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Space.Admin;

public sealed class SpaceAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SpaceAdminPostDto>> GetPostsAsync(SpaceAdminPostQuery input)
    {
        var query = db.Queryable<SpacePost>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .WhereIF(input.Visibility.HasValue, x => x.Visibility == input.Visibility)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Content.Contains(input.Keyword!))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SpaceAdminPostDto
            {
                Id = x.Id,
                UserId = x.UserId,
                Content = x.Content,
                Visibility = x.Visibility,
                CommentCount = x.CommentCount,
                LikeCount = x.LikeCount,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SpaceAdminPostDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<List<SpaceAdminCommentDto>> GetCommentsAsync(Guid? postId) => db.Queryable<SpaceComment>()
        .WhereIF(postId.HasValue, x => x.PostId == postId)
        .OrderByDescending(x => x.CreatedAt)
        .Select(x => new SpaceAdminCommentDto
        {
            Id = x.Id,
            PostId = x.PostId,
            UserId = x.UserId,
            ParentId = x.ParentId,
            ReplyUserId = x.ReplyUserId,
            Content = x.Content,
            CreatedAt = x.CreatedAt
        })
        .ToListAsync();

    public async Task DeletePostAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Space && x.ContentId == id)
                .ExecuteCommandAsync();
            await db.Deleteable<SpaceComment>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpaceLike>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpaceFavorite>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpacePostImage>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpacePost>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteCommentAsync(Guid id)
    {
        var target = await db.Queryable<SpaceComment>().Where(x => x.Id == id).FirstAsync();
        if (target == null)
        {
            return;
        }

        var comments = await db.Queryable<SpaceComment>().Where(x => x.PostId == target.PostId).ToListAsync();
        var deleteIds = GetCommentTreeIds(comments, id);
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<SpaceComment>().Where(x => deleteIds.Contains(x.Id)).ExecuteCommandAsync();
            await db.Updateable<SpacePost>()
                .SetColumns(x => x.CommentCount == x.CommentCount - deleteIds.Count)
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

    private static List<Guid> GetCommentTreeIds(List<SpaceComment> comments, Guid rootId)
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
