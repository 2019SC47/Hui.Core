using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/school/teaching")]
public sealed class SchoolTeachingAdminController(SchoolTeachingAdminService service) : BaseApiController
{
    [HttpGet("offerings")]
    public Task<ApiResponse<PageResult<SchoolCourseOfferingDto>>> GetOfferingsAsync([FromQuery] SchoolCourseOfferingAdminQuery input) => SuccessAsync(service.GetOfferingsAsync(input));

    [HttpPost("offerings/save")]
    public Task<ApiResponse<Guid>> SaveOfferingAsync([FromBody] SaveSchoolCourseOfferingInput input) => SuccessAsync(service.SaveOfferingAsync(input));

    [HttpDelete("offerings/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteOfferingAsync(Guid id) => SuccessAsync(service.DeleteOfferingAsync(id));

    [HttpGet("classes")]
    public Task<ApiResponse<PageResult<SchoolTeachingClassDto>>> GetClassesAsync([FromQuery] SchoolTeachingClassAdminQuery input) => SuccessAsync(service.GetClassesAsync(input));

    [HttpPost("classes/save")]
    public Task<ApiResponse<Guid>> SaveClassAsync([FromBody] SaveSchoolTeachingClassInput input) => SuccessAsync(service.SaveClassAsync(input));

    [HttpDelete("classes/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteClassAsync(Guid id) => SuccessAsync(service.DeleteClassAsync(id));

    [HttpGet("schedules")]
    public Task<ApiResponse<PageResult<SchoolScheduleDto>>> GetSchedulesAsync([FromQuery] SchoolScheduleAdminQuery input) => SuccessAsync(service.GetSchedulesAsync(input));

    [HttpPost("schedules/save")]
    public Task<ApiResponse<Guid>> SaveScheduleAsync([FromBody] SaveSchoolScheduleInput input) => SuccessAsync(service.SaveScheduleAsync(input));

    [HttpDelete("schedules/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteScheduleAsync(Guid id) => SuccessAsync(service.DeleteScheduleAsync(id));

    [HttpGet("enrollments")]
    public Task<ApiResponse<PageResult<SchoolEnrollmentDto>>> GetEnrollmentsAsync([FromQuery] SchoolEnrollmentAdminQuery input) => SuccessAsync(service.GetEnrollmentsAsync(input));

    [HttpPost("enrollments")]
    public Task<ApiResponse<Guid>> EnrollAsync([FromBody] SaveSchoolEnrollmentInput input) => SuccessAsync(service.EnrollAsync(input));

    [HttpPost("enrollments/{id:guid}/drop")]
    public Task<ApiResponse<object?>> DropEnrollmentAsync(Guid id) => SuccessAsync(service.DropEnrollmentAsync(id));
}
