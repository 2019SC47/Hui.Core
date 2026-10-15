using Hui.Core.AI.Entities;
using Hui.Core.Identifiers;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

public interface IAiToolAuditRecorder
{
    Task RecordAsync(
        AiToolContext context,
        AiToolDescriptor descriptor,
        string eventType,
        AiToolResult? result,
        bool success,
        string? errorCode);
}

public sealed class AiToolAuditRecorder(IServiceProvider services, ILogger<AiToolAuditRecorder> logger)
    : IAiToolAuditRecorder, ITransientDependency
{
    public async Task RecordAsync(
        AiToolContext context,
        AiToolDescriptor descriptor,
        string eventType,
        AiToolResult? result,
        bool success,
        string? errorCode)
    {
        var db = services.GetService<ISqlSugarClient>();
        if (db == null) return;

        try
        {
            await db.Insertable(new AiAuditRecord
            {
                Id = IdGenerator.New(),
                RequestId = context.RequestId,
                UserId = context.UserId,
                OrgId = context.OrgId,
                AssistantCode = context.AssistantCode,
                ModelCode = context.ModelCode,
                EventType = eventType,
                ToolCode = descriptor.Code,
                TargetType = result?.TargetType,
                TargetId = result?.TargetId,
                DataLevel = result?.DataLevel ?? descriptor.DataLevel,
                ExternalProcessing = false,
                Success = success,
                ErrorCode = errorCode,
                Details = new AiAuditDetails { Scenario = context.Scenario },
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
        }
        catch (Exception exception)
        {
            logger.LogError(exception,
                "Failed to persist AI tool audit RequestId={RequestId} Tool={ToolCode} Event={EventType}",
                context.RequestId, descriptor.Code, eventType);
        }
    }
}
