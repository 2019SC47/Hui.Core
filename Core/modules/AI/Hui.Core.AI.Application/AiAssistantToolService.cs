using Hui.Core.AI.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

public sealed class AiAssistantToolService(
    ISqlSugarClient db,
    AiAssistantAccessService access,
    IAiToolRuntime tools,
    IAiModelRoutePolicy routes) : ITransientDependency
{
    public async Task<IReadOnlyList<AiToolDescriptor>> GetAvailableDescriptorsAsync(
        Guid userId, Guid? orgId, Guid conversationId, Guid requestId,
        CancellationToken cancellationToken = default)
    {
        var (conversation, assistant) = await GetContextAsync(
            userId, orgId, conversationId, requestId, null, cancellationToken);
        if (assistant.MaxToolRounds < 1 || assistant.AllowedToolCodes.Count == 0) return [];
        await routes.ValidateAsync(assistant.ModelRouteCode, conversation.DataLevel, requireLocal: true, cancellationToken);
        return tools.GetDescriptors().Where(x =>
            x.IsReadOnly && assistant.AllowedToolCodes.Contains(x.Code, StringComparer.Ordinal)
            && Rank(x.DataLevel) <= Rank(conversation.DataLevel)).ToList();
    }

    public async Task<AiToolResult> ExecuteAsync(
        Guid userId, Guid? orgId, Guid conversationId, Guid requestId,
        string toolCode, string argumentsJson, CancellationToken cancellationToken = default)
    {
        var (conversation, assistant) = await GetContextAsync(
            userId, orgId, conversationId, requestId, toolCode, cancellationToken);
        var descriptor = tools.GetDescriptors().FirstOrDefault(x => x.Code == toolCode)
            ?? throw new UserFriendlyException("AI Tool 未注册或不可用。");
        await routes.ValidateAsync(assistant.ModelRouteCode, descriptor.DataLevel, requireLocal: true, cancellationToken);

        var context = new AiToolContext(requestId, userId, orgId, assistant.Code,
            "assistant-workbench", assistant.ModelRouteCode, conversation.DataLevel);
        var result = await tools.ExecuteAsync(toolCode, context, argumentsJson, cancellationToken);
        await ValidateCurrentAsync(conversation, assistant, context, toolCode, argumentsJson, result, cancellationToken);
        return result;
    }

    public async Task RevalidateAsync(
        Guid userId, Guid? orgId, Guid conversationId, Guid requestId,
        string toolCode, string argumentsJson, AiToolResult result, string expectedModelRouteCode,
        CancellationToken cancellationToken = default)
    {
        var (conversation, assistant) = await GetContextAsync(
            userId, orgId, conversationId, requestId, toolCode, cancellationToken);
        if (assistant.ModelRouteCode != expectedModelRouteCode)
            throw new UserFriendlyException("Assistant 模型路由已变化，请重新提问。");
        var descriptor = tools.GetDescriptors().FirstOrDefault(x => x.Code == toolCode)
            ?? throw new UserFriendlyException("AI Tool 未注册或不可用。");
        await routes.ValidateAsync(assistant.ModelRouteCode, descriptor.DataLevel, requireLocal: true, cancellationToken);
        var context = new AiToolContext(requestId, userId, orgId, assistant.Code,
            "assistant-workbench", assistant.ModelRouteCode, conversation.DataLevel);
        await ValidateCurrentAsync(conversation, assistant, context, toolCode, argumentsJson, result, cancellationToken);
    }

    private async Task ValidateCurrentAsync(
        AiConversation conversation, AiAssistant assistant, AiToolContext context,
        string toolCode, string argumentsJson, AiToolResult result, CancellationToken cancellationToken)
    {
        if (!await tools.IsResultCurrentAsync(toolCode, context, argumentsJson, result, cancellationToken))
            throw new UserFriendlyException("业务数据已变化，请重新提问。");
        var currentAssistant = await GetAllowedAsync(
            context.UserId, context.OrgId, conversation.AssistantId, toolCode, conversation.DataLevel);
        if (currentAssistant.ModelRouteCode != assistant.ModelRouteCode)
            throw new UserFriendlyException("Assistant 模型路由已变化，请重新提问。");
        await routes.ValidateAsync(currentAssistant.ModelRouteCode, result.DataLevel, requireLocal: true, cancellationToken);
        if (!await db.Queryable<AiConversation>().AnyAsync(x =>
                x.Id == conversation.Id && x.UserId == context.UserId && x.OrgId == context.OrgId
                && x.Status == "active" && x.GeneratingAt != null && x.GeneratingRequestId == context.RequestId))
            throw new UserFriendlyException("当前对话生成请求已结束或被接管。");
    }

    private async Task<(AiConversation Conversation, AiAssistant Assistant)> GetContextAsync(
        Guid userId, Guid? orgId, Guid conversationId, Guid requestId, string? toolCode,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var conversation = await db.Queryable<AiConversation>()
            .Where(x => x.Id == conversationId && x.UserId == userId
                && x.OrgId == orgId && x.Status == "active")
            .FirstAsync() ?? throw new UserFriendlyException("对话不存在或无法查看。");
        if (conversation.GeneratingAt == null || conversation.GeneratingRequestId != requestId)
            throw new UserFriendlyException("当前对话生成请求已结束或被接管。");
        var assistant = toolCode == null
            ? await access.GetAllowedAsync(userId, orgId, conversation.AssistantId)
                ?? throw new UserFriendlyException("此 Assistant 已停用或当前无权使用。")
            : await GetAllowedAsync(userId, orgId, conversation.AssistantId, toolCode, conversation.DataLevel);
        if (Rank(conversation.DataLevel) > Rank(assistant.MaxDataLevel))
            throw new UserFriendlyException("当前对话的数据等级超出 Assistant 新配置。");
        return (conversation, assistant);
    }

    private async Task<AiAssistant> GetAllowedAsync(
        Guid userId, Guid? orgId, Guid assistantId, string toolCode, string dataLevel)
    {
        var assistant = await access.GetAllowedAsync(userId, orgId, assistantId)
            ?? throw new UserFriendlyException("此 Assistant 已停用或当前无权使用。");
        if (assistant.MaxToolRounds < 1 || !assistant.AllowedToolCodes.Contains(toolCode, StringComparer.Ordinal))
            throw new UserFriendlyException("当前 Assistant 未授权使用此 Tool。");
        if (Rank(dataLevel) > Rank(assistant.MaxDataLevel))
            throw new UserFriendlyException("当前对话的数据等级超出 Assistant 新配置。");
        return assistant;
    }

    private static int Rank(string value) => value switch
    {
        "PUBLIC" => 0,
        "INTERNAL" => 1,
        "CONFIDENTIAL" => 2,
        "RESTRICTED" => 3,
        _ => int.MaxValue
    };
}
