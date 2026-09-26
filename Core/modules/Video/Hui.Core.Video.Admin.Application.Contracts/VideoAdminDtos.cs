using Hui.Core.Paging;

namespace Hui.Core.Video.Admin;

public sealed class VideoCategoryAdminDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveVideoCategoryInput
{
    public Guid? Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class VideoAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Status { get; set; }
    public Guid? CategoryId { get; set; }
}

public sealed class VideoAdminDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public Guid? CategoryId { get; set; }
    public int DurationSeconds { get; set; }
    public int PlayCount { get; set; }
    public int LikeCount { get; set; }
    public int CommentCount { get; set; }
    public int DanmakuCount { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SetVideoAdminStatusInput
{
    public string Status { get; set; } = string.Empty;
}

public sealed class VideoCommentAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? VideoId { get; set; }
    public string? Status { get; set; }
    public bool? OnlyTop { get; set; }
}

public sealed class VideoCommentAdminDto
{
    public Guid Id { get; set; }
    public Guid VideoId { get; set; }
    public string VideoTitle { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string? AuthorAvatar { get; set; }
    public string Content { get; set; } = string.Empty;
    public int LikeCount { get; set; }
    public int ReplyCount { get; set; }
    public bool IsTop { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class SetVideoCommentAdminStatusInput
{
    public string Status { get; set; } = string.Empty;
}

public sealed class SetVideoCommentAdminTopInput
{
    public bool IsTop { get; set; }
}

public sealed class VideoDanmakuAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? VideoId { get; set; }
    public string? Mode { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class VideoDanmakuAdminDto
{
    public Guid Id { get; set; }
    public Guid VideoId { get; set; }
    public string VideoTitle { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public decimal Time { get; set; }
    public string Color { get; set; } = "#ffffff";
    public string Mode { get; set; } = "scroll";
    public bool Enabled { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SetVideoDanmakuEnabledInput
{
    public bool Enabled { get; set; }
}
