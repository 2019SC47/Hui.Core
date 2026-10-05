using System.ComponentModel.DataAnnotations;
using Hui.Core.Content;
using Hui.Core.Paging;

namespace Hui.Core.Video;

public sealed class VideoQuery : PageRequest
{
    public Guid? CategoryId { get; set; }
    public Guid? AuthorId { get; set; }
    public string? Keyword { get; set; }
    public string? Sort { get; set; }
}

public sealed class VideoCategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
}

public sealed class VideoMineQuery : PageRequest
{
    public short? Status { get; set; }
    public string? Keyword { get; set; }
}

public class VideoDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public int DurationSeconds { get; set; }
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public Guid? CategoryId { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int PlayCount { get; set; }
    public int DanmakuCount { get; set; }
    public int LikeCount { get; set; }
    public int FavoriteCount { get; set; }
    public short Status { get; set; }
}

public sealed class VideoFavoriteDto : VideoDto
{
    public DateTime FavoriteAt { get; set; }
}

public sealed class VideoDetailDto : VideoDto
{
    public string? Description { get; set; }
    public string VideoUrl { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public List<Guid> TopicIds { get; set; } = [];
    public List<TopicBriefDto> Topics { get; set; } = [];
    public bool DanmakuEnabled { get; set; }
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
    public int? ProgressSeconds { get; set; }
}

public sealed class SaveVideoProgressInput
{
    [Range(0, int.MaxValue)] public int Seconds { get; set; }
    [Range(0, int.MaxValue)] public int DurationSeconds { get; set; }
}

public sealed class SaveVideoInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    [StringLength(1024)] public string? Cover { get; set; }
    public string? Description { get; set; }
    [Required, StringLength(1024)] public string VideoUrl { get; set; } = string.Empty;
    public int DurationSeconds { get; set; }
    public Guid? CategoryId { get; set; }
    public List<string> Tags { get; set; } = [];
    public List<Guid> TopicIds { get; set; } = [];
    public short Status { get; set; } = VideoStatuses.Draft;
    public bool DanmakuEnabled { get; set; } = true;
}

public sealed class ToggleVideoResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class VideoCommentQuery : PageRequest
{
}

public sealed class VideoCommentDto
{
    public Guid Id { get; set; }
    public Guid VideoId { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string? ReplyUserName { get; set; }
    public string Content { get; set; } = string.Empty;
    public int LikeCount { get; set; }
    public bool Liked { get; set; }
    public bool IsAuthor { get; set; }
    public bool IsTop { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<MentionDto> Mentions { get; set; } = [];
}

public sealed class AddVideoCommentInput
{
    public Guid? ParentId { get; set; }
    [Required, StringLength(1000)] public string Content { get; set; } = string.Empty;
    public List<MentionInput> Mentions { get; set; } = [];
}

public sealed class SetVideoCommentTopInput
{
    public bool IsTop { get; set; }
}

public sealed class VideoDanmakuDto
{
    public Guid Id { get; set; }
    public Guid VideoId { get; set; }
    public Guid UserId { get; set; }
    public decimal TimeSec { get; set; }
    public string Content { get; set; } = string.Empty;
    public string Color { get; set; } = "#ffffff";
    public short Mode { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AddVideoDanmakuInput
{
    public decimal TimeSec { get; set; }
    [Required, StringLength(100)] public string Content { get; set; } = string.Empty;
    [StringLength(7)] public string? Color { get; set; }
    public short Mode { get; set; }
}

public sealed class SetDanmakuEnabledInput
{
    public bool Enabled { get; set; }
}
