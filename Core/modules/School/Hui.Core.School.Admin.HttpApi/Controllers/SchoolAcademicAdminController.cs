using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/academic")]
public class SchoolAcademicAdminController(SchoolAcademicAdminService service) : AbpControllerBase
{
    [HttpGet("majors")] public Task<PageResult<SchoolMajorDto>> GetMajorsAsync([FromQuery] SchoolMajorAdminQuery input) => service.GetMajorsAsync(input);
    [HttpPost("majors/save")] public Task<Guid> SaveMajorAsync(SaveSchoolMajorInput input) => service.SaveMajorAsync(input);
    [HttpDelete("majors/{id:guid}")] public async Task<IActionResult> DeleteMajorAsync(Guid id) { await service.DeleteMajorAsync(id); return NoContent(); }

    [HttpGet("grades")] public Task<PageResult<SchoolGradeDto>> GetGradesAsync([FromQuery] SchoolScopedAdminQuery input) => service.GetGradesAsync(input);
    [HttpPost("grades/save")] public Task<Guid> SaveGradeAsync(SaveSchoolGradeInput input) => service.SaveGradeAsync(input);
    [HttpDelete("grades/{id:guid}")] public async Task<IActionResult> DeleteGradeAsync(Guid id) { await service.DeleteGradeAsync(id); return NoContent(); }

    [HttpGet("classes")] public Task<PageResult<SchoolClassDto>> GetClassesAsync([FromQuery] SchoolClassAdminQuery input) => service.GetClassesAsync(input);
    [HttpPost("classes/save")] public Task<Guid> SaveClassAsync(SaveSchoolClassInput input) => service.SaveClassAsync(input);
    [HttpDelete("classes/{id:guid}")] public async Task<IActionResult> DeleteClassAsync(Guid id) { await service.DeleteClassAsync(id); return NoContent(); }

    [HttpGet("terms")] public Task<PageResult<SchoolTermDto>> GetTermsAsync([FromQuery] SchoolTermAdminQuery input) => service.GetTermsAsync(input);
    [HttpPost("terms/save")] public Task<Guid> SaveTermAsync(SaveSchoolTermInput input) => service.SaveTermAsync(input);
    [HttpDelete("terms/{id:guid}")] public async Task<IActionResult> DeleteTermAsync(Guid id) { await service.DeleteTermAsync(id); return NoContent(); }

    [HttpGet("courses")] public Task<PageResult<SchoolCourseDto>> GetCoursesAsync([FromQuery] SchoolCourseAdminQuery input) => service.GetCoursesAsync(input);
    [HttpPost("courses/save")] public Task<Guid> SaveCourseAsync(SaveSchoolCourseInput input) => service.SaveCourseAsync(input);
    [HttpDelete("courses/{id:guid}")] public async Task<IActionResult> DeleteCourseAsync(Guid id) { await service.DeleteCourseAsync(id); return NoContent(); }

    [HttpGet("classrooms")] public Task<PageResult<SchoolClassroomDto>> GetClassroomsAsync([FromQuery] SchoolClassroomAdminQuery input) => service.GetClassroomsAsync(input);
    [HttpPost("classrooms/save")] public Task<Guid> SaveClassroomAsync(SaveSchoolClassroomInput input) => service.SaveClassroomAsync(input);
    [HttpDelete("classrooms/{id:guid}")] public async Task<IActionResult> DeleteClassroomAsync(Guid id) { await service.DeleteClassroomAsync(id); return NoContent(); }
}
