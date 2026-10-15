using Hui.Core.AI.Entities;
using Hui.Core.Identifiers;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SqlSugar;

namespace Hui.Core.AI;

public interface IAiTelemetryRecorder
{
    Task RecordAsync(AiExecutionContext context, string requestedModelCode, string? providerCode, string dataLevel,
        bool externalProcessing, long? inputTokens, long? outputTokens, long durationMs, bool success, string? errorCode);
}

public sealed class AiTelemetryRecorder(IServiceProvider services, ILogger<AiTelemetryRecorder> logger) : IAiTelemetryRecorder
{
    public async Task RecordAsync(AiExecutionContext context, string requestedModelCode, string? providerCode, string dataLevel,
        bool externalProcessing, long? inputTokens, long? outputTokens, long durationMs, bool success, string? errorCode)
    {
        var db = services.GetService<ISqlSugarClient>();
        if (db == null) return;
        try
        {
            var now = DateTime.UtcNow;
            await db.Insertable(new AiUsageRecord
            {
                RequestId = context.RequestId,
                ConversationId = context.ConversationId,
                UserId = context.UserId,
                OrgId = context.OrgId,
                AssistantCode = context.AssistantCode,
                ProviderCode = providerCode,
                ModelCode = requestedModelCode,
                InputTokens = inputTokens,
                OutputTokens = outputTokens,
                ToolCalls = string.IsNullOrWhiteSpace(context.ToolCode) ? 0 : 1,
                DurationMs = durationMs,
                Success = success,
                ErrorCode = errorCode,
                CreatedAt = now
            }).ExecuteCommandAsync();

            await db.Insertable(new AiAuditRecord
            {
                Id = IdGenerator.New(),
                RequestId = context.RequestId,
                UserId = context.UserId,
                OrgId = context.OrgId,
                AssistantCode = context.AssistantCode,
                ModelCode = requestedModelCode,
                PromptVersion = context.PromptVersion,
                EventType = "model.request",
                ToolCode = context.ToolCode,
                TargetType = context.TargetType,
                TargetId = context.TargetId,
                DataLevel = dataLevel,
                ExternalProcessing = externalProcessing,
                Success = success,
                ErrorCode = errorCode,
                Details = new AiAuditDetails { Scenario = context.Scenario },
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Failed to persist AI usage/audit RequestId={RequestId}", context.RequestId);
        }
    }
}
