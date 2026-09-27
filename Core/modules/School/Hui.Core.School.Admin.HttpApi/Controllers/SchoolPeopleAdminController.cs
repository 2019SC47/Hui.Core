using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/people")]
public class SchoolPeopleAdminController(SchoolPeopleAdminService service, SchoolAccountBindingAdminService bindingService) : AbpControllerBase
{
    [HttpGet("teachers")]
    public Task<PageResult<SchoolTeacherDto>> GetTeachersAsync([FromQuery] SchoolTeacherAdminQuery input) => service.GetTeachersAsync(input);

    [HttpPost("teachers/save")]
    public Task<Guid> SaveTeacherAsync(SaveSchoolTeacherInput input) => service.SaveTeacherAsync(input);

    [HttpDelete("teachers/{id:guid}")]
    public async Task<IActionResult> DeleteTeacherAsync(Guid id) { await service.DeleteTeacherAsync(id); return NoContent(); }

    [HttpGet("students")]
    public Task<PageResult<SchoolStudentDto>> GetStudentsAsync([FromQuery] SchoolStudentAdminQuery input) => service.GetStudentsAsync(input);

    [HttpPost("students/save")]
    public Task<Guid> SaveStudentAsync(SaveSchoolStudentInput input) => service.SaveStudentAsync(input);

    [HttpDelete("students/{id:guid}")]
    public async Task<IActionResult> DeleteStudentAsync(Guid id) { await service.DeleteStudentAsync(id); return NoContent(); }

    [HttpGet("account-bindings")]
    public Task<PageResult<SchoolAccountBindingDto>> GetAccountBindingsAsync([FromQuery] SchoolAccountBindingQuery input) => bindingService.GetListAsync(input);

    [HttpPost("account-bindings/save")]
    public Task<Guid> SaveAccountBindingAsync(SaveSchoolAccountBindingInput input) => bindingService.SaveAsync(input);

    [HttpDelete("account-bindings/{id:guid}")]
    public async Task<IActionResult> DeleteAccountBindingAsync(Guid id) { await bindingService.DeleteAsync(id); return NoContent(); }
}
