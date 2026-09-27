using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Hui.Core.Paging;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/dashboard")]
public class SchoolDashboardAdminController(SchoolDashboardAdminService service) : AbpControllerBase
{
    [HttpGet]
    public Task<SchoolAdminDashboardDto> GetAsync(Guid schoolId) => service.GetAsync(schoolId);

    [HttpGet("departments")]
    public Task<List<SchoolDepartmentStatsDto>> GetDepartmentStatsAsync(Guid schoolId, Guid? termId = null) =>
        service.GetDepartmentStatsAsync(schoolId, termId);

    [HttpGet("majors")]
    public Task<List<SchoolMajorStatsDto>> GetMajorStatsAsync(Guid schoolId, Guid? termId = null) =>
        service.GetMajorStatsAsync(schoolId, termId);

    [HttpGet("term-operation")]
    public Task<SchoolTermOperationDto> GetTermOperationAsync(Guid schoolId, Guid? termId = null) =>
        service.GetTermOperationAsync(schoolId, termId);

    [HttpGet("student-warnings")]
    public Task<List<SchoolStudentWarningDto>> GetStudentWarningsAsync([FromQuery] SchoolStudentWarningQuery input) =>
        service.GetStudentWarningsAsync(input);

    [HttpGet("students/{studentId:guid}/academic-record")]
    public Task<SchoolStudentAcademicRecordDto> GetStudentAcademicRecordAsync(Guid studentId, Guid schoolId) =>
        service.GetStudentAcademicRecordAsync(schoolId, studentId);

    [HttpGet("teachers/{teacherId:guid}/teaching-record")]
    public Task<SchoolTeacherTeachingRecordDto> GetTeacherTeachingRecordAsync(Guid teacherId, Guid schoolId) =>
        service.GetTeacherTeachingRecordAsync(schoolId, teacherId);

    [HttpGet("classes/{classId:guid}")]
    public Task<SchoolAdminClassDetailDto> GetClassDetailAsync(Guid classId, Guid schoolId, Guid? termId = null) =>
        service.GetClassDetailAsync(schoolId, classId, termId);

    [HttpGet("departments/{departmentId:guid}")]
    public Task<SchoolAdminDepartmentDetailDto> GetDepartmentDetailAsync(Guid departmentId, Guid schoolId, Guid? termId = null) =>
        service.GetDepartmentDetailAsync(schoolId, departmentId, termId);

    [HttpGet("term-teaching-classes")]
    public Task<PageResult<SchoolTermTeachingClassDto>> GetTermTeachingClassesAsync([FromQuery] SchoolTermTeachingClassQuery input) =>
        service.GetTermTeachingClassesAsync(input);
}
