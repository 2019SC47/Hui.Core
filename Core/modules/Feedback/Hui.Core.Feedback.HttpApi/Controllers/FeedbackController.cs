using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.Feedback.Controllers;

[ApiController]
[Route("api/v1/feedback")]
public class FeedbackController(IFeedbackService feedbackService) : BaseApiController
{
    [HttpPost]
    [Authorize]
    public async Task<ApiResponse<object>> CreateAsync([FromBody] CreateFeedbackInput input)
    {
        var id = await feedbackService.CreateAsync(CurrentUser.GetId(), input);
        return Success((object)new { id });
    }

    [HttpGet("mine")]
    [Authorize]
    public Task<ApiResponse<PageResult<FeedbackListDto>>> GetMyListAsync([FromQuery] FeedbackQueryInput input) =>
        SuccessAsync(feedbackService.GetMyListAsync(CurrentUser.GetId(), input));

    [HttpGet("board")]
    [AllowAnonymous]
    public Task<ApiResponse<PageResult<FeedbackBoardItemDto>>> GetBoardAsync([FromQuery] FeedbackBoardQueryInput input) =>
        SuccessAsync(feedbackService.GetBoardAsync(input, CurrentUser.Id));

    [HttpGet("board/{id:guid}")]
    [AllowAnonymous]
    public Task<ApiResponse<FeedbackBoardDetailDto>> GetBoardDetailAsync(Guid id) =>
        SuccessAsync(feedbackService.GetBoardDetailAsync(id, CurrentUser.Id));

    [HttpGet("{id:guid}")]
    [Authorize]
    public Task<ApiResponse<FeedbackDetailDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(feedbackService.GetDetailAsync(id, CurrentUser.GetId()));

    [HttpPost("{id:guid}/publish")]
    [Authorize]
    public async Task<ApiResponse<object?>> PublishAsync(Guid id)
    {
        await feedbackService.PublishAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpPost("{id:guid}/unpublish")]
    [Authorize]
    public async Task<ApiResponse<object?>> UnpublishAsync(Guid id)
    {
        await feedbackService.UnpublishAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpPost("{id:guid}/vote")]
    [Authorize]
    public async Task<ApiResponse<object?>> VoteAsync(Guid id)
    {
        await feedbackService.VoteAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpDelete("{id:guid}/vote")]
    [Authorize]
    public async Task<ApiResponse<object?>> UnvoteAsync(Guid id)
    {
        await feedbackService.UnvoteAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpPost("{id:guid}/supplement")]
    [Authorize]
    public async Task<ApiResponse<object?>> AddSupplementAsync(Guid id, [FromBody] SupplementFeedbackInput input)
    {
        await feedbackService.AddSupplementAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("{id:guid}/attachments/{fileId:guid}/download")]
    [Authorize]
    public async Task<IActionResult> DownloadAttachmentAsync(Guid id, Guid fileId)
    {
        var (stream, contentType, fileName) = await feedbackService.GetAttachmentStreamAsync(id, fileId, CurrentUser.GetId());
        return File(stream, contentType, fileName, enableRangeProcessing: true);
    }

    [HttpGet("products")]
    [AllowAnonymous]
    public ApiResponse<string[]> GetProducts() => Success(FeedbackProducts.All);

    [HttpGet("types")]
    [AllowAnonymous]
    public ApiResponse<string[]> GetTypes() => Success(FeedbackTypes.All);
}
