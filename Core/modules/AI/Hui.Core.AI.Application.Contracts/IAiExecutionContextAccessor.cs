namespace Hui.Core.AI;

public sealed record AiExecutionContext(
    Guid RequestId,
    Guid UserId,
    Guid? OrgId,
    string AssistantCode,
    string Scenario,
    string? ToolCode = null,
    string? TargetType = null,
    Guid? TargetId = null,
    string? PromptVersion = null,
    Guid? ConversationId = null);

public interface IAiExecutionContextAccessor
{
    AiExecutionContext? Current { get; }
    IDisposable Push(AiExecutionContext context);
}
