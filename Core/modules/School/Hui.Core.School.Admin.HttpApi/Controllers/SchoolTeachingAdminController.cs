using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/school/teaching")]
public sealed class SchoolTeachingAdminController(SchoolTeachingAdminService service) : ControllerBase
{
    [HttpGet("offerings")]
    public Task<PageResult<SchoolCourseOfferingDto>> GetOfferingsAsync([FromQuery] SchoolCourseOfferingAdminQuery input) => service.GetOfferingsAsync(input);

    [HttpPost("offerings/save")]
    public Task<Guid> SaveOfferingAsync([FromBody] SaveSchoolCourseOfferingInput input) => service.SaveOfferingAsync(input);

    [HttpDelete("offerings/{id:guid}")]
    public async Task<IActionResult> DeleteOfferingAsync(Guid id)
    {
        await service.DeleteOfferingAsync(id);
        return NoContent();
    }

    [HttpGet("classes")]
    public Task<PageResult<SchoolTeachingClassDto>> GetClassesAsync([FromQuery] SchoolTeachingClassAdminQuery input) => service.GetClassesAsync(input);

    [HttpPost("classes/save")]
    public Task<Guid> SaveClassAsync([FromBody] SaveSchoolTeachingClassInput input) => service.SaveClassAsync(input);

    [HttpDelete("classes/{id:guid}")]
    public async Task<IActionResult> DeleteClassAsync(Guid id)
    {
        await service.DeleteClassAsync(id);
        return NoContent();
    }

    [HttpGet("schedules")]
    public Task<PageResult<SchoolScheduleDto>> GetSchedulesAsync([FromQuery] SchoolScheduleAdminQuery input) => service.GetSchedulesAsync(input);

    [HttpPost("schedules/save")]
    public Task<Guid> SaveScheduleAsync([FromBody] SaveSchoolScheduleInput input) => service.SaveScheduleAsync(input);

    [HttpDelete("schedules/{id:guid}")]
    public async Task<IActionResult> DeleteScheduleAsync(Guid id)
    {
        await service.DeleteScheduleAsync(id);
        return NoContent();
    }

    [HttpGet("enrollments")]
    public Task<PageResult<SchoolEnrollmentDto>> GetEnrollmentsAsync([FromQuery] SchoolEnrollmentAdminQuery input) => service.GetEnrollmentsAsync(input);

    [HttpPost("enrollments")]
    public Task<Guid> EnrollAsync([FromBody] SaveSchoolEnrollmentInput input) => service.EnrollAsync(input);

    [HttpPost("enrollments/{id:guid}/drop")]
    public async Task<IActionResult> DropEnrollmentAsync(Guid id)
    {
        await service.DropEnrollmentAsync(id);
        return NoContent();
    }
}
