using Hui.Core.Paging;

namespace Hui.Core.Chat;

public sealed class ChatSessionDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Avatar { get; set; }
    public Guid? OwnerId { get; set; }
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
    public int MemberCount { get; set; }
    public int OnlineCount { get; set; }
    public int UnreadCount { get; set; }
    public long LastSequence { get; set; }
    public long LastChangeSequence { get; set; }
    public bool IsTop { get; set; }
    public bool IsMuted { get; set; }
    public ChatMessageDto? LastMessage { get; set; }
}

public sealed class ChatMemberDto
{
    public Guid UserId { get; set; }
    public string? Name { get; set; }
    public string? Avatar { get; set; }
    public string Role { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public bool IsOnline { get; set; }
    public DateTime JoinedAt { get; set; }
}

public sealed class ChatRoomQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
}

public sealed class ChatRoomDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Avatar { get; set; }
    public string? Description { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
    public int MemberCount { get; set; }
    public int OnlineCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ChatMessageDto
{
    public bool IsAiGenerated { get; set; }
    public string? AiModelCode { get; set; }
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public Guid SenderId { get; set; }
    public long Sequence { get; set; }
    public long ChangeSequence { get; set; }
    public string? SenderName { get; set; }
    public string? SenderAvatar { get; set; }
    public string MessageType { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? FileUrl { get; set; }
    public int? DurationSeconds { get; set; }
    public Guid? ReplyMessageId { get; set; }
    public string? ReplySenderName { get; set; }
    public string? ReplyMessageType { get; set; }
    public string? ReplyContent { get; set; }
    public bool ReplyIsRecalled { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ChatMessageQuery : PageRequest
{
    public string? MessageType { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public sealed class ChatMessageHistoryQuery
{
    public long? BeforeSequence { get; set; }
    public int Limit { get; set; } = 50;
    public string? MessageType { get; set; }
}

public sealed class ChatMessageHistoryDto
{
    public List<ChatMessageDto> Items { get; set; } = [];
    public long? NextBeforeSequence { get; set; }
    public bool HasMore { get; set; }
}

public sealed class ChatMessageSyncQuery
{
    public long AfterSequence { get; set; }
    public long? AfterChangeSequence { get; set; }
    public int Limit { get; set; } = 50;
}

public sealed class ChatMessageSyncDto
{
    public List<ChatMessageDto> Items { get; set; } = [];
    public long NextSequence { get; set; }
    public long NextChangeSequence { get; set; }
    public bool HasMore { get; set; }
}

public sealed class ChatSessionSettingsDto
{
    public bool IsTop { get; set; }
    public bool IsMuted { get; set; }
}

public sealed class UpdateChatSessionSettingsInput
{
    public bool IsTop { get; set; }
    public bool IsMuted { get; set; }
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

public sealed class UpdateGroupChatInput
{
    public string Name { get; set; } = string.Empty;
    public string? Avatar { get; set; }
}

public sealed class CreateRoomInput
{
    public string Name { get; set; } = string.Empty;
    public string? Avatar { get; set; }
    public string? Description { get; set; }
    public bool IsPublic { get; set; } = true;
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
}

public sealed class AddChatMemberInput
{
    public Guid UserId { get; set; }
}

public sealed class AddChatMembersInput
{
    public List<Guid> UserIds { get; set; } = [];
}

public sealed class UpdateChatMemberNicknameInput
{
    public string? Nickname { get; set; }
}

public sealed class SendChatMessageInput
{
    public string MessageType { get; set; } = ChatMessageTypes.Text;
    public string? Content { get; set; }
    public string? FileUrl { get; set; }
    public int? DurationSeconds { get; set; }
    public Guid? ReplyMessageId { get; set; }
}

public interface IChatNotifier
{
    Task MessageCreatedAsync(ChatMessageDto message, CancellationToken cancellationToken = default);
    Task MessageRecalledAsync(ChatMessageDto message, CancellationToken cancellationToken = default);
    Task SessionChangedAsync(Guid sessionId, IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default);
}

public interface IChatPresenceTracker
{
    void Connected(Guid userId, string connectionId);
    void Disconnected(string connectionId);
    void JoinSession(Guid userId, string connectionId, Guid sessionId);
    void LeaveSession(string connectionId, Guid sessionId);
    bool IsUserOnline(Guid userId);
    int GetSessionOnlineCount(Guid sessionId);
}
