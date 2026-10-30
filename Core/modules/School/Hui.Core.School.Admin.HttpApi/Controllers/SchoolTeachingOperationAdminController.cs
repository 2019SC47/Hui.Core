using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/school/teaching-operation")]
public sealed class SchoolTeachingOperationAdminController(SchoolTeachingOperationAdminService service) : BaseApiController
{
    [HttpGet("sessions")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolClassSessionDto>>> GetSessionsAsync([FromQuery] SchoolClassSessionQuery input) => SuccessAsync(service.GetSessionsAsync(input));

    [HttpGet("sessions/options")]
    [AlternativePermission("school.teaching.attendance")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolClassSessionOptionDto>>> GetSessionOptionsAsync([FromQuery] SchoolClassSessionQuery input) => SuccessAsync(service.GetSessionOptionsAsync(input));

    [HttpPost("sessions/save")]
    public Task<ApiResponse<Guid>> SaveSessionAsync([FromBody] SaveSchoolClassSessionInput input) => SuccessAsync(service.SaveSessionAsync(input));

    [HttpPost("sessions/generate")]
    public Task<ApiResponse<int>> GenerateSessionsAsync([FromBody] GenerateSchoolClassSessionsInput input) => SuccessAsync(service.GenerateSessionsAsync(input));

    [HttpDelete("sessions/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteSessionAsync(Guid id) => SuccessAsync(service.DeleteSessionAsync(id));

    [HttpGet("attendance")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolAttendanceDto>>> GetAttendanceAsync([FromQuery] SchoolAttendanceQuery input) => SuccessAsync(service.GetAttendanceAsync(input));

    [HttpPost("attendance/save")]
    public Task<ApiResponse<object?>> SaveAttendanceAsync([FromBody] SaveSchoolAttendanceInput input) => SuccessAsync(service.SaveAttendanceAsync(input));

    [HttpGet("attendance/changes")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolAttendanceChangeLogDto>>> GetAttendanceChangesAsync([FromQuery] SchoolAttendanceChangeQuery input) => SuccessAsync(service.GetAttendanceChangesAsync(input));

    [HttpPost("attendance/correct")]
    public Task<ApiResponse<object?>> CorrectAttendanceAsync([FromBody] CorrectSchoolAttendanceInput input) => SuccessAsync(service.CorrectAttendanceAsync(input));

    [HttpPost("attendance/revoke")]
    public Task<ApiResponse<object?>> RevokeAttendanceAsync([FromBody] RevokeSchoolAttendanceInput input) => SuccessAsync(service.RevokeAttendanceAsync(input));

    [HttpGet("leaves")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolLeaveDto>>> GetLeavesAsync([FromQuery] SchoolLeaveQuery input) => SuccessAsync(service.GetLeavesAsync(input));

    [HttpGet("leaves/{id:guid}/approvals")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolLeaveApprovalDto>>> GetLeaveApprovalsAsync(
        Guid id, [FromQuery] Hui.Core.Paging.PageRequest input) => SuccessAsync(service.GetLeaveApprovalsAsync(id, input));


    [HttpPost("leaves")]
    public Task<ApiResponse<Guid>> CreateLeaveAsync([FromBody] SaveSchoolLeaveInput input) => SuccessAsync(service.CreateLeaveAsync(input));

    [HttpPost("leaves/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelLeaveAsync(Guid id) => SuccessAsync(service.CancelLeaveAsync(id));


    [HttpPost("leaves/{id:guid}/review")]
    public Task<ApiResponse<object?>> ReviewLeaveAsync(Guid id, [FromBody] ReviewSchoolLeaveInput input) => SuccessAsync(service.ReviewLeaveAsync(id, input));

    [HttpGet("exams")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolExamDto>>> GetExamsAsync([FromQuery] SchoolExamQuery input) => SuccessAsync(service.GetExamsAsync(input));

    [HttpGet("exams/{examId:guid}/scores")]
    public Task<ApiResponse<List<SchoolExamScoreDto>>> GetExamScoresAsync(Guid examId) => SuccessAsync(service.GetExamScoresAsync(examId));


    [HttpPost("exams/save")]
    public Task<ApiResponse<Guid>> SaveExamAsync([FromBody] SaveSchoolExamInput input) => SuccessAsync(service.SaveExamAsync(input));

    [HttpPost("exams/score")]
    public Task<ApiResponse<object?>> SaveExamScoreAsync([FromBody] SaveSchoolExamScoreInput input) => SuccessAsync(service.SaveExamScoreAsync(input));

    [HttpGet("grades/scheme")]
    public Task<ApiResponse<SchoolGradeSchemeDto>> GetGradeSchemeAsync([FromQuery] Guid teachingClassId) =>
        SuccessAsync(service.GetGradeSchemeAsync(teachingClassId));

    [HttpGet("grades/{gradeId:guid}/changes")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolGradeChangeLogDto>>> GetGradeChangesAsync(
        Guid gradeId, [FromQuery] Hui.Core.Paging.PageRequest input) => SuccessAsync(service.GetGradeChangesAsync(gradeId, input));


    [HttpPost("grades/scheme")]
    public Task<ApiResponse<object?>> SaveGradeSchemeAsync([FromBody] SaveSchoolGradeSchemeInput input) => SuccessAsync(service.SaveGradeSchemeAsync(input));

    [HttpGet("grades")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolCourseGradeDto>>> GetGradesAsync([FromQuery] SchoolCourseGradeQuery input) => SuccessAsync(service.GetGradesAsync(input));

    [HttpPost("grades/save")]
    public Task<ApiResponse<object?>> SaveGradeAsync([FromBody] SaveSchoolCourseGradeInput input) => SuccessAsync(service.SaveGradeAsync(input));

    [HttpPost("grades/{teachingClassId:guid}/submit")]
    public Task<ApiResponse<object?>> SubmitGradesAsync(Guid teachingClassId) => SuccessAsync(service.SubmitGradesAsync(teachingClassId));

    [HttpPost("grades/{teachingClassId:guid}/publish")]
    public Task<ApiResponse<object?>> PublishGradesAsync(Guid teachingClassId) => SuccessAsync(service.PublishGradesAsync(teachingClassId));

    [HttpPost("grades/correct")]
    public Task<ApiResponse<object?>> CorrectGradeAsync([FromBody] CorrectSchoolCourseGradeInput input) => SuccessAsync(service.CorrectGradeAsync(input));
}
