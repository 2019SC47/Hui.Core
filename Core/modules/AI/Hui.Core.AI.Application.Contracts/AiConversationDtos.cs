using System.ComponentModel.DataAnnotations;

namespace Hui.Core.AI;

public sealed record AiAssistantOptionDto(Guid Id, string Code, string Name, string? Description, string ModelRouteCode);
public sealed record AiConversationDto(Guid Id, Guid AssistantId, string AssistantName, string Title, string Status, DateTime CreatedAt, DateTime UpdatedAt);
public sealed record AiMessageItemDto(Guid Id, Guid? ReplyToId, string Role, string Content, string Status, string? ModelCode, DateTime CreatedAt);
public sealed record AiConversationDetailDto(AiConversationDto Conversation, IReadOnlyList<AiMessageItemDto> Messages);

public sealed class CreateAiConversationInput
{
    public Guid AssistantId { get; set; }
}

public sealed class SendAiConversationInput
{
    public Guid ClientMessageId { get; set; }
    [Required, StringLength(4000, MinimumLength = 1)]
    public string Content { get; set; } = "";
    public bool AllowExternalProcessing { get; set; }
}

public sealed record AiConversationStreamEvent(string Event, object Data);

public sealed class RetryAiConversationInput
{
    public bool AllowExternalProcessing { get; set; }
}
