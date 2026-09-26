using Hui.Core.Paging;

namespace Hui.Core.Blog.Admin;

public sealed class BlogAdminPostQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? AuthorId { get; set; }
    public short? Status { get; set; }
}

public sealed class BlogAdminPostDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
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
}

public sealed class BlogAdminCommentQuery : PageRequest
{
    public Guid? PostId { get; set; }
}

public sealed class ChangeBlogStatusInput
{
    public short Status { get; set; }
}

public sealed class BlogAdminCommentDto
{
    public Guid Id { get; set; }
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class BlogAdminTagDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveBlogTagInput
{
    public Guid? Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}
