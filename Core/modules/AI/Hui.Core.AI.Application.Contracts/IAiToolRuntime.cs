namespace Hui.Core.AI;

public sealed record AiToolContext(
    Guid RequestId,
    Guid UserId,
    Guid? OrgId,
    string AssistantCode,
    string Scenario,
    string ModelCode,
    string MaxDataLevel);

public sealed record AiToolDescriptor(
    string Code,
    string Name,
    string Description,
    string JsonSchema,
    string DataLevel,
    bool IsReadOnly,
    IReadOnlyList<string> RequiredPermissions);

public sealed record AiToolResult(
    string PayloadJson,
    string DataLevel,
    string SourceId,
    string TargetType,
    Guid? TargetId = null,
    string? Revision = null);

public interface IAiTool
{
    AiToolDescriptor Descriptor { get; }
    Task<AiToolResult> ExecuteAsync(AiToolContext context, string argumentsJson, CancellationToken cancellationToken = default);
    Task<bool> IsResultCurrentAsync(
        AiToolContext context,
        string argumentsJson,
        AiToolResult previousResult,
        CancellationToken cancellationToken = default);
}

public interface IAiToolRuntime
{
    IReadOnlyList<AiToolDescriptor> GetDescriptors();
    Task<AiToolResult> ExecuteAsync(string toolCode, AiToolContext context, string argumentsJson, CancellationToken cancellationToken = default);
    Task<bool> IsResultCurrentAsync(
        string toolCode,
        AiToolContext context,
        string argumentsJson,
        AiToolResult previousResult,
        CancellationToken cancellationToken = default);
}
