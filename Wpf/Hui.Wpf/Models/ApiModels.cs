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
    public int FavoriteCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class BlogPostDetailDto : BlogPostDto
{
    public string Content { get; set; } = string.Empty;
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}

public sealed class BlogCommentDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public int ReplyCount { get; set; }
    public int LikeCount { get; set; }
    public bool Liked { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ToggleBlogResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class DiskEntryDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string EntryType { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long? FileSize { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class DiskUsageDto
{
    public long FileCount { get; set; }
    public long TotalBytes { get; set; }
    public long QuotaBytes { get; set; }
    public long RemainingBytes { get; set; }
}

// 与 Core WorkflowDtos / WorkflowRuntimeContracts 对齐，仅保留桌面端工作台展示所需字段。

public sealed class WorkflowTaskDto
{
    public Guid Id { get; set; }
    public Guid InstanceId { get; set; }
    public string TaskNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public Guid StarterId { get; set; }
    public string StarterName { get; set; } = string.Empty;
    public string CurrentStep { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class WorkflowInstanceViewDto
{
    public Guid Id { get; set; }
    public string InstanceNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string BizType { get; set; } = string.Empty;
    public string BizId { get; set; } = string.Empty;
    public string? StarterName { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public List<WorkflowInstanceTaskViewDto> Tasks { get; set; } = [];
}

public sealed class WorkflowInstanceTaskViewDto
{
    public Guid Id { get; set; }
    public string TaskName { get; set; } = string.Empty;
    public string ApprovalMode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public List<WorkflowInstanceTaskActorViewDto> Actors { get; set; } = [];
}

public sealed class WorkflowInstanceTaskActorViewDto
{
    public Guid UserId { get; set; }
    public string? UserName { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Action { get; set; }
    public string? Comment { get; set; }
    public DateTime? HandledAt { get; set; }
}

public sealed class WorkflowTimelineItemDto
{
    public long Sequence { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string? NodeKey { get; set; }
    public Guid? OperatorUserId { get; set; }
    public string? OperatorName { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? Comment { get; set; }
    public DateTime OccurredAt { get; set; }
}
