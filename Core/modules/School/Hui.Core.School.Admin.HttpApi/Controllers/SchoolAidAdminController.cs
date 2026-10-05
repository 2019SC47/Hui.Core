using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/aid")]
public class SchoolAidAdminController(SchoolAidAdminService service) : BaseApiController
{
    [HttpGet("programs")]
    public Task<ApiResponse<PageResult<SchoolAidProgramDto>>> GetProgramsAsync([FromQuery] SchoolAidProgramQuery input) => SuccessAsync(service.GetProgramsAsync(input));
    [HttpGet("programs/options")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetProgramOptionsAsync([FromQuery] SchoolAidProgramOptionsQuery input) => SuccessAsync(service.GetProgramOptionsAsync(input));
    [HttpGet("programs/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolAidProgramDto>>> GetProgramAsync(Guid id, Guid schoolId) => SuccessOrNotFound(await service.GetProgramAsync(schoolId, id));
    [HttpPost("programs")]
    public Task<ApiResponse<Guid>> CreateProgramAsync(SaveSchoolAidProgramInput input)
    {
        if (input.Id.HasValue) throw new Volo.Abp.UserFriendlyException("创建项目不能指定ID。");
        return SuccessAsync(service.SaveProgramAsync(GetUserId(), input));
    }
    [HttpPut("programs/{id:guid}")]
    public Task<ApiResponse<Guid>> UpdateProgramAsync(Guid id, SaveSchoolAidProgramInput input)
    {
        if (input.Id.HasValue && input.Id != id) throw new Volo.Abp.UserFriendlyException("项目ID与路由不一致。");
        input.Id = id;
        return SuccessAsync(service.SaveProgramAsync(GetUserId(), input));
    }
    [HttpPost("programs/{id:guid}/publish")]
    public Task<ApiResponse<SchoolAidCommandResult>> PublishAsync(Guid id, SchoolAidCommandInput input) => SuccessAsync(service.TransitionProgramAsync(id, GetUserId(), input, false));
    [HttpPost("programs/{id:guid}/close")]
    public Task<ApiResponse<SchoolAidCommandResult>> CloseAsync(Guid id, SchoolAidCommandInput input) => SuccessAsync(service.TransitionProgramAsync(id, GetUserId(), input, true));
    [HttpGet("programs/{id:guid}/actions")]
    public Task<ApiResponse<List<SchoolAidActionDto>>> GetProgramActionsAsync(Guid id, Guid schoolId) => SuccessAsync(service.GetProgramActionsAsync(schoolId, id));
    [HttpGet("applications")]
    public Task<ApiResponse<PageResult<SchoolAidApplicationDto>>> GetApplicationsAsync([FromQuery] SchoolAidApplicationQuery input) => SuccessAsync(service.GetApplicationsAsync(input));
    [HttpGet("applications/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolAidApplicationDto>>> GetApplicationAsync(Guid id, Guid schoolId) => SuccessOrNotFound(await service.GetApplicationAsync(schoolId, id));
    [HttpPost("applications/{id:guid}/review")]
    public Task<ApiResponse<SchoolAidCommandResult>> ReviewAsync(Guid id, ReviewSchoolAidInput input) => SuccessAsync(service.ReviewAsync(id, GetUserId(), input));
    [HttpGet("applications/{id:guid}/actions")]
    public Task<ApiResponse<List<SchoolAidActionDto>>> GetApplicationActionsAsync(Guid id, Guid schoolId) => SuccessAsync(service.GetApplicationActionsAsync(schoolId, id));
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
