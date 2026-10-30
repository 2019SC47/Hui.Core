using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class ChatApiClient(HttpClient http)
{
    public async Task<List<ChatSessionDto>> GetSessionsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/chat/sessions", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<ChatSessionDto>>(response, cancellationToken);
    }

    public async Task<Guid> CreatePrivateSessionAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/chat/private",
            new { userId }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    /// <summary>消息按 CreatedAt 倒序分页；桌面端展示前先反转，加载更早即取下一页。</summary>
    public async Task<PagedResult<ChatMessageDto>> GetMessagesAsync(Guid sessionId, int pageIndex, int pageSize = 30, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/chat/sessions/{sessionId}/messages?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<ChatMessageDto>>(response, cancellationToken);
    }

    /// <summary>
    /// 断线补拉：服务端按 ChangeSequence 升序返回变更，Limit 合法区间 1-100（ChatService.SyncMessagesAsync）。
    /// 游标只走 changeSequence：撤回是改写原消息并抬高 changeSequence、不改 sequence，按 sequence 判重会漏撤回。
    /// </summary>
    public async Task<ChatMessageSyncDto> SyncMessagesAsync(Guid sessionId, long afterChangeSequence, int limit = 100, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/chat/sessions/{sessionId}/messages/sync?afterChangeSequence={afterChangeSequence}&limit={limit}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ChatMessageSyncDto>(response, cancellationToken);
    }

    public async Task<ChatMessageDto> SendTextAsync(Guid sessionId, string content, Guid? replyMessageId = null, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync($"api/v1/chat/sessions/{sessionId}/messages",
            new { messageType = "text", content, replyMessageId }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ChatMessageDto>(response, cancellationToken);
    }

    public async Task<ChatMessageDto> RecallAsync(Guid sessionId, Guid messageId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/chat/sessions/{sessionId}/messages/{messageId}/recall", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ChatMessageDto>(response, cancellationToken);
    }

    public async Task MarkReadAsync(Guid sessionId, Guid messageId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PutAsync($"api/v1/chat/sessions/{sessionId}/read/{messageId}", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<ChatAiStateDto> GetAiStateAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/chat/sessions/{sessionId}/ai", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ChatAiStateDto>(response, cancellationToken);
    }

    public async Task SetAiModelAsync(Guid sessionId, string modelCode, CancellationToken cancellationToken = default)
    {
        using var response = await http.PutAsJsonAsync($"api/v1/chat/sessions/{sessionId}/ai/model",
            new SetChatAiModelInput { ModelCode = modelCode }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task RetryAiReplyAsync(Guid sessionId, Guid sourceId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/chat/sessions/{sessionId}/ai/replies/{sourceId}/retry", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}

public sealed class ChatSessionDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Avatar { get; set; }
    public Guid? OwnerId { get; set; }
    public string? Description { get; set; }
    public int MemberCount { get; set; }
    public int UnreadCount { get; set; }
    public bool IsMuted { get; set; }
    public ChatMessageDto? LastMessage { get; set; }
}

public sealed class ChatMessageDto
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public Guid SenderId { get; set; }
    public long Sequence { get; set; }
    public long ChangeSequence { get; set; }
    public string? SenderName { get; set; }
    public string MessageType { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? FileUrl { get; set; }
    public bool IsAiGenerated { get; set; }
    public string? AiModelCode { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>补拉结果：游标只前进，HasMore 表示服务端还有未带回的变更。</summary>
public sealed class ChatMessageSyncDto
{
    public List<ChatMessageDto> Items { get; set; } = [];
    public long NextSequence { get; set; }
    public long NextChangeSequence { get; set; }
    public bool HasMore { get; set; }
}

public sealed record ChatAiStateDto(
    bool RuntimeEnabled,
    bool IsAi,
    Guid? BotUserId,
    string? ModelCode,
    IReadOnlyList<ChatAiModelDto> Models,
    Guid? SourceMessageId,
    string? ReplyState,
    string? FailureCode);

public sealed record ChatAiModelDto(
    string Code,
    string RemoteModel,
    bool? Available,
    string? Reason);

public sealed class SetChatAiModelInput
{
    public string ModelCode { get; set; } = "general.fast";
}

