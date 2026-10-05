using Hui.Core.Content;
using Hui.Core.Paging;

namespace Hui.Core.Blog.Posts;

public sealed class BlogPostQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? TagId { get; set; }
    public Guid? AuthorId { get; set; }
    public string? SortBy { get; set; }
}

public sealed class BlogMineQuery : PageRequest
{
    public short? Status { get; set; }
}

public sealed class BlogFavoriteDto : BlogPostDto
{
    public DateTime FavoriteAt { get; set; }
}

public class BlogPostDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public short Status { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int ViewCount { get; set; }
    public int CommentCount { get; set; }
    public int LikeCount { get; set; }
    public int FavoriteCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<BlogTagDto> Tags { get; set; } = [];
}

public sealed class BlogPostDetailDto : BlogPostDto
{
    public string Content { get; set; } = string.Empty;
    public List<Guid> TopicIds { get; set; } = [];
    public List<TopicBriefDto> Topics { get; set; } = [];
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}

public sealed class SaveBlogPostInput
{
    public Guid? Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string Content { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public short Status { get; set; } = BlogPostStatus.Draft;
    public List<Guid> TagIds { get; set; } = [];
    public List<Guid> TopicIds { get; set; } = [];
}

public sealed class BlogTagDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
}

public sealed class BlogCommentDto
{
    public Guid Id { get; set; }
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public int ReplyCount { get; set; }
    public int LikeCount { get; set; }
    public bool Liked { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<MentionDto> Mentions { get; set; } = [];
}

public sealed class BlogCommentQuery : PageRequest
{
    public string? SortBy { get; set; }
    public Guid? ParentId { get; set; }
    public bool RootOnly { get; set; }
    public bool AuthorOnly { get; set; }
}

public sealed class AddBlogCommentInput
{
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public List<MentionInput> Mentions { get; set; } = [];
}

public sealed class ToggleBlogResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}
