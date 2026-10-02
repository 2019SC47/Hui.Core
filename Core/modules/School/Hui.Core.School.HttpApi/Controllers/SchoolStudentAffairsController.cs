using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/school/student")]
public class SchoolStudentAffairsController(SchoolPortalService service) : BaseApiController
{
    [HttpGet("award-disciplines")]
    public Task<ApiResponse<PageResult<SchoolStudentAwardDisciplineDto>>> GetAwardsAsync([FromQuery] SchoolStudentAffairsQuery input) => SuccessAsync(service.GetStudentAwardDisciplinesAsync(GetUserId(), input));
    [HttpGet("award-disciplines/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolStudentAwardDisciplineDto>>> GetAwardAsync(Guid id, Guid? schoolId = null) => SuccessOrNotFound(await service.GetStudentAwardDisciplineAsync(GetUserId(), id, schoolId));
    [HttpGet("award-disciplines/{id:guid}/actions")]
    public Task<ApiResponse<List<SchoolStudentAwardActionDto>>> GetAwardActionsAsync(Guid id, Guid? schoolId = null) => SuccessAsync(service.GetStudentAwardActionsAsync(GetUserId(), id, schoolId));
    [HttpGet("academic-changes")]
    public Task<ApiResponse<PageResult<SchoolStudentAcademicChangeDto>>> GetAcademicChangesAsync([FromQuery] SchoolStudentAcademicChangeQuery input) => SuccessAsync(service.GetStudentAcademicChangesAsync(GetUserId(), input));
    [HttpGet("academic-changes/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolStudentAcademicChangeDto>>> GetAcademicChangeAsync(Guid id, Guid? schoolId = null) => SuccessOrNotFound(await service.GetStudentAcademicChangeAsync(GetUserId(), id, schoolId));
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
