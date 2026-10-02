using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/student/academic-changes")]
public class SchoolAcademicChangeAdminController(SchoolAcademicChangeAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<SchoolAcademicChangeDto>>> GetListAsync([FromQuery] SchoolAcademicChangeQuery input) => SuccessAsync(service.GetListAsync(input));
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolAcademicChangeDto>>> GetAsync(Guid id, [FromQuery] Guid schoolId) => SuccessOrNotFound(await service.GetAsync(schoolId, id));
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateSchoolAcademicChangeInput input) => SuccessAsync(service.CreateAsync(GetUserId(), input));
    [HttpPost("{id:guid}/review")]
    public Task<ApiResponse<object?>> ReviewAsync(Guid id, ReviewSchoolAcademicChangeInput input) => SuccessAsync(service.ReviewAsync(id, GetUserId(), input));
    [HttpPost("{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id, CancelSchoolAcademicChangeInput input) => SuccessAsync(service.CancelAsync(id, GetUserId(), input));
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
