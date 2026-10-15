using System.Diagnostics;
using System.Text;
using Hui.Core.AI.Entities;
using Hui.Core.Identifiers;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI.Admin;

public sealed class AiAssistantPreviewService(
    ISqlSugarClient db, IAiChatService chat, IAiModelRoutePolicy routes,
    IAiExecutionContextAccessor executionContext) : ITransientDependency
{
    public async Task<AiChatResultDto> PreviewAsync(
        Guid id, Guid userId, Guid? orgId, PreviewAiAssistantInput input, CancellationToken cancellationToken)
    {
        var assistant = await db.Queryable<AiAssistant>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("Assistant 不存在。");
        if (!assistant.Enabled) throw new UserFriendlyException("请先启用 Assistant。");

        var prompt = assistant.PromptVersionId.HasValue
            ? await db.Queryable<AiPromptVersion>().Where(x => x.Id == assistant.PromptVersionId.Value && x.Status != "draft").FirstAsync()
                ?? throw new UserFriendlyException("Assistant Prompt 不可用。")
            : null;
        var instruction = prompt?.SystemPrompt ?? "你是 PEMS 的通用 AI 助手，不具备未注册的业务查询或写入能力。";
        if (prompt?.OutputPolicy is { Length: > 0 }) instruction += "\n输出要求：" + prompt.OutputPolicy;
        if (prompt?.DataSafetyPolicy is { Length: > 0 }) instruction += "\n数据安全要求：" + prompt.DataSafetyPolicy;

        await routes.ValidateAsync(assistant.ModelRouteCode, assistant.MaxDataLevel, false, cancellationToken);
        var request = new AiChatInput
        {
            ModelCode = assistant.ModelRouteCode,
            DataLevel = assistant.MaxDataLevel,
            AllowExternalProcessing = input.AllowExternalProcessing,
            Messages = [new AiChatMessageDto { Content = input.Question }],
            MaxOutputTokens = 768
        };
        using var scope = executionContext.Push(new AiExecutionContext(IdGenerator.New(), userId, orgId,
            assistant.Code, "assistant-preview", PromptVersion: prompt == null ? null : $"v{prompt.VersionNo}"));
        var timer = Stopwatch.StartNew();
        var answer = new StringBuilder();
        AiChatChunkDto? last = null;
        await foreach (var chunk in chat.StreamTrustedAsync(request, instruction, cancellationToken))
        {
            answer.Append(chunk.Content);
            if (chunk.Done) last = chunk;
        }
        return new AiChatResultDto(request.ModelCode, answer.ToString(), last?.InputTokens, last?.OutputTokens,
            last?.FinishReason ?? "unknown", timer.ElapsedMilliseconds);
    }
}
