using System.Text.Json;
using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;

namespace Hui.Core.AI.Controllers;

[ApiController]
[Authorize]
[Route("api/v2/ai")]
public class AiChatController(IAiChatService service, IAiExecutionContextAccessor executionContext) : BaseApiController
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    public AiChatController(IAiChatService service) : this(service, new AiExecutionContextAccessor()) { }


    [HttpGet("models")]
    public Task<ApiResponse<IReadOnlyList<AiModelDto>>> GetModelsAsync(CancellationToken cancellationToken) =>
        SuccessAsync(service.GetModelsAsync(cancellationToken));

    [HttpPost("chat")]
    [RequestSizeLimit(65536)]
    public async Task<ApiResponse<AiChatResultDto>> ChatAsync(AiChatInput input, CancellationToken cancellationToken)
    {
        using var scope = executionContext.Push(CreateContext());
        return Success(await service.ChatAsync(input, cancellationToken));
    }

    [HttpPost("chat:stream")]
    [RequestSizeLimit(65536)]
    public async Task StreamAsync(AiChatInput input, CancellationToken cancellationToken)
    {
        using var scope = executionContext.Push(CreateContext());
        await using var enumerator = service.StreamAsync(input, cancellationToken).GetAsyncEnumerator(cancellationToken);
        if (!await enumerator.MoveNextAsync()) return;
        Response.ContentType = "text/event-stream; charset=utf-8";
        Response.Headers.CacheControl = "no-cache";
        Response.Headers["X-Accel-Buffering"] = "no";
        try
        {
            do
            {
                var chunk = enumerator.Current;
                await WriteEventAsync(chunk.Done ? "done" : "delta", chunk, cancellationToken);
            } while (await enumerator.MoveNextAsync());
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { }
        catch (UserFriendlyException exception)
        {
            await WriteEventAsync("error", new { code = ApiResponseCodes.BusinessRule, message = exception.Message }, cancellationToken);
        }
    }

    private AiExecutionContext CreateContext()
    {
        if (!Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var userId))
            throw new UserFriendlyException("请重新登录。");
        Guid? orgId = Guid.TryParse(User.FindFirst("OrgId")?.Value, out var parsedOrg) ? parsedOrg : null;
        return new(Guid.NewGuid(), userId, orgId, "general", "generic-chat");
    }

    private async Task WriteEventAsync(string eventName, object data, CancellationToken cancellationToken)
    {
        await Response.WriteAsync($"event: {eventName}\ndata: {JsonSerializer.Serialize(data, JsonOptions)}\n\n", cancellationToken);
        await Response.Body.FlushAsync(cancellationToken);
    }
}
