using Hui.Core;
using Hui.Core.Paging;
using Hui.Core.Recommend;
using Hui.Core.Recommend.Entities;
using Hui.Core.Search;
using Hui.Core.Space.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Topic;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Space.Admin;

public sealed class SpaceAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter,
    ITopicBindingService topicBindingService) : ITransientDependency
{
    public async Task<PageResult<SpaceAdminPostDto>> GetPostsAsync(SpaceAdminPostQuery input)
    {
        var query = db.Queryable<SpacePost, SUser, SUserInfo>((post, user, info) => new object[]
            {
                JoinType.Inner, post.UserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .WhereIF(input.UserId.HasValue, (post, user, info) => post.UserId == input.UserId)
            .WhereIF(input.Visibility.HasValue, (post, user, info) => post.Visibility == input.Visibility)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (post, user, info) => post.Content.Contains(input.Keyword!))
            .OrderBy((post, user, info) => post.CreatedAt, OrderByType.Desc)
            .Select((post, user, info) => new SpaceAdminPostDto
            {
                Id = post.Id,
                UserId = post.UserId,
                UserName = info.Nickname ?? info.Name ?? user.Account,
                Content = post.Content,
                Visibility = post.Visibility,
                CommentCount = post.CommentCount,
                LikeCount = post.LikeCount,
                CreatedAt = post.CreatedAt,
                UpdatedAt = post.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await ApplyAdminUserNamesAsync(items);
        return new PageResult<SpaceAdminPostDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ApplyAdminUserNamesAsync(List<SpaceAdminPostDto> items)
    {
        var userIds = items.Select(x => x.UserId).Distinct().ToList();
        if (userIds.Count == 0)
            return;

        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, user.LoginName, user.Account, info.Name, info.Nickname })
            .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
        {
            if (names.TryGetValue(item.UserId, out var name))
                item.UserName = name;
        }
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

    public async Task<PageResult<SpaceAdminCommentDto>> GetCommentsPageAsync(SpaceAdminCommentQuery input)
    {
        var query = db.Queryable<SpaceComment>()
            .WhereIF(input.PostId.HasValue, x => x.PostId == input.PostId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SpaceAdminCommentDto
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
        return new PageResult<SpaceAdminCommentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task DeletePostAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<RecommendItem>()
                .Where(x => x.ContentType == RecommendContentTypes.Space && x.ContentId == id)
                .ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Space, id);
            await db.Deleteable<SpaceComment>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpaceLike>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpaceFavorite>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await db.Deleteable<SpacePostImage>().Where(x => x.PostId == id).ExecuteCommandAsync();
            await topicBindingService.SetBindingsAsync(
                TopicBindingTargetTypes.SpacePost, id, Array.Empty<Guid>(), Guid.Empty);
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
