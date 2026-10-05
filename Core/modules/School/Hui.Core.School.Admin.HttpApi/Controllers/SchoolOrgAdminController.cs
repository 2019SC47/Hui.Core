using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/org")]
public class SchoolOrgAdminController(SchoolOrgAdminService service) : BaseApiController
{
    [HttpGet("schools")]
    public Task<ApiResponse<PageResult<SchoolDto>>> GetSchoolsAsync([FromQuery] SchoolAdminQuery input) => SuccessAsync(service.GetSchoolsAsync(input));

    [HttpGet("schools/options")]
    [AlternativePermission("school.people.binding", "school.student.award-discipline", "school.student.graduation", "school.teaching.class", "school.teaching.schedule", "school.student.aid", "school.student.academic-change", "school.student.leave", "school.teaching.grade")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetSchoolOptionsAsync([FromQuery] SchoolAdminQuery input) =>
        SuccessAsync(service.GetSchoolOptionsAsync(input));

    [HttpPost("schools/save")]
    public Task<ApiResponse<Guid>> SaveSchoolAsync(SaveSchoolInput input) => SuccessAsync(service.SaveSchoolAsync(input));

    [HttpDelete("schools/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteSchoolAsync(Guid id) => SuccessAsync(service.DeleteSchoolAsync(id));

    [HttpGet("campuses")]
    public Task<ApiResponse<PageResult<SchoolCampusDto>>> GetCampusesAsync([FromQuery] SchoolScopedAdminQuery input) => SuccessAsync(service.GetCampusesAsync(input));

    [HttpGet("campuses/options")]
    [AlternativePermission("school.student.dormitory")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetCampusOptionsAsync([FromQuery] SchoolScopedAdminQuery input) => SuccessAsync(service.GetCampusOptionsAsync(input));

    [HttpPost("campuses/save")]
    public Task<ApiResponse<Guid>> SaveCampusAsync(SaveSchoolCampusInput input) => SuccessAsync(service.SaveCampusAsync(input));

    [HttpDelete("campuses/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCampusAsync(Guid id) => SuccessAsync(service.DeleteCampusAsync(id));

    [HttpGet("departments")]
    public Task<ApiResponse<PageResult<SchoolDepartmentDto>>> GetDepartmentsAsync([FromQuery] SchoolDepartmentAdminQuery input) => SuccessAsync(service.GetDepartmentsAsync(input));

    [HttpGet("departments/options")]
    [AlternativePermission("school.people.student")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetDepartmentOptionsAsync([FromQuery] SchoolDepartmentAdminQuery input) => SuccessAsync(service.GetDepartmentOptionsAsync(input));

    [HttpPost("departments/save")]
    public Task<ApiResponse<Guid>> SaveDepartmentAsync(SaveSchoolDepartmentInput input) => SuccessAsync(service.SaveDepartmentAsync(input));

    [HttpDelete("departments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteDepartmentAsync(Guid id) => SuccessAsync(service.DeleteDepartmentAsync(id));
}
