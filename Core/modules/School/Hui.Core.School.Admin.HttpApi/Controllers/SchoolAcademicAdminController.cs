using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/academic")]
public class SchoolAcademicAdminController(SchoolAcademicAdminService service) : BaseApiController
{
    [HttpGet("majors")] public Task<ApiResponse<PageResult<SchoolMajorDto>>> GetMajorsAsync([FromQuery] SchoolMajorAdminQuery input) => SuccessAsync(service.GetMajorsAsync(input));
    [HttpGet("majors/options")]
    [AlternativePermission("school.people.student", "school.student.training-plan")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetMajorOptionsAsync([FromQuery] SchoolMajorAdminQuery input) => SuccessAsync(service.GetMajorOptionsAsync(input));
    [HttpPost("majors/save")] public Task<ApiResponse<Guid>> SaveMajorAsync(SaveSchoolMajorInput input) => SuccessAsync(service.SaveMajorAsync(input));
    [HttpDelete("majors/{id:guid}")] public Task<ApiResponse<object?>> DeleteMajorAsync(Guid id) => SuccessAsync(service.DeleteMajorAsync(id));

    [HttpGet("grades")] public Task<ApiResponse<PageResult<SchoolGradeDto>>> GetGradesAsync([FromQuery] SchoolScopedAdminQuery input) => SuccessAsync(service.GetGradesAsync(input));
    [HttpGet("grades/options")]
    [AlternativePermission("school.people.student", "school.student.training-plan")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetGradeOptionsAsync([FromQuery] SchoolScopedAdminQuery input) => SuccessAsync(service.GetGradeOptionsAsync(input));
    [HttpPost("grades/save")] public Task<ApiResponse<Guid>> SaveGradeAsync(SaveSchoolGradeInput input) => SuccessAsync(service.SaveGradeAsync(input));
    [HttpDelete("grades/{id:guid}")] public Task<ApiResponse<object?>> DeleteGradeAsync(Guid id) => SuccessAsync(service.DeleteGradeAsync(id));

    [HttpGet("classes")] public Task<ApiResponse<PageResult<SchoolClassDto>>> GetClassesAsync([FromQuery] SchoolClassAdminQuery input) => SuccessAsync(service.GetClassesAsync(input));
    [HttpGet("classes/options")]
    [AlternativePermission("school.people.student", "school.student.academic-change")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetClassOptionsAsync([FromQuery] SchoolClassAdminQuery input) => SuccessAsync(service.GetClassOptionsAsync(input));
    [HttpPost("classes/save")] public Task<ApiResponse<Guid>> SaveClassAsync(SaveSchoolClassInput input) => SuccessAsync(service.SaveClassAsync(input));
    [HttpDelete("classes/{id:guid}")] public Task<ApiResponse<object?>> DeleteClassAsync(Guid id) => SuccessAsync(service.DeleteClassAsync(id));

    [HttpGet("terms")] public Task<ApiResponse<PageResult<SchoolTermDto>>> GetTermsAsync([FromQuery] SchoolTermAdminQuery input) => SuccessAsync(service.GetTermsAsync(input));
    [HttpGet("terms/options")]
    [AlternativePermission("school.teaching.class", "school.teaching.schedule", "school.teaching.session", "school.teaching.attendance", "school.teaching.exam", "school.teaching.grade", "school.student.aid")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetTermOptionsAsync([FromQuery] SchoolTermAdminQuery input) => SuccessAsync(service.GetTermOptionsAsync(input));
    [HttpPost("terms/{id:guid}/current")] public Task<ApiResponse<object?>> SetCurrentTermAsync(Guid id) => SuccessAsync(service.SetCurrentTermAsync(id));
    [HttpDelete("terms/{id:guid}")] public Task<ApiResponse<object?>> DeleteTermAsync(Guid id) => SuccessAsync(service.DeleteTermAsync(id));

    [HttpGet("courses")] public Task<ApiResponse<PageResult<SchoolCourseDto>>> GetCoursesAsync([FromQuery] SchoolCourseAdminQuery input) => SuccessAsync(service.GetCoursesAsync(input));
    [HttpGet("courses/options")]
    [AlternativePermission("school.student.training-plan")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetCourseOptionsAsync([FromQuery] SchoolCourseAdminQuery input) => SuccessAsync(service.GetCourseOptionsAsync(input));
    [HttpPost("courses/save")] public Task<ApiResponse<Guid>> SaveCourseAsync(SaveSchoolCourseInput input) => SuccessAsync(service.SaveCourseAsync(input));
    [HttpDelete("courses/{id:guid}")] public Task<ApiResponse<object?>> DeleteCourseAsync(Guid id) => SuccessAsync(service.DeleteCourseAsync(id));

    [HttpGet("classrooms")] public Task<ApiResponse<PageResult<SchoolClassroomDto>>> GetClassroomsAsync([FromQuery] SchoolClassroomAdminQuery input) => SuccessAsync(service.GetClassroomsAsync(input));
    [HttpGet("classrooms/options")]
    [AlternativePermission("school.teaching.schedule", "school.teaching.session", "school.teaching.exam")]
    public Task<ApiResponse<PageResult<SchoolOptionDto>>> GetClassroomOptionsAsync([FromQuery] SchoolClassroomAdminQuery input) => SuccessAsync(service.GetClassroomOptionsAsync(input));
    [HttpPost("classrooms/save")] public Task<ApiResponse<Guid>> SaveClassroomAsync(SaveSchoolClassroomInput input) => SuccessAsync(service.SaveClassroomAsync(input));
    [HttpDelete("classrooms/{id:guid}")] public Task<ApiResponse<object?>> DeleteClassroomAsync(Guid id) => SuccessAsync(service.DeleteClassroomAsync(id));
}
