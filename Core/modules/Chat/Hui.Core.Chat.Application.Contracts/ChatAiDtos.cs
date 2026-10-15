using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Chat;

public sealed class SetChatAiModelInput
{
    [Required, RegularExpression("^(general\\.fast|general\\.smart)$")]
    public string ModelCode { get; set; } = "general.fast";
}

public sealed record ChatAiStateDto(bool RuntimeEnabled, bool IsAi, Guid? BotUserId, string? ModelCode,
    IReadOnlyList<ChatAiModelDto> Models, Guid? SourceMessageId, string? ReplyState, string? FailureCode);
public sealed record ChatAiModelDto(string Code, string RemoteModel, bool? Available, string? Reason);
