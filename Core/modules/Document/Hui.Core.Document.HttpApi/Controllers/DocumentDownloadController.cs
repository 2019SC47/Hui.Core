using Hui.Core.CloudDisk;
using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;

namespace Hui.Core.Document.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/downloads")]
public class DocumentDownloadController(IDocumentDownloadService service, CloudDiskService cloudDisk) : BaseApiController
{
    [HttpGet("tasks")]
    public Task<ActionResult<ApiResponse<PageResult<DocumentDownloadTaskDto>>>> GetTasksAsync([FromQuery] DocumentDownloadQuery input) =>
        RunAsync(() => service.GetListAsync(GetUserId(), input));

    [HttpGet("tasks/{id:guid}")]
    public async Task<ActionResult<ApiResponse<DocumentDownloadTaskDetailDto>>> GetTaskAsync(Guid id)
    {
        try
        {
            return SuccessOrNotFound(await service.GetAsync(GetUserId(), id));
        }
        catch (DocumentDownloadException ex)
        {
            return DownloadError(ex);
        }
    }

    [HttpPost("tasks")]
    public Task<ActionResult<ApiResponse<DocumentDownloadCommandResult>>> CreateAsync(CreateDocumentDownloadInput input) =>
        RunAsync(() => service.CreateAsync(GetUserId(), input));

    [HttpPost("tasks/{id:guid}/cancel")]
    public Task<ActionResult<ApiResponse<DocumentDownloadCommandResult>>> CancelAsync(Guid id) =>
        RunAsync(() => service.CancelAsync(GetUserId(), id));

    [HttpPost("tasks/{id:guid}/retry")]
    public Task<ActionResult<ApiResponse<DocumentDownloadCommandResult>>> RetryAsync(Guid id) =>
        RunAsync(() => service.RetryAsync(GetUserId(), id));

    [HttpPost("tasks/{id:guid}/ticket")]
    public Task<ActionResult<ApiResponse<DocumentDownloadTicketDto>>> IssueTicketAsync(Guid id) =>
        RunAsync(() => service.IssueTicketAsync(GetUserId(), id));

    [HttpGet("tasks/{id:guid}/content")]
    public async Task<IActionResult> ContentAsync(Guid id, [FromQuery] string? ticket)
    {
        var userId = GetUserId();
        try
        {
            var grant = await service.AuthorizeContentAsync(userId, id, ticket);
            try
            {
                var opened = await cloudDisk.OpenReadAsync(grant.SourceId, userId);
                await service.MarkDownloadStartedAsync(userId, id, grant.TicketId);
                return File(opened.Stream, opened.ContentType, opened.FileName, enableRangeProcessing: true);
            }
            catch (UserFriendlyException ex)
            {
                var missing = ex.Message.Contains("不存在", StringComparison.Ordinal);
                var code = missing ? DocumentDownloadErrorCodes.SourceForbidden : DocumentDownloadErrorCodes.SourceUnavailable;
                var retryable = !missing;
                var message = missing ? "文件不存在或你没有使用权限。" : "文件暂时无法下载，请稍后再试。";
                await service.FailReadAsync(userId, id, code, message, retryable);
                return DownloadError(new DocumentDownloadException(message, code, retryable));
            }
        }
        catch (DocumentDownloadException ex)
        {
            return DownloadError(ex);
        }
    }

    private async Task<ActionResult<ApiResponse<T>>> RunAsync<T>(Func<Task<T>> action)
    {
        try
        {
            return Success(await action());
        }
        catch (DocumentDownloadException ex)
        {
            return DownloadError(ex);
        }
    }

    // 不抛 UserFriendlyException：宿主过滤器会丢掉 errorCode，客户端无法区分票过期和撤权。
    private ObjectResult DownloadError(DocumentDownloadException ex) =>
        StatusCode(StatusCodes.Status403Forbidden, new ApiResponse<DocumentDownloadErrorData>
        {
            Success = false,
            Msg = ex.Message,
            Code = ApiResponseCodes.BusinessRule,
            Data = new DocumentDownloadErrorData { ErrorCode = ex.ErrorCode, Retryable = ex.Retryable }
        });

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
