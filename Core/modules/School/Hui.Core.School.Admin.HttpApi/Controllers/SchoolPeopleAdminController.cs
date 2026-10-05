using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/people")]
public class SchoolPeopleAdminController(SchoolPeopleAdminService service, SchoolAccountBindingAdminService bindingService) : BaseApiController
{
    [HttpGet("teachers")]
    public Task<ApiResponse<PageResult<SchoolTeacherDto>>> GetTeachersAsync([FromQuery] SchoolTeacherAdminQuery input) => SuccessAsync(service.GetTeachersAsync(input));

    [HttpGet("teachers/options")]
    [AlternativePermission("school.people.binding", "school.teaching.class", "school.teaching.session", "school.teaching.attendance", "school.teaching.exam", "school.teaching.grade", "school.student.leave")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetTeacherOptionsAsync([FromQuery] SchoolTeacherAdminQuery input) => SuccessAsync(service.GetTeacherOptionsAsync(input));

    [HttpPost("teachers/save")]
    public Task<ApiResponse<Guid>> SaveTeacherAsync(SaveSchoolTeacherInput input) => SuccessAsync(service.SaveTeacherAsync(input));

    [HttpDelete("teachers/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteTeacherAsync(Guid id) => SuccessAsync(service.DeleteTeacherAsync(id));

    [HttpGet("students")]
    public Task<ApiResponse<PageResult<SchoolStudentDto>>> GetStudentsAsync([FromQuery] SchoolStudentAdminQuery input) => SuccessAsync(service.GetStudentsAsync(input));

    [HttpGet("students/options")]
    [AlternativePermission("school.people.binding", "school.student.award-discipline", "school.student.graduation", "school.teaching.attendance", "school.teaching.exam", "school.teaching.enrollment", "school.student.dormitory", "school.teaching.grade", "school.student.leave", "school.student.academic-change")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetStudentOptionsAsync([FromQuery] SchoolStudentAdminQuery input) => SuccessAsync(service.GetStudentOptionsAsync(input));

    [HttpPost("students/save")]
    public Task<ApiResponse<Guid>> SaveStudentAsync(SaveSchoolStudentInput input) => SuccessAsync(service.SaveStudentAsync(input));

    [HttpDelete("students/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteStudentAsync(Guid id) => SuccessAsync(service.DeleteStudentAsync(id));

    [HttpGet("account-bindings")]
    public Task<ApiResponse<PageResult<SchoolAccountBindingDto>>> GetAccountBindingsAsync([FromQuery] SchoolAccountBindingQuery input) => SuccessAsync(bindingService.GetListAsync(input));

    [HttpPost("account-bindings/save")]
    public Task<ApiResponse<Guid>> SaveAccountBindingAsync(SaveSchoolAccountBindingInput input) => SuccessAsync(bindingService.SaveAsync(input));

    [HttpDelete("account-bindings/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAccountBindingAsync(Guid id) => SuccessAsync(bindingService.DeleteAsync(id));
}
