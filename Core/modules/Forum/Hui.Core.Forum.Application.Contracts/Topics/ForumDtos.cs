using Hui.Core.Content;
using Hui.Core.Paging;

namespace Hui.Core.Forum.Topics;

public sealed class ForumTopicQuery : PageRequest
{
    public Guid? BoardId { get; set; }
    public bool IncludeChildren { get; set; }
    public Guid? AuthorId { get; set; }
    public string? Keyword { get; set; }
    public string? Sort { get; set; }
    public bool? IsEssence { get; set; }
}

public sealed class ForumFavoriteDto : ForumTopicDto
{
    public DateTime FavoriteAt { get; set; }
}

public class ForumBoardDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public int TopicCount { get; set; }
    public int ReplyCount { get; set; }
    public int TodayPostCount { get; set; }
    public DateTime? LastReplyAt { get; set; }
    public bool? Subscribed { get; set; }
}

public sealed class ForumBoardTreeDto : ForumBoardDto
{
    public List<ForumBoardTreeDto> Children { get; set; } = [];
}

public class ForumTopicDto
{
    public Guid Id { get; set; }
    public Guid BoardId { get; set; }
    public string BoardName { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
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
    public DateTime? UpdatedAt { get; set; }
}

public sealed class ForumTopicDetailDto : ForumTopicDto
{
    public string Content { get; set; } = string.Empty;
    public List<Guid> TopicIds { get; set; } = [];
    public List<TopicBriefDto> Topics { get; set; } = [];
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}

public sealed class SaveForumTopicInput
{
    public Guid? Id { get; set; }
    public Guid BoardId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public List<Guid> TopicIds { get; set; } = [];
}

public sealed class ForumReplyDto
{
    public Guid Id { get; set; }
    public Guid TopicId { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<MentionDto> Mentions { get; set; } = [];
}

public sealed class ForumReplyQuery : PageRequest
{
}

public sealed class AddForumReplyInput
{
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public List<MentionInput> Mentions { get; set; } = [];
}

public sealed class ToggleForumResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class ModerateForumTopicInput
{
    public short Status { get; set; }
    public bool IsTop { get; set; }
    public bool IsEssence { get; set; }
}
