namespace Hui.Core.AI;

public interface IAiGroundedChatService
{
    Task<AiChatResultDto> GenerateAsync(AiGroundedChatRequest request, CancellationToken cancellationToken = default);
}

public sealed record AiGroundedChatRequest(string ModelCode, string SystemInstruction, string Question, string SourceJson);
