using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Chat.Admin;

public sealed class SetChatAiUserInput
{
    public bool Enabled { get; set; }
    [Required, StringLength(1000, MinimumLength = 1)]
    public string Persona { get; set; } = "你是一位友好、严谨的 AI 助手。使用中文回答，无法确定时说明不确定。";
    [Required, RegularExpression("^(general\\.fast|general\\.smart)$")]
    public string ModelCode { get; set; } = "general.fast";
    [Range(0, int.MaxValue - 1)]
    public int Revision { get; set; }
}

public sealed record ChatAiUserDto(Guid UserId, bool Enabled, string Persona, string ModelCode, int Revision, bool RuntimeEnabled);
