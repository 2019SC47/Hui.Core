using System.Runtime.CompilerServices;
using System.Text;
using Hui.Core.AI.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

public sealed class AiConversationService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    AiAssistantAccessService access,
    IAiChatService chat,
    IAiModelRoutePolicy routePolicy,
    IOptions<AiOptions> configuredOptions,
    IAiExecutionContextAccessor executionContext,
    AiAssistantToolService? assistantTools = null) : ITransientDependency
{
    public async Task<IReadOnlyList<AiAssistantOptionDto>> GetAssistantsAsync(Guid userId, Guid? orgId) =>
        (await access.GetAvailableAsync(userId, orgId))
        .Select(x => new AiAssistantOptionDto(x.Id, x.Code, x.Name, x.Description, x.ModelRouteCode)).ToList();

    public async Task<Guid> CreateAsync(Guid userId, Guid? orgId, CreateAiConversationInput input)
    {
        var assistant = await access.GetAllowedAsync(userId, orgId, input.AssistantId)
            ?? throw new UserFriendlyException("此 Assistant 不可用或未授权。");
        if (assistant.PromptVersionId.HasValue && !await db.Queryable<AiPromptVersion>()
                .AnyAsync(x => x.Id == assistant.PromptVersionId.Value && x.Status != "draft"))
            throw new UserFriendlyException("Assistant 当前 Prompt 版本不可用。");

        var now = DateTime.UtcNow;
        var id = IdGenerator.New();
        await db.Insertable(new AiConversation
        {
            Id = id, UserId = userId, OrgId = orgId, AssistantId = assistant.Id,
            PromptVersionId = assistant.PromptVersionId, Title = "新对话",
            DataLevel = assistant.MaxDataLevel, Status = "active", CreatedAt = now, UpdatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<PageResult<AiConversationDto>> GetListAsync(Guid userId, Guid? orgId, int pageIndex, int pageSize)
    {
        if (pageIndex < 1 || pageSize is < 1 or > 100) throw new UserFriendlyException("分页参数无效。");
        var query = db.Queryable<AiConversation>()
            .Where(x => x.UserId == userId && x.OrgId == orgId && x.Status == "active")
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(pageIndex, pageSize, total);
        var assistantIds = rows.Select(x => x.AssistantId).Distinct().ToArray();
        var assistants = await db.Queryable<AiAssistant>()
            .Where(x => assistantIds.Contains(x.Id)).ToListAsync();
        var names = assistants.ToDictionary(x => x.Id, x => x.Name);
        return new PageResult<AiConversationDto>(rows.Select(x => ToDto(x, names.GetValueOrDefault(x.AssistantId, "Assistant"))).ToList(),
            total.Value, pageIndex, pageSize);
    }

    public async Task<AiConversationDto> GetAsync(Guid userId, Guid? orgId, Guid id)
    {
        var conversation = await GetOwnedAsync(userId, orgId, id);
        var assistant = await db.Queryable<AiAssistant>().Where(x => x.Id == conversation.AssistantId).FirstAsync();
        return ToDto(conversation, assistant?.Name ?? "Assistant");
    }

    public async Task<PageResult<AiMessageItemDto>> GetMessagesAsync(Guid userId, Guid? orgId, Guid id, int pageIndex, int pageSize)
    {
        if (pageIndex < 1 || pageSize is < 1 or > 100) throw new UserFriendlyException("分页参数无效。");
        await GetOwnedAsync(userId, orgId, id);
        var query = db.Queryable<AiMessage>().Where(x => x.ConversationId == id)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(pageIndex, pageSize, total);
        rows.Reverse();
        return new PageResult<AiMessageItemDto>(rows.Select(ToDto).ToList(), total.Value, pageIndex, pageSize);
    }

    public async Task ArchiveAsync(Guid userId, Guid? orgId, Guid id)
    {
        await GetOwnedAsync(userId, orgId, id);
        var now = DateTime.UtcNow;
        if (await db.Updateable<AiConversation>()
            .SetColumns(x => x.Status == "archived")
            .SetColumns(x => x.UpdatedAt == now)
            .Where(x => x.Id == id && x.GeneratingAt == null).ExecuteCommandAsync() == 0)
            throw new UserFriendlyException("当前对话正在生成，请先停止回答。");
    }

    public IAsyncEnumerable<AiConversationStreamEvent> SendAsync(
        Guid userId, Guid? orgId, Guid conversationId, SendAiConversationInput input,
        CancellationToken cancellationToken = default) =>
        GenerateAsync(userId, orgId, conversationId, input, null, cancellationToken);

    public IAsyncEnumerable<AiConversationStreamEvent> RetryAsync(
        Guid userId, Guid? orgId, Guid conversationId, Guid messageId,
        bool allowExternalProcessing, CancellationToken cancellationToken = default) =>
        GenerateAsync(userId, orgId, conversationId, null, (messageId, allowExternalProcessing), cancellationToken);

    private async IAsyncEnumerable<AiConversationStreamEvent> GenerateAsync(
        Guid userId, Guid? orgId, Guid conversationId, SendAiConversationInput? input,
        (Guid MessageId, bool AllowExternalProcessing)? retry,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var conversation = await GetOwnedAsync(userId, orgId, conversationId);
        if (conversation.Status != "active") throw new UserFriendlyException("已归档的对话不能继续发送。");
        var assistant = await access.GetAllowedAsync(userId, orgId, conversation.AssistantId)
            ?? throw new UserFriendlyException("此 Assistant 已停用或当前无权使用。");
        if (GetLevelRank(conversation.DataLevel) > GetLevelRank(assistant.MaxDataLevel))
            throw new UserFriendlyException("当前对话的数据等级超出 Assistant 新配置，请新建对话。");

        var prompt = conversation.PromptVersionId.HasValue
            ? await db.Queryable<AiPromptVersion>().Where(x => x.Id == conversation.PromptVersionId.Value && x.Status != "draft").FirstAsync()
                ?? throw new UserFriendlyException("会话绑定的 Prompt 版本不可用。")
            : null;
        var instruction = prompt?.SystemPrompt ?? "你是 PEMS 的通用 AI 助手。请如实回答，不能声称已调用未提供的业务工具或知识来源。";
        if (prompt?.OutputPolicy is { Length: > 0 }) instruction += "\n输出要求：" + prompt.OutputPolicy;
        if (prompt?.DataSafetyPolicy is { Length: > 0 }) instruction += "\n数据安全要求：" + prompt.DataSafetyPolicy;

        await routePolicy.ValidateAsync(assistant.ModelRouteCode, conversation.DataLevel, false, cancellationToken);

        AiMessage userMessage;
        AiMessage answerMessage;
        var now = DateTime.UtcNow;
        var leaseExpiredAt = now.AddMinutes(-12);
        var requestId = IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            var locked = await db.Updateable<AiConversation>()
                .SetColumns(x => x.GeneratingAt == now)
                .SetColumns(x => x.GeneratingRequestId == requestId)
                .Where(x => x.Id == conversationId && x.UserId == userId && x.Status == "active" &&
                            (x.GeneratingAt == null || x.GeneratingAt < leaseExpiredAt))
                .ExecuteCommandAsync();
            if (locked == 0) throw new UserFriendlyException("当前会话正在生成回答，请勿重复提交。");
            if (conversation.GeneratingAt.HasValue)
                await db.Updateable<AiMessage>()
                    .SetColumns(x => x.Status == "failed")
                    .SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.ConversationId == conversationId && x.Status == "pending").ExecuteCommandAsync();

            if (retry.HasValue)
            {
                userMessage = await db.Queryable<AiMessage>()
                    .Where(x => x.Id == retry.Value.MessageId && x.ConversationId == conversationId && x.Role == "user")
                    .FirstAsync() ?? throw new UserFriendlyException("待重试的消息不存在。");
                if (await db.Queryable<AiMessage>().AnyAsync(x => x.ConversationId == conversationId
                    && x.Role == "user" && x.CreatedAt > userMessage.CreatedAt))
                    throw new UserFriendlyException("只能重试当前会话最近一次失败的回答。");
                answerMessage = await db.Queryable<AiMessage>()
                    .Where(x => x.ReplyToId == userMessage.Id && x.ConversationId == conversationId && x.Status == "failed")
                    .FirstAsync() ?? throw new UserFriendlyException("只有失败的回答可以重试。");
                await db.Updateable<AiMessage>()
                    .SetColumns(x => x.Status == "pending")
                    .SetColumns(x => x.Content == "")
                    .SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.Id == answerMessage.Id).ExecuteCommandAsync();
            }
            else
            {
                if (input == null || input.ClientMessageId == Guid.Empty || string.IsNullOrWhiteSpace(input.Content))
                    throw new UserFriendlyException("消息内容或客户端消息编号无效。");
                if (await db.Queryable<AiMessage>().AnyAsync(x => x.ConversationId == conversationId && x.ClientMessageId == input.ClientMessageId))
                    throw new UserFriendlyException("这条消息已经提交，请刷新会话。");
                userMessage = new AiMessage
                {
                    Id = IdGenerator.New(), ConversationId = conversationId, ClientMessageId = input.ClientMessageId,
                    Role = "user", Content = input.Content, Status = "completed", CreatedAt = now, UpdatedAt = now
                };
                answerMessage = new AiMessage
                {
                    Id = IdGenerator.New(), ConversationId = conversationId, ReplyToId = userMessage.Id,
                    Role = "assistant", Content = "", Status = "pending",
                    ModelCode = assistant.ModelRouteCode, CreatedAt = now, UpdatedAt = now
                };
                await db.Insertable(new[] { userMessage, answerMessage }).ExecuteCommandAsync();
                if (conversation.Title == "新对话")
                {
                    var title = input.Content.Length > 80 ? input.Content[..80] : input.Content;
                    await db.Updateable<AiConversation>().SetColumns(x => new AiConversation
                        { Title = title })
                        .Where(x => x.Id == conversationId).ExecuteCommandAsync();
                }
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        var completed = false;
        var answer = new StringBuilder();
        try
        {
            yield return new("message.started", new { messageId = answerMessage.Id, userMessageId = userMessage.Id, requestId });
            var history = await db.Queryable<AiMessage>()
                .Where(x => x.ConversationId == conversationId && x.Status == "completed" && x.Id != userMessage.Id)
                .OrderBy(x => x.CreatedAt, OrderByType.Desc).Take(16).ToListAsync();
            history.Reverse();
            var messages = history.Select(x => new AiChatMessageDto { Role = x.Role, Content = x.Content }).ToList();
            messages.Add(new AiChatMessageDto { Role = "user", Content = userMessage.Content });
            var contextLimit = configuredOptions.Value.MaxInputCharacters - instruction.Length;
            if (contextLimit <= 0 || userMessage.Content.Length > contextLimit)
                throw new UserFriendlyException("本次消息与 Prompt 超出模型上下文限制。");
            while (messages.Sum(x => x.Content.Length) > contextLimit && messages.Count > 1)
                messages.RemoveAt(0);

            var expectedModelRouteCode = assistant.ModelRouteCode;
            IReadOnlyList<AiToolDescriptor> availableTools = [];
            if (assistantTools != null && assistant.MaxToolRounds > 0)
            {
                availableTools = await assistantTools.GetAvailableDescriptorsAsync(
                    userId, orgId, conversationId, requestId, cancellationToken);
            }

            var request = new AiChatInput
            {
                ModelCode = assistant.ModelRouteCode,
                DataLevel = conversation.DataLevel,
                AllowExternalProcessing = input?.AllowExternalProcessing ?? retry!.Value.AllowExternalProcessing,
                Messages = messages,
                MaxOutputTokens = 768,
                Tools = availableTools.Count > 0 ? availableTools : null
            };
            using var scope = executionContext.Push(new AiExecutionContext(
                requestId, userId, orgId, assistant.Code, "assistant-workbench",
                PromptVersion: prompt == null ? null : $"v{prompt.VersionNo}", ConversationId: conversationId));

            AiModelToolCall? toolCall = null;
            AiChatChunkDto? firstRoundCompleted = null;
            await foreach (var chunk in chat.StreamTrustedAsync(request, instruction, cancellationToken))
            {
                if (chunk.ToolCall != null)
                {
                    toolCall = chunk.ToolCall;
                }
                else if (chunk.Content.Length > 0)
                {
                    answer.Append(chunk.Content);
                    yield return new("content.delta", new { content = chunk.Content });
                }
                if (chunk.Done)
                {
                    firstRoundCompleted = chunk;
                }
            }

            if (toolCall == null)
            {
                if (firstRoundCompleted == null || firstRoundCompleted.FinishReason != "stop")
                    throw new UserFriendlyException("模型回答未完整生成，请重试。");
                await CompleteAsync(conversationId, requestId, answerMessage.Id, answer.ToString(), firstRoundCompleted.InputTokens, firstRoundCompleted.OutputTokens);
                completed = true;
                yield return new("message.completed", new {
                    messageId = answerMessage.Id,
                    modelCode = assistant.ModelRouteCode,
                    inputTokens = firstRoundCompleted.InputTokens,
                    outputTokens = firstRoundCompleted.OutputTokens
                });
            }
            else
            {
                if (assistantTools == null)
                    throw new UserFriendlyException("未配置 AI Tool 执行环境。");

                var toolResult = await assistantTools.ExecuteAsync(
                    userId, orgId, conversationId, requestId,
                    toolCall.ToolCode, toolCall.ArgumentsJson, cancellationToken);

                var secondRoundRequest = new AiChatInput
                {
                    ModelCode = assistant.ModelRouteCode,
                    DataLevel = conversation.DataLevel,
                    AllowExternalProcessing = input?.AllowExternalProcessing ?? retry!.Value.AllowExternalProcessing,
                    Messages = messages,
                    MaxOutputTokens = 768,
                    Tools = null,
                    ToolExchange = new AiToolExchangeDto(
                        toolCall.ToolCode, toolCall.CallId, toolCall.ArgumentsJson, toolResult.PayloadJson)
                };

                var secondAnswer = new StringBuilder();
                AiChatChunkDto? secondRoundCompleted = null;
                await foreach (var chunk in chat.StreamTrustedAsync(secondRoundRequest, instruction, cancellationToken))
                {
                    if (chunk.Content.Length > 0)
                    {
                        secondAnswer.Append(chunk.Content);
                    }
                    if (chunk.Done)
                    {
                        secondRoundCompleted = chunk;
                    }
                }

                if (secondRoundCompleted == null || secondRoundCompleted.FinishReason != "stop")
                    throw new UserFriendlyException("模型整理回答未完整生成，请重试。");

                await assistantTools.RevalidateAsync(
                    userId, orgId, conversationId, requestId,
                    toolCall.ToolCode, toolCall.ArgumentsJson, toolResult,
                    expectedModelRouteCode, cancellationToken);

                var finalContent = secondAnswer.ToString();
                var totalInputTokens = (firstRoundCompleted?.InputTokens ?? 0) + (secondRoundCompleted.InputTokens ?? 0);
                var totalOutputTokens = (firstRoundCompleted?.OutputTokens ?? 0) + (secondRoundCompleted.OutputTokens ?? 0);

                await CompleteAsync(
                    conversationId, requestId, answerMessage.Id, finalContent,
                    totalInputTokens, totalOutputTokens);
                completed = true;

                yield return new("content.delta", new { content = finalContent });
                yield return new("message.completed", new {
                    messageId = answerMessage.Id,
                    modelCode = assistant.ModelRouteCode,
                    inputTokens = totalInputTokens,
                    outputTokens = totalOutputTokens
                });
            }
        }
        finally
        {
            if (!completed)
                await FailAsync(conversationId, requestId, answerMessage.Id);
        }
    }

    private async Task CompleteAsync(Guid conversationId, Guid requestId, Guid messageId, string content, long? inputTokens, long? outputTokens)
    {
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var updated = await db.Updateable<AiConversation>()
                .SetColumns(x => x.GeneratingAt == null)
                .SetColumns(x => x.GeneratingRequestId == null)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == conversationId && x.GeneratingRequestId == requestId).ExecuteCommandAsync();
            if (updated == 0) throw new UserFriendlyException("此轮生成已被新的请求接管，请刷新对话。");
            await db.Updateable<AiMessage>()
                .SetColumns(x => x.Content == content)
                .SetColumns(x => x.Status == "completed")
                .SetColumns(x => x.InputTokens == inputTokens)
                .SetColumns(x => x.OutputTokens == outputTokens)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == messageId).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task FailAsync(Guid conversationId, Guid requestId, Guid messageId)
    {
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var updated = await db.Updateable<AiConversation>()
                .SetColumns(x => x.GeneratingAt == null)
                .SetColumns(x => x.GeneratingRequestId == null)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == conversationId && x.GeneratingRequestId == requestId).ExecuteCommandAsync();
            if (updated > 0)
                await db.Updateable<AiMessage>()
                    .SetColumns(x => x.Status == "failed")
                    .SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.Id == messageId && x.Status == "pending").ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<AiConversation> GetOwnedAsync(Guid userId, Guid? orgId, Guid id) =>
        await db.Queryable<AiConversation>().Where(x => x.Id == id && x.UserId == userId && x.OrgId == orgId)
            .FirstAsync() ?? throw new UserFriendlyException("对话不存在或无法查看。");

    private static AiConversationDto ToDto(AiConversation x, string assistantName) =>
        new(x.Id, x.AssistantId, assistantName, x.Title, x.Status, x.CreatedAt, x.UpdatedAt);

    private static int GetLevelRank(string level) => level switch
    {
        "PUBLIC" => 0,
        "INTERNAL" => 1,
        "CONFIDENTIAL" => 2,
        "RESTRICTED" => 3,
        _ => int.MaxValue
    };

    private static AiMessageItemDto ToDto(AiMessage x) =>
        new(x.Id, x.ReplyToId, x.Role, x.Content, x.Status, x.ModelCode, x.CreatedAt);
}
