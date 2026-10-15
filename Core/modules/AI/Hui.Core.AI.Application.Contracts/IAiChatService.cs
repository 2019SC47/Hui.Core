namespace Hui.Core.AI;

public interface IAiChatService
{
    Task<IReadOnlyList<AiModelDto>> GetModelsAsync(CancellationToken cancellationToken = default);
    Task<AiChatResultDto> ChatAsync(AiChatInput input, CancellationToken cancellationToken = default);
    IAsyncEnumerable<AiChatChunkDto> StreamAsync(AiChatInput input, CancellationToken cancellationToken = default);
    IAsyncEnumerable<AiChatChunkDto> StreamTrustedAsync(
        AiChatInput input, string systemInstruction, CancellationToken cancellationToken = default);
}
