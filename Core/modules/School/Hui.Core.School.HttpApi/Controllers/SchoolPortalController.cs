using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/school")]
public class SchoolPortalController(SchoolPortalService service) : BaseApiController
{
    [HttpGet("me")]
    public Task<ApiResponse<SchoolMeDto>> GetMeAsync() => SuccessAsync(service.GetMeAsync(GetUserId()));

    [HttpGet("student/dashboard")]
    public Task<ApiResponse<SchoolStudentDashboardDto>> GetStudentDashboardAsync(Guid? schoolId = null) => SuccessAsync(service.GetStudentDashboardAsync(GetUserId(), schoolId));

    [HttpGet("student/schedule")]
    public Task<ApiResponse<List<SchoolPortalScheduleDto>>> GetStudentScheduleAsync([FromQuery] SchoolDateRangeQuery input) => SuccessAsync(service.GetStudentScheduleAsync(GetUserId(), input));

    [HttpGet("student/attendance")]
    public Task<ApiResponse<PageResult<SchoolStudentAttendanceDto>>> GetStudentAttendanceAsync([FromQuery] SchoolStudentAttendanceQuery input) => SuccessAsync(service.GetStudentAttendanceAsync(GetUserId(), input));

    [HttpGet("student/leaves")]
    public Task<ApiResponse<PageResult<SchoolStudentLeaveDto>>> GetStudentLeavesAsync([FromQuery] SchoolStudentLeaveQuery input) => SuccessAsync(service.GetStudentLeavesAsync(GetUserId(), input));

    [HttpPost("student/leaves")]
    public Task<ApiResponse<Guid>> CreateStudentLeaveAsync(SaveStudentLeaveInput input) => SuccessAsync(service.CreateStudentLeaveAsync(GetUserId(), input));

