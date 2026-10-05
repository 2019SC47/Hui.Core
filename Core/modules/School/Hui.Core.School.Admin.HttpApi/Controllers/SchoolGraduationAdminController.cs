using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school")]
public class SchoolGraduationAdminController(SchoolGraduationAdminService service) : BaseApiController
{
    [HttpGet("training-plans")]
    public Task<ApiResponse<PageResult<SchoolTrainingPlanDto>>> GetPlansAsync([FromQuery] SchoolTrainingPlanQuery input) =>
        SuccessAsync(service.GetPlansAsync(input));

    [HttpGet("training-plans/options")]
    public Task<ApiResponse<PageResult<SchoolTrainingPlanOptionDto>>> GetPlanOptionsAsync([FromQuery] SchoolTrainingPlanQuery input) =>
        SuccessAsync(service.GetPlanOptionsAsync(input));

    [HttpGet("training-plans/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolTrainingPlanDto>>> GetPlanAsync(Guid id, [FromQuery] Guid schoolId) =>
        SuccessOrNotFound(await service.GetPlanAsync(schoolId, id));

    [HttpPost("training-plans/save")]
    public Task<ApiResponse<Guid>> SavePlanAsync(SaveSchoolTrainingPlanInput input) =>
        SuccessAsync(service.SavePlanAsync(GetUserId(), input));

    [HttpPost("training-plans/{id:guid}/publish")]
    public Task<ApiResponse<object?>> PublishPlanAsync(Guid id, PublishSchoolTrainingPlanInput input) =>
        SuccessAsync(service.PublishPlanAsync(id, GetUserId(), input));

    [HttpGet("graduation-checks")]
    public Task<ApiResponse<PageResult<SchoolGraduationCheckDto>>> GetChecksAsync([FromQuery] SchoolGraduationCheckQuery input) =>
        SuccessAsync(service.GetChecksAsync(input));

    [HttpGet("graduation-checks/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolGraduationCheckDto>>> GetCheckAsync(Guid id, [FromQuery] Guid schoolId) =>
        SuccessOrNotFound(await service.GetCheckAsync(schoolId, id));

    [HttpPost("graduation-checks")]
    public Task<ApiResponse<List<SchoolGraduationCheckDto>>> RunChecksAsync(RunSchoolGraduationCheckInput input) =>
        SuccessAsync(service.RunChecksAsync(GetUserId(), input));

    private Guid GetUserId() =>
        Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
            ? id
            : throw new UnauthorizedAccessException();
}
