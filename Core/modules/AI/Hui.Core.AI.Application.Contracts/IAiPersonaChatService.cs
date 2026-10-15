namespace Hui.Core.AI;

public interface IAiPersonaChatService
{
    Task<AiChatResultDto> GenerateAsync(string modelCode, string persona, IReadOnlyList<AiChatMessageDto> messages, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AiModelStateDto>> GetModelStatesAsync(CancellationToken cancellationToken = default);
}

public sealed record AiModelStateDto(string Code, string Provider, string RemoteModel, bool Enabled, bool IsExternal, bool? Available, string? Reason);
