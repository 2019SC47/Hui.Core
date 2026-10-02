namespace Hui.Wpf;

public sealed class PagedResult<T>
{
    public List<T> Items { get; set; } = [];
    public int TotalCount { get; set; }
}

// 与 Core SocialDtos / NotificationDtos / AuthMeDto 对齐，仅保留桌面端展示所需字段。

public class SocialUserDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
}

public sealed class FriendDto : SocialUserDto
{
    public string? Remark { get; set; }
    public Guid? GroupId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class FriendRequestDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public string? Message { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ContactGroupDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public int FriendCount { get; set; }
}

public sealed class NotificationDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? ActorNickname { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AuthMeDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
}

public sealed class BlogTagDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
}

public class BlogPostDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public short Status { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int ViewCount { get; set; }
    public int CommentCount { get; set; }
    public int LikeCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class BlogPostDetailDto : BlogPostDto
{
    public string Content { get; set; } = string.Empty;
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}
