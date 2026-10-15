using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.Literature.Controllers;

[ApiController]
[Route("api/v1/literature")]
public class LiteratureController(ILiteratureService service) : BaseApiController
{
    [HttpPost("works")]
    [Authorize]
    public async Task<ApiResponse<object>> CreateWorkAsync([FromBody] CreateWorkInput input)
    {
        var id = await service.CreateWorkAsync(CurrentUser.GetId(), input);
        return Success((object)new { id });
    }

    [HttpPut("works/{id:guid}")]
    [Authorize]
    public async Task<ApiResponse<object?>> UpdateWorkAsync(Guid id, [FromBody] UpdateWorkInput input)
    {
        await service.UpdateWorkAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("works")]
    [AllowAnonymous]
    public Task<ApiResponse<PageResult<WorkListDto>>> GetWorksAsync([FromQuery] WorkQueryInput input) =>
        SuccessAsync(service.GetWorksAsync(input));

    [HttpGet("works/mine")]
    [Authorize]
    public Task<ApiResponse<PageResult<WorkListDto>>> GetMyWorksAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetMyWorksAsync(CurrentUser.GetId(), input));

    [HttpGet("works/{id:guid}")]
    [AllowAnonymous]
    public Task<ApiResponse<WorkDetailDto>> GetWorkDetailAsync(Guid id) =>
        SuccessAsync(service.GetWorkDetailAsync(id, CurrentUser.Id));

    [HttpPost("works/{workId:guid}/volumes")]
    [Authorize]
    public async Task<ApiResponse<object>> CreateVolumeAsync(Guid workId, [FromBody] CreateVolumeInput input)
    {
        var id = await service.CreateVolumeAsync(workId, CurrentUser.GetId(), input);
        return Success((object)new { id });
    }

    [HttpPut("volumes/{id:guid}")]
    [Authorize]
    public async Task<ApiResponse<object?>> UpdateVolumeAsync(Guid id, [FromBody] UpdateVolumeInput input)
    {
        await service.UpdateVolumeAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpPost("works/{workId:guid}/chapters")]
    [Authorize]
    public async Task<ApiResponse<object>> CreateChapterAsync(Guid workId, [FromBody] CreateChapterInput input)
    {
        var id = await service.CreateChapterAsync(workId, CurrentUser.GetId(), input);
        return Success((object)new { id });
    }

    [HttpPut("chapters/{id:guid}/draft")]
    [Authorize]
    public async Task<ApiResponse<object?>> SaveChapterDraftAsync(Guid id, [FromBody] SaveChapterDraftInput input)
    {
        await service.SaveChapterDraftAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("chapters/{id:guid}/draft")]
    [Authorize]
    public Task<ApiResponse<ChapterDraftDto>> GetChapterDraftAsync(Guid id) =>
        SuccessAsync(service.GetChapterDraftAsync(id, CurrentUser.GetId()));

    [HttpPost("chapters/{id:guid}/publish")]
    [Authorize]
    public async Task<ApiResponse<object?>> PublishChapterAsync(Guid id, [FromBody] PublishChapterInput input)
    {
        await service.PublishChapterAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("chapters/{id:guid}")]
    [AllowAnonymous]
    public Task<ApiResponse<ChapterDetailDto>> GetChapterDetailAsync(Guid id) =>
        SuccessAsync(service.GetChapterDetailAsync(id, CurrentUser.Id));

    [HttpPost("bookshelf/{workId:guid}")]
    [Authorize]
    public async Task<ApiResponse<object?>> AddToBookshelfAsync(Guid workId)
    {
        await service.AddToBookshelfAsync(workId, CurrentUser.GetId());
        return Success();
    }

    [HttpDelete("bookshelf/{workId:guid}")]
    [Authorize]
    public async Task<ApiResponse<object?>> RemoveFromBookshelfAsync(Guid workId)
    {
        await service.RemoveFromBookshelfAsync(workId, CurrentUser.GetId());
        return Success();
    }

    [HttpGet("bookshelf")]
    [Authorize]
    public Task<ApiResponse<List<BookshelfItemDto>>> GetMyBookshelfAsync() =>
        SuccessAsync(service.GetMyBookshelfAsync(CurrentUser.GetId()));

    [HttpPost("progress")]
    [Authorize]
    public async Task<ApiResponse<object?>> SaveProgressAsync([FromBody] SaveProgressInput input)
    {
        await service.SaveProgressAsync(CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("progress/{workId:guid}")]
    [Authorize]
    public Task<ApiResponse<ReadingProgressDto?>> GetProgressAsync(Guid workId) =>
        SuccessAsync(service.GetProgressAsync(workId, CurrentUser.GetId()));

    [HttpGet("comments")]
    public Task<ApiResponse<PageResult<LiteratureCommentDto>>> GetCommentsAsync([FromQuery] LiteratureCommentQueryInput input) =>
        SuccessAsync(service.GetCommentsAsync(input, CurrentUser.Id));

    [HttpPost("comments")]
    [Authorize]
    public Task<ApiResponse<Guid>> CreateCommentAsync([FromBody] CreateLiteratureCommentInput input) =>
        SuccessAsync(service.CreateCommentAsync(CurrentUser.GetId(), input));

    [HttpPost("comments/{id:guid}/like")]
    [Authorize]
    public async Task<ApiResponse<object?>> LikeCommentAsync(Guid id)
    {
        await service.LikeCommentAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpDelete("comments/{id:guid}/like")]
    [Authorize]
    public async Task<ApiResponse<object?>> UnlikeCommentAsync(Guid id)
    {
        await service.UnlikeCommentAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpDelete("comments/{id:guid}")]
    [Authorize]
    public async Task<ApiResponse<object?>> DeleteCommentAsync(Guid id)
    {
        await service.DeleteMyCommentAsync(id, CurrentUser.GetId());
        return Success();
    }
}
