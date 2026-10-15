using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.Literature.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/literature")]
public class LiteratureAdminController(ILiteratureAdminService service) : BaseApiController
{
    [HttpGet("works")]
    public Task<ApiResponse<PageResult<LiteratureAdminWorkDto>>> GetWorksAsync([FromQuery] LiteratureAdminWorkQuery input) =>
        SuccessAsync(service.GetWorksAsync(input));

    [HttpGet("works/{id:guid}/chapters")]
    public Task<ApiResponse<List<LiteratureAdminChapterDto>>> GetChaptersAsync(Guid id) =>
        SuccessAsync(service.GetChaptersAsync(id));

    [HttpPost("works/{id:guid}/status")]
    public async Task<ApiResponse<object?>> ChangeWorkStatusAsync(Guid id, [FromBody] ChangeWorkStatusInput input)
    {
        await service.ChangeWorkStatusAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpPost("chapters/{id:guid}/status")]
    public async Task<ApiResponse<object?>> ChangeChapterStatusAsync(Guid id, [FromBody] ChangeChapterStatusInput input)
    {
        await service.ChangeChapterStatusAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("comments")]
    public Task<ApiResponse<PageResult<LiteratureAdminCommentDto>>> GetCommentsAsync([FromQuery] LiteratureAdminCommentQuery input) =>
        SuccessAsync(service.GetCommentsAsync(input));

    [HttpPost("comments/{id:guid}/status")]
    public async Task<ApiResponse<object?>> ChangeCommentStatusAsync(Guid id, [FromBody] ChangeCommentStatusInput input)
    {
        await service.ChangeCommentStatusAsync(id, input);
        return Success();
    }
}
