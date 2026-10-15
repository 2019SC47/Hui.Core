using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.Feedback.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/feedback")]
public class FeedbackAdminController(IFeedbackAdminService feedbackAdminService) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<FeedbackAdminListDto>>> GetListAsync([FromQuery] FeedbackAdminQueryInput input) =>
        SuccessAsync(feedbackAdminService.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public Task<ApiResponse<FeedbackAdminDetailDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(feedbackAdminService.GetDetailAsync(id));

    [HttpPost("{id:guid}/assign")]
    public async Task<ApiResponse<object?>> AssignAsync(Guid id, [FromBody] AssignFeedbackInput input)
    {
        await feedbackAdminService.AssignAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpPost("{id:guid}/process")]
    public async Task<ApiResponse<object?>> ProcessAsync(Guid id, [FromBody] ProcessFeedbackInput input)
    {
        await feedbackAdminService.ProcessAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpPost("{id:guid}/unpublish")]
    public async Task<ApiResponse<object?>> UnpublishAsync(Guid id)
    {
        await feedbackAdminService.UnpublishAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpGet("{id:guid}/attachments/{fileId:guid}/download")]
    public async Task<IActionResult> DownloadAttachmentAsync(Guid id, Guid fileId)
    {
        var (stream, contentType, fileName) = await feedbackAdminService.GetAttachmentStreamAsync(id, fileId);
        return File(stream, contentType, fileName, enableRangeProcessing: true);
    }
}
