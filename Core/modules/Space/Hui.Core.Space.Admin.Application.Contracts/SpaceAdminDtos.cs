using Hui.Core.Paging;

namespace Hui.Core.Space.Admin;

public sealed class SpaceAdminPostQuery : PageRequest
{
    public Guid? UserId { get; set; }
    public short? Visibility { get; set; }
    public string? Keyword { get; set; }
}

public sealed class SpaceAdminPostDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public short Visibility { get; set; }
    public int CommentCount { get; set; }
    public int LikeCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SpaceAdminCommentQuery : PageRequest
{
    public Guid? PostId { get; set; }
}

public sealed class SpaceAdminCommentDto
{
    public Guid Id { get; set; }
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
