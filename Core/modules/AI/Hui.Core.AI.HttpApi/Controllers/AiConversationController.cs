using System.Text.Json;
using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;

namespace Hui.Core.AI.Controllers;

[ApiController]
[Authorize]
[Route("api/v2/ai")]
public sealed class AiConversationController(AiConversationService service) : BaseApiController
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [HttpGet("assistants")]
    public Task<ApiResponse<IReadOnlyList<AiAssistantOptionDto>>> GetAssistantsAsync() =>
        SuccessAsync(service.GetAssistantsAsync(GetUserId(), GetOrgId()));

    [HttpPost("conversations")]
    public Task<ApiResponse<Guid>> CreateAsync(CreateAiConversationInput input) =>
        SuccessAsync(service.CreateAsync(GetUserId(), GetOrgId(), input));

    [HttpGet("conversations")]
    public Task<ApiResponse<PageResult<AiConversationDto>>> GetListAsync([FromQuery] int pageIndex = 1, [FromQuery] int pageSize = 20) =>
        SuccessAsync(service.GetListAsync(GetUserId(), GetOrgId(), pageIndex, pageSize));

    [HttpGet("conversations/{id:guid}")]
    public Task<ApiResponse<AiConversationDto>> GetAsync(Guid id) =>
        SuccessAsync(service.GetAsync(GetUserId(), GetOrgId(), id));

    [HttpGet("conversations/{id:guid}/messages")]
    public Task<ApiResponse<PageResult<AiMessageItemDto>>> GetMessagesAsync(Guid id,
        [FromQuery] int pageIndex = 1, [FromQuery] int pageSize = 30) =>
        SuccessAsync(service.GetMessagesAsync(GetUserId(), GetOrgId(), id, pageIndex, pageSize));

    [HttpPost("conversations/{id:guid}/archive")]
    public Task<ApiResponse<object?>> ArchiveAsync(Guid id) =>
        SuccessAsync(service.ArchiveAsync(GetUserId(), GetOrgId(), id));

    [HttpPost("conversations/{id:guid}/messages:stream")]
    [RequestSizeLimit(65536)]
    public Task SendAsync(Guid id, SendAiConversationInput input, CancellationToken cancellationToken) =>
        WriteStreamAsync(service.SendAsync(GetUserId(), GetOrgId(), id, input, cancellationToken), cancellationToken);

    [HttpPost("conversations/{id:guid}/messages/{messageId:guid}:retry")]
    public Task RetryAsync(Guid id, Guid messageId, [FromBody] RetryAiConversationInput input, CancellationToken cancellationToken) =>
        WriteStreamAsync(service.RetryAsync(GetUserId(), GetOrgId(), id, messageId,
            input.AllowExternalProcessing, cancellationToken), cancellationToken);

    private async Task WriteStreamAsync(IAsyncEnumerable<AiConversationStreamEvent> stream, CancellationToken cancellationToken)
    {
        Response.ContentType = "text/event-stream; charset=utf-8";
        Response.Headers.CacheControl = "no-cache";
        Response.Headers["X-Accel-Buffering"] = "no";
        try
        {
            await foreach (var item in stream.WithCancellation(cancellationToken))
            {
                await Response.WriteAsync($"event: {item.Event}\ndata: {JsonSerializer.Serialize(item.Data, JsonOptions)}\n\n", cancellationToken);
                await Response.Body.FlushAsync(cancellationToken);
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { }
        catch (UserFriendlyException exception)
        {
            await Response.WriteAsync($"event: message.failed\ndata: {JsonSerializer.Serialize(new { message = exception.Message }, JsonOptions)}\n\n",
                cancellationToken);
            await Response.Body.FlushAsync(cancellationToken);
        }
    }

    private Guid GetUserId() =>
        Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
            ? id : throw new UserFriendlyException("请重新登录。");

    private Guid? GetOrgId() =>
        Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) ? id : null;
}
