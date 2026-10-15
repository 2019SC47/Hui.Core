using Hui.Core.AI;
using Hui.Core.Chat.Entities;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Chat;

public sealed class ChatAiProcessor(ChatAiQueue queue, ISqlSugarClient db, IAiPersonaChatService model,
    ChatService chat, IOptions<AiOptions> options, ILogger<ChatAiProcessor> logger,
    IAiExecutionContextAccessor? executionContext = null) : ITransientDependency

{
    public async Task<bool> ProcessOneAsync(CancellationToken cancellationToken)
    {
        var job = await queue.ClaimAsync();
        if (job == null) return false;
        ChatAiUserProfile profile;
        try { profile = await queue.ValidateAsync(job); }
        catch (UserFriendlyException)
        {
            await queue.ReleaseAsync(job, true, "context_changed");
            return true;
        }
        var source = await db.Queryable<ChatMessage>().Where(x => x.Id == job.SourceMessageId).FirstAsync();
        if (source == null)
        {
            await queue.ReleaseAsync(job, true, "context_changed");
            return true;
        }
        var history = await db.Queryable<ChatMessage>().Where(x => x.SessionId == job.SessionId
                && x.Sequence <= source.Sequence && x.MessageType == ChatMessageTypes.Text)
            .OrderByDescending(x => x.Sequence).Take(12).ToListAsync();
        history.Reverse();
        var budget = options.Value.MaxInputCharacters - profile.Persona.Length - 400;
        while (history.Count > 1 && history.Sum(x => x.Content?.Length ?? 0) > budget) history.RemoveAt(0);
        if (history.Sum(x => x.Content?.Length ?? 0) > budget)
        {
            await queue.ReleaseAsync(job, false, "input_too_long", true);
            return true;
        }
        try
        {
            using var aiScope = executionContext?.Push(new AiExecutionContext(
                Guid.NewGuid(), source.SenderId, null, "chat.persona", "chat-ai-reply",
                TargetType: "chat.session", TargetId: job.SessionId,
                PromptVersion: $"chat-ai-profile.r{profile.Revision}", ConversationId: job.SessionId));

            var result = await model.GenerateAsync(job.ModelCode, profile.Persona,
                history.Select(x => new AiChatMessageDto { Role = x.SenderId == job.BotUserId ? "assistant" : "user", Content = x.Content ?? "" }).ToList(), cancellationToken);
            if (result.FinishReason != "stop" || string.IsNullOrWhiteSpace(result.Content))
            {
                await queue.ReleaseAsync(job, false, "incomplete_reply", true);
                return true;
            }
            cancellationToken.ThrowIfCancellationRequested();
            try { await chat.SendAiReplyAsync(job, result.Content); }
            catch (UserFriendlyException) { await queue.ReleaseAsync(job, true, "context_changed"); }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            await queue.ReleaseAsync(job, false, "interrupted");
            throw;
        }
        catch (Exception exception)
        {
            logger.LogWarning("AI reply {SourceId} failed: {ErrorType}", job.SourceMessageId, exception.GetType().Name);
            await queue.ReleaseAsync(job, false, "generation_failed");
        }
        return true;
    }
}
