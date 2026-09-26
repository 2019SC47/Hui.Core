using Hui.Core.Paging;

namespace Hui.Core.Forum.Admin;

public sealed class ForumAdminBoardDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveForumBoardInput
{
    public Guid? Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ForumBoardManagerDto
{
    public Guid BoardId { get; set; }
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SaveForumBoardManagerInput
{
    public Guid BoardId { get; set; }
    public Guid UserId { get; set; }
}

public sealed class ForumAdminTopicQuery : PageRequest
{
    public Guid? BoardId { get; set; }
    public Guid? AuthorId { get; set; }
    public short? Status { get; set; }
    public string? Keyword { get; set; }
}

public sealed class ForumAdminTopicDto
{
    public Guid Id { get; set; }
    public Guid BoardId { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public short Status { get; set; }
    public bool IsTop { get; set; }
    public bool IsEssence { get; set; }
    public int ViewCount { get; set; }
    public int ReplyCount { get; set; }
    public int LikeCount { get; set; }
    public int FavoriteCount { get; set; }
    public DateTime? LastReplyAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ForumAdminReplyQuery : PageRequest
{
    public Guid? TopicId { get; set; }
}

public sealed class ChangeForumTopicInput
{
    public short Status { get; set; }
    public bool IsTop { get; set; }
    public bool IsEssence { get; set; }
}

public sealed class ForumAdminReplyDto
{
    public Guid Id { get; set; }
    public Guid TopicId { get; set; }
    public Guid UserId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
