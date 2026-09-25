using Hui.Core.Paging;

namespace Hui.Core.Chat;

public sealed class ChatSessionDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Avatar { get; set; }
    public Guid? OwnerId { get; set; }
    public int MemberCount { get; set; }
    public int UnreadCount { get; set; }
    public ChatMessageDto? LastMessage { get; set; }
}

public sealed class ChatMemberDto
{
    public Guid UserId { get; set; }
    public string? Name { get; set; }
    public string? Avatar { get; set; }
    public string Role { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public DateTime JoinedAt { get; set; }
}

public sealed class ChatMessageDto
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public Guid SenderId { get; set; }
    public string? SenderName { get; set; }
    public string? SenderAvatar { get; set; }
    public string MessageType { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? FileUrl { get; set; }
    public Guid? ReplyMessageId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ChatMessageQuery : PageRequest
{
}

public sealed class CreatePrivateChatInput
{
    public Guid UserId { get; set; }
}

public sealed class CreateGroupChatInput
{
    public string Name { get; set; } = string.Empty;
    public string? Avatar { get; set; }
    public List<Guid> MemberIds { get; set; } = [];
}

public sealed class CreateRoomInput
{
    public string Name { get; set; } = string.Empty;
    public string? Avatar { get; set; }
}

public sealed class AddChatMemberInput
{
    public Guid UserId { get; set; }
}

public sealed class SendChatMessageInput
{
    public string MessageType { get; set; } = ChatMessageTypes.Text;
    public string? Content { get; set; }
    public string? FileUrl { get; set; }
    public Guid? ReplyMessageId { get; set; }
}

public interface IChatNotifier
{
    Task MessageCreatedAsync(ChatMessageDto message, CancellationToken cancellationToken = default);
}
