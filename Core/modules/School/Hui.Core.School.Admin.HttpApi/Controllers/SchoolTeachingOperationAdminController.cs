using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/school/teaching-operation")]
public sealed class SchoolTeachingOperationAdminController(SchoolTeachingOperationAdminService service) : ControllerBase
{
    [HttpGet("sessions")]
    public Task<Hui.Core.Paging.PageResult<SchoolClassSessionDto>> GetSessionsAsync([FromQuery] SchoolClassSessionQuery input) => service.GetSessionsAsync(input);

    [HttpPost("sessions/save")]
    public Task<Guid> SaveSessionAsync([FromBody] SaveSchoolClassSessionInput input) => service.SaveSessionAsync(input);

    [HttpPost("sessions/generate")]
    public Task<int> GenerateSessionsAsync([FromBody] GenerateSchoolClassSessionsInput input) => service.GenerateSessionsAsync(input);

    [HttpDelete("sessions/{id:guid}")]
    public async Task<IActionResult> DeleteSessionAsync(Guid id) { await service.DeleteSessionAsync(id); return NoContent(); }

    [HttpGet("attendance")]
    public Task<Hui.Core.Paging.PageResult<SchoolAttendanceDto>> GetAttendanceAsync([FromQuery] SchoolAttendanceQuery input) => service.GetAttendanceAsync(input);

    [HttpPost("attendance/save")]
    public async Task<IActionResult> SaveAttendanceAsync([FromBody] SaveSchoolAttendanceInput input) { await service.SaveAttendanceAsync(input); return NoContent(); }

    [HttpGet("leaves")]
    public Task<Hui.Core.Paging.PageResult<SchoolLeaveDto>> GetLeavesAsync([FromQuery] SchoolLeaveQuery input) => service.GetLeavesAsync(input);

    [HttpPost("leaves")]
    public Task<Guid> CreateLeaveAsync([FromBody] SaveSchoolLeaveInput input) => service.CreateLeaveAsync(input);

    [HttpPost("leaves/{id:guid}/review")]
    public async Task<IActionResult> ReviewLeaveAsync(Guid id, [FromBody] ReviewSchoolLeaveInput input) { await service.ReviewLeaveAsync(id, input); return NoContent(); }

    [HttpGet("exams")]
    public Task<Hui.Core.Paging.PageResult<SchoolExamDto>> GetExamsAsync([FromQuery] SchoolExamQuery input) => service.GetExamsAsync(input);

    [HttpPost("exams/save")]
    public Task<Guid> SaveExamAsync([FromBody] SaveSchoolExamInput input) => service.SaveExamAsync(input);

    [HttpPost("exams/score")]
    public async Task<IActionResult> SaveExamScoreAsync([FromBody] SaveSchoolExamScoreInput input) { await service.SaveExamScoreAsync(input); return NoContent(); }

    [HttpPost("grades/scheme")]
    public async Task<IActionResult> SaveGradeSchemeAsync([FromBody] SaveSchoolGradeSchemeInput input) { await service.SaveGradeSchemeAsync(input); return NoContent(); }

    [HttpGet("grades")]
    public Task<Hui.Core.Paging.PageResult<SchoolCourseGradeDto>> GetGradesAsync([FromQuery] SchoolCourseGradeQuery input) => service.GetGradesAsync(input);

    [HttpPost("grades/save")]
    public async Task<IActionResult> SaveGradeAsync([FromBody] SaveSchoolCourseGradeInput input) { await service.SaveGradeAsync(input); return NoContent(); }

    [HttpPost("grades/{teachingClassId:guid}/submit")]
    public async Task<IActionResult> SubmitGradesAsync(Guid teachingClassId) { await service.SubmitGradesAsync(teachingClassId); return NoContent(); }

    [HttpPost("grades/{teachingClassId:guid}/publish")]
    public async Task<IActionResult> PublishGradesAsync(Guid teachingClassId) { await service.PublishGradesAsync(teachingClassId); return NoContent(); }

    [HttpPost("grades/correct")]
    public async Task<IActionResult> CorrectGradeAsync([FromBody] CorrectSchoolCourseGradeInput input) { await service.CorrectGradeAsync(input); return NoContent(); }
}
