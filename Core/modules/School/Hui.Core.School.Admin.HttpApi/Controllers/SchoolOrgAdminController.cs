using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/org")]
public class SchoolOrgAdminController(SchoolOrgAdminService service) : AbpControllerBase
{
    [HttpGet("schools")]
    public Task<PageResult<SchoolDto>> GetSchoolsAsync([FromQuery] SchoolAdminQuery input) => service.GetSchoolsAsync(input);

    [HttpPost("schools/save")]
    public Task<Guid> SaveSchoolAsync(SaveSchoolInput input) => service.SaveSchoolAsync(input);

    [HttpDelete("schools/{id:guid}")]
    public async Task<IActionResult> DeleteSchoolAsync(Guid id) { await service.DeleteSchoolAsync(id); return NoContent(); }

    [HttpGet("campuses")]
    public Task<PageResult<SchoolCampusDto>> GetCampusesAsync([FromQuery] SchoolScopedAdminQuery input) => service.GetCampusesAsync(input);

    [HttpPost("campuses/save")]
    public Task<Guid> SaveCampusAsync(SaveSchoolCampusInput input) => service.SaveCampusAsync(input);

    [HttpDelete("campuses/{id:guid}")]
    public async Task<IActionResult> DeleteCampusAsync(Guid id) { await service.DeleteCampusAsync(id); return NoContent(); }

    [HttpGet("departments")]
    public Task<PageResult<SchoolDepartmentDto>> GetDepartmentsAsync([FromQuery] SchoolDepartmentAdminQuery input) => service.GetDepartmentsAsync(input);

    [HttpPost("departments/save")]
    public Task<Guid> SaveDepartmentAsync(SaveSchoolDepartmentInput input) => service.SaveDepartmentAsync(input);

    [HttpDelete("departments/{id:guid}")]
    public async Task<IActionResult> DeleteDepartmentAsync(Guid id) { await service.DeleteDepartmentAsync(id); return NoContent(); }
}
