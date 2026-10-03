namespace Hui.Core.Content;

public sealed class MentionInput
{
    public Guid UserId { get; set; }
    public int StartIndex { get; set; }
    public string DisplayText { get; set; } = string.Empty;
}

public sealed class MentionDto
{
    public Guid UserId { get; set; }
    public int StartIndex { get; set; }
    public int Length { get; set; }
    public string DisplayText { get; set; } = string.Empty;
}

public static class MentionSourceTypes
{
    public const string SpacePost = "space-post";
    public const string SpaceComment = "space-comment";
    public const string BlogComment = "blog-comment";
    public const string ForumReply = "forum-reply";
    public const string VideoComment = "video-comment";
}
