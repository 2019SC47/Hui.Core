using Hui.Core.Content;
using Hui.Core.Paging;
using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Space.Posts;

public sealed class SpacePostQuery : PageRequest
{
    public Guid? UserId { get; set; }
}

public class SpacePostDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public string Content { get; set; } = string.Empty;
    public short Visibility { get; set; }
    public int CommentCount { get; set; }
    public int LikeCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<string> Images { get; set; } = [];
    public List<MentionDto> Mentions { get; set; } = [];
}

public sealed class SpacePostDetailDto : SpacePostDto
{
    public List<Guid> TopicIds { get; set; } = [];
    public List<TopicBriefDto> Topics { get; set; } = [];
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}

public sealed class SaveSpacePostInput
{
    public Guid? Id { get; set; }

    [StringLength(SpacePostLimits.ContentMaxLength)]
    public string Content { get; set; } = string.Empty;
    public short Visibility { get; set; } = SpaceVisibility.Public;
    public List<string> Images { get; set; } = [];
    public List<Guid> TopicIds { get; set; } = [];
    public List<MentionInput> Mentions { get; set; } = [];
}

public sealed class SpaceCommentDto
{
    public Guid Id { get; set; }
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public List<MentionDto> Mentions { get; set; } = [];
}

public sealed class SpaceCommentQuery : PageRequest
{
}

public sealed class AddSpaceCommentInput
{
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public List<MentionInput> Mentions { get; set; } = [];
}

public sealed class ToggleSpaceLikeDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class ToggleSpaceFavoriteDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}
