namespace Hui.Core.Chat;

public sealed record ChatMessageSentEvent(ChatMessageDto Message, IReadOnlyList<Guid> MemberIds, bool AiReplyQueued);
public sealed record ChatMessageRecalledEvent(ChatMessageDto Message, IReadOnlyList<Guid> MemberIds);
