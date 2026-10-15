using Hui.Core.Paging;

namespace Hui.Core.Chat.Admin;

public sealed class ChatAdminSessionQuery : PageRequest
{
    public string? Type { get; set; }
    public string? Keyword { get; set; }
}

public sealed class ChatAdminSessionDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
    public Guid? OwnerId { get; set; }
    public string? OwnerName { get; set; }
    public int MemberCount { get; set; }
    public int MessageCount { get; set; }
    public long LastSequence { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class ChatAdminMessageQuery : PageRequest
{
    public Guid? SessionId { get; set; }
    public Guid? SenderId { get; set; }
}

public sealed class ChatAdminMessageDto
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public Guid SenderId { get; set; }
    public string? SenderName { get; set; }
    public long Sequence { get; set; }
    public string MessageType { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? FileUrl { get; set; }
    public DateTime CreatedAt { get; set; }
}