    [HttpPost("student/leaves/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelStudentLeaveAsync(Guid id, Guid? schoolId = null) => SuccessAsync(service.CancelStudentLeaveAsync(GetUserId(), id, schoolId));

    [HttpGet("student/exams")]
    public Task<ApiResponse<PageResult<SchoolStudentExamDto>>> GetStudentExamsAsync([FromQuery] SchoolPortalPageQuery input) => SuccessAsync(service.GetStudentExamsAsync(GetUserId(), input));

    [HttpGet("student/grades")]
    public Task<ApiResponse<PageResult<SchoolStudentGradeDto>>> GetStudentGradesAsync([FromQuery] SchoolPortalPageQuery input) => SuccessAsync(service.GetStudentGradesAsync(GetUserId(), input));

    [HttpGet("student/academic-overview")]
    public Task<ApiResponse<SchoolStudentAcademicOverviewDto>> GetStudentAcademicOverviewAsync(Guid? schoolId = null) => SuccessAsync(service.GetStudentAcademicOverviewAsync(GetUserId(), schoolId));

    [HttpGet("student/grade-summaries")]
    public Task<ApiResponse<List<SchoolStudentTermGradeSummaryDto>>> GetStudentTermGradeSummariesAsync(Guid? schoolId = null) => SuccessAsync(service.GetStudentTermGradeSummariesAsync(GetUserId(), schoolId));

    [HttpGet("student/courses/{teachingClassId:guid}")]
    public Task<ApiResponse<SchoolStudentCourseDetailDto>> GetStudentCourseDetailAsync(Guid teachingClassId, Guid? schoolId = null) =>
        SuccessAsync(service.GetStudentCourseDetailAsync(GetUserId(), teachingClassId, schoolId));

    [HttpGet("student/today")]
    public Task<ApiResponse<SchoolStudentTodayDto>> GetStudentTodayAsync(Guid? schoolId = null) =>
        SuccessAsync(service.GetStudentTodayAsync(GetUserId(), schoolId));

    [HttpGet("student/dormitory")]
    public Task<ApiResponse<SchoolDormitoryInfoDto?>> GetStudentDormitoryAsync(Guid? schoolId = null) => SuccessAsync(service.GetStudentDormitoryAsync(GetUserId(), schoolId));

    [HttpGet("student/dormitory/history")]
    public Task<ApiResponse<List<SchoolDormitoryInfoDto>>> GetStudentDormitoryHistoryAsync(Guid? schoolId = null) => SuccessAsync(service.GetStudentDormitoryHistoryAsync(GetUserId(), schoolId));

    [HttpGet("teacher/dashboard")]
    public Task<ApiResponse<SchoolTeacherDashboardDto>> GetTeacherDashboardAsync(Guid? schoolId = null) => SuccessAsync(service.GetTeacherDashboardAsync(GetUserId(), schoolId));

    [HttpGet("teacher/advisor/dashboard")]
    public Task<ApiResponse<SchoolAdvisorDashboardDto>> GetAdvisorDashboardAsync(Guid? schoolId = null) => SuccessAsync(service.GetAdvisorDashboardAsync(GetUserId(), schoolId));

    [HttpGet("teacher/teaching-classes")]
    public Task<ApiResponse<PageResult<SchoolTeacherTeachingClassDto>>> GetTeacherTeachingClassesAsync([FromQuery] SchoolTeacherTeachingClassQuery input) => SuccessAsync(service.GetTeacherTeachingClassesAsync(GetUserId(), input));

    [HttpGet("teacher/teaching-classes/{id:guid}")]
    public Task<ApiResponse<SchoolTeacherTeachingClassDetailDto>> GetTeacherTeachingClassAsync(Guid id, Guid? schoolId = null) => SuccessAsync(service.GetTeacherTeachingClassAsync(GetUserId(), id, schoolId));

    [HttpGet("teacher/teaching-classes/{id:guid}/students")]
    public Task<ApiResponse<List<SchoolTeacherTeachingClassStudentDto>>> GetTeacherTeachingClassStudentsAsync(Guid id, Guid? schoolId = null) => SuccessAsync(service.GetTeacherTeachingClassStudentsAsync(GetUserId(), id, schoolId));

    [HttpGet("teacher/teaching-classes/{id:guid}/stats")]
    public Task<ApiResponse<SchoolTeacherTeachingClassStatsDto>> GetTeacherTeachingClassStatsAsync(Guid id, Guid? schoolId = null) => SuccessAsync(service.GetTeacherTeachingClassStatsAsync(GetUserId(), id, schoolId));

    [HttpGet("teacher/teaching-classes/{id:guid}/grade-distribution")]
    public Task<ApiResponse<SchoolTeacherGradeDistributionDto>> GetTeacherGradeDistributionAsync(Guid id, Guid? schoolId = null) =>
        SuccessAsync(service.GetTeacherGradeDistributionAsync(GetUserId(), id, schoolId));

    [HttpGet("teacher/teaching-classes/{id:guid}/attendance-trend")]
    public Task<ApiResponse<List<SchoolTeacherAttendanceTrendItemDto>>> GetTeacherAttendanceTrendAsync(Guid id, int take = 20, Guid? schoolId = null) =>
        SuccessAsync(service.GetTeacherAttendanceTrendAsync(GetUserId(), id, take, schoolId));

    [HttpGet("teacher/teaching-classes/{teachingClassId:guid}/students/{studentId:guid}")]
    public Task<ApiResponse<SchoolTeacherStudentDetailDto>> GetTeacherStudentDetailAsync(Guid teachingClassId, Guid studentId, Guid? schoolId = null) =>
        SuccessAsync(service.GetTeacherStudentDetailAsync(GetUserId(), teachingClassId, studentId, schoolId));

    [HttpGet("teacher/schedule")]
    public Task<ApiResponse<List<SchoolPortalScheduleDto>>> GetTeacherScheduleAsync([FromQuery] SchoolDateRangeQuery input) => SuccessAsync(service.GetTeacherScheduleAsync(GetUserId(), input));

    [HttpGet("teacher/today")]
    public Task<ApiResponse<SchoolTeacherTodayDto>> GetTeacherTodayAsync(Guid? schoolId = null) =>
        SuccessAsync(service.GetTeacherTodayAsync(GetUserId(), schoolId));

    [HttpGet("teacher/sessions/{sessionId:guid}/attendance")]
    public Task<ApiResponse<List<SchoolSessionStudentAttendanceDto>>> GetTeacherSessionAttendanceAsync(Guid sessionId, Guid? schoolId = null) => SuccessAsync(service.GetTeacherSessionAttendanceAsync(GetUserId(), sessionId, schoolId));

    [HttpPost("teacher/attendance")]
    public Task<ApiResponse<object?>> SaveTeacherAttendanceAsync(SaveTeacherAttendanceBatchInput input) => SuccessAsync(service.SaveTeacherAttendanceAsync(GetUserId(), input));

    [HttpGet("teacher/leaves")]
    public Task<ApiResponse<PageResult<SchoolTeacherLeaveDto>>> GetTeacherLeavesAsync([FromQuery] SchoolTeacherLeaveQuery input) => SuccessAsync(service.GetTeacherLeavesAsync(GetUserId(), input));

    [HttpPost("teacher/leaves/{id:guid}/review")]
    public Task<ApiResponse<object?>> ReviewTeacherLeaveAsync(Guid id, ReviewTeacherLeaveInput input) => SuccessAsync(service.ReviewTeacherLeaveAsync(GetUserId(), id, input));

    [HttpGet("teacher/exams")]
    public Task<ApiResponse<PageResult<SchoolTeacherExamDto>>> GetTeacherExamsAsync([FromQuery] SchoolPortalPageQuery input) => SuccessAsync(service.GetTeacherExamsAsync(GetUserId(), input));

    [HttpGet("teacher/exams/{examId:guid}/scores")]
    public Task<ApiResponse<List<SchoolTeacherExamScoreDto>>> GetTeacherExamScoresAsync(Guid examId, Guid? schoolId = null) => SuccessAsync(service.GetTeacherExamScoresAsync(GetUserId(), examId, schoolId));

    [HttpPost("teacher/exam-scores")]
    public Task<ApiResponse<object?>> SaveTeacherExamScoresAsync(SaveTeacherExamScoresInput input) => SuccessAsync(service.SaveTeacherExamScoresAsync(GetUserId(), input));

    [HttpGet("teacher/grades")]
    public Task<ApiResponse<PageResult<SchoolTeacherCourseGradeDto>>> GetTeacherCourseGradesAsync([FromQuery] SchoolTeacherGradeQuery input) => SuccessAsync(service.GetTeacherCourseGradesAsync(GetUserId(), input));

    [HttpPost("teacher/grades/save")]
    public Task<ApiResponse<object?>> SaveTeacherCourseGradeAsync(SaveTeacherCourseGradeInput input) => SuccessAsync(service.SaveTeacherCourseGradeAsync(GetUserId(), input));

    [HttpPost("teacher/grades/submit")]
    public Task<ApiResponse<object?>> SubmitTeacherCourseGradesAsync(SubmitTeacherGradesInput input) => SuccessAsync(service.SubmitTeacherCourseGradesAsync(GetUserId(), input));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

