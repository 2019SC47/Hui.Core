using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/school/student/aid")]
public class SchoolStudentAidController(SchoolPortalService service) : BaseApiController
{
    [HttpGet("programs")]
    public Task<ApiResponse<PageResult<SchoolStudentAidProgramDto>>> GetProgramsAsync([FromQuery] SchoolStudentAidQuery input) => SuccessAsync(service.GetStudentAidProgramsAsync(GetUserId(), input));
    [HttpGet("programs/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolStudentAidProgramDto>>> GetProgramAsync(Guid id, Guid? schoolId = null) => SuccessOrNotFound(await service.GetStudentAidProgramAsync(GetUserId(), id, schoolId));
    [HttpPost("applications")]
    public Task<ApiResponse<Guid>> SubmitAsync(SubmitSchoolAidInput input) => SuccessAsync(service.SubmitStudentAidAsync(GetUserId(), input));
    [HttpGet("applications")]
    public Task<ApiResponse<PageResult<SchoolStudentAidApplicationDto>>> GetApplicationsAsync([FromQuery] SchoolStudentAidQuery input) => SuccessAsync(service.GetStudentAidApplicationsAsync(GetUserId(), input));
    [HttpGet("applications/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolStudentAidApplicationDto>>> GetApplicationAsync(Guid id, Guid? schoolId = null) => SuccessOrNotFound(await service.GetStudentAidApplicationAsync(GetUserId(), id, schoolId));
    [HttpGet("applications/{id:guid}/actions")]
    public Task<ApiResponse<List<SchoolStudentAidActionDto>>> GetActionsAsync(Guid id, Guid? schoolId = null) => SuccessAsync(service.GetStudentAidActionsAsync(GetUserId(), id, schoolId));
    [HttpPost("applications/{id:guid}/cancel")]
    public Task<ApiResponse<SchoolStudentAidCancelResult>> CancelAsync(Guid id, CancelSchoolStudentAidInput input) => SuccessAsync(service.CancelStudentAidAsync(GetUserId(), id, input));
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
