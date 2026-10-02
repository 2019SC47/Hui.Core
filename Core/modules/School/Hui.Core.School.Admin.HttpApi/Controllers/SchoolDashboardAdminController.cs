using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/dashboard")]
public class SchoolDashboardAdminController(SchoolDashboardAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<SchoolAdminDashboardDto>> GetAsync(Guid schoolId) => SuccessAsync(service.GetAsync(schoolId));

    [HttpGet("departments")]
    public Task<ApiResponse<List<SchoolDepartmentStatsDto>>> GetDepartmentStatsAsync(Guid schoolId, Guid? termId = null) =>
        SuccessAsync(service.GetDepartmentStatsAsync(schoolId, termId));

    [HttpGet("majors")]
    public Task<ApiResponse<List<SchoolMajorStatsDto>>> GetMajorStatsAsync(Guid schoolId, Guid? termId = null) =>
        SuccessAsync(service.GetMajorStatsAsync(schoolId, termId));

    [HttpGet("term-operation")]
    public Task<ApiResponse<SchoolTermOperationDto>> GetTermOperationAsync(Guid schoolId, Guid? termId = null) =>
        SuccessAsync(service.GetTermOperationAsync(schoolId, termId));

    [HttpGet("student-warnings")]
    public Task<ApiResponse<List<SchoolStudentWarningDto>>> GetStudentWarningsAsync([FromQuery] SchoolStudentWarningQuery input) =>
        SuccessAsync(service.GetStudentWarningsAsync(input));

    [HttpGet("students/{studentId:guid}/academic-record")]
    public Task<ApiResponse<SchoolStudentAcademicRecordDto>> GetStudentAcademicRecordAsync(Guid studentId, Guid schoolId) =>
        SuccessAsync(service.GetStudentAcademicRecordAsync(schoolId, studentId));

    [HttpGet("teachers/{teacherId:guid}/teaching-record")]
    public Task<ApiResponse<SchoolTeacherTeachingRecordDto>> GetTeacherTeachingRecordAsync(Guid teacherId, Guid schoolId) =>
        SuccessAsync(service.GetTeacherTeachingRecordAsync(schoolId, teacherId));

    [HttpGet("classes/{classId:guid}")]
    public Task<ApiResponse<SchoolAdminClassDetailDto>> GetClassDetailAsync(Guid classId, Guid schoolId, Guid? termId = null) =>
        SuccessAsync(service.GetClassDetailAsync(schoolId, classId, termId));

    [HttpGet("departments/{departmentId:guid}")]
    public Task<ApiResponse<SchoolAdminDepartmentDetailDto>> GetDepartmentDetailAsync(Guid departmentId, Guid schoolId, Guid? termId = null) =>
        SuccessAsync(service.GetDepartmentDetailAsync(schoolId, departmentId, termId));

    [HttpGet("term-teaching-classes")]
    public Task<ApiResponse<PageResult<SchoolTermTeachingClassDto>>> GetTermTeachingClassesAsync([FromQuery] SchoolTermTeachingClassQuery input) =>
        SuccessAsync(service.GetTermTeachingClassesAsync(input));
}
