using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.School.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/school")]
public class SchoolPortalController(SchoolPortalService service) : AbpControllerBase
{
    [HttpGet("me")]
    public Task<SchoolMeDto> GetMeAsync() => service.GetMeAsync(GetUserId());

    [HttpGet("student/dashboard")]
    public Task<SchoolStudentDashboardDto> GetStudentDashboardAsync(Guid? schoolId = null) => service.GetStudentDashboardAsync(GetUserId(), schoolId);

    [HttpGet("student/schedule")]
    public Task<List<SchoolPortalScheduleDto>> GetStudentScheduleAsync([FromQuery] SchoolDateRangeQuery input) => service.GetStudentScheduleAsync(GetUserId(), input);

    [HttpGet("student/attendance")]
    public Task<PageResult<SchoolStudentAttendanceDto>> GetStudentAttendanceAsync([FromQuery] SchoolStudentAttendanceQuery input) => service.GetStudentAttendanceAsync(GetUserId(), input);

    [HttpGet("student/leaves")]
    public Task<PageResult<SchoolStudentLeaveDto>> GetStudentLeavesAsync([FromQuery] SchoolStudentLeaveQuery input) => service.GetStudentLeavesAsync(GetUserId(), input);

    [HttpPost("student/leaves")]
    public Task<Guid> CreateStudentLeaveAsync(SaveStudentLeaveInput input) => service.CreateStudentLeaveAsync(GetUserId(), input);

    [HttpPost("student/leaves/{id:guid}/cancel")]
    public async Task<IActionResult> CancelStudentLeaveAsync(Guid id, Guid? schoolId = null) { await service.CancelStudentLeaveAsync(GetUserId(), id, schoolId); return NoContent(); }

    [HttpGet("student/exams")]
    public Task<PageResult<SchoolStudentExamDto>> GetStudentExamsAsync([FromQuery] SchoolPortalPageQuery input) => service.GetStudentExamsAsync(GetUserId(), input);

    [HttpGet("student/grades")]
    public Task<PageResult<SchoolStudentGradeDto>> GetStudentGradesAsync([FromQuery] SchoolPortalPageQuery input) => service.GetStudentGradesAsync(GetUserId(), input);

    [HttpGet("student/academic-overview")]
    public Task<SchoolStudentAcademicOverviewDto> GetStudentAcademicOverviewAsync(Guid? schoolId = null) => service.GetStudentAcademicOverviewAsync(GetUserId(), schoolId);

    [HttpGet("student/grade-summaries")]
    public Task<List<SchoolStudentTermGradeSummaryDto>> GetStudentTermGradeSummariesAsync(Guid? schoolId = null) => service.GetStudentTermGradeSummariesAsync(GetUserId(), schoolId);

    [HttpGet("student/courses/{teachingClassId:guid}")]
    public Task<SchoolStudentCourseDetailDto> GetStudentCourseDetailAsync(Guid teachingClassId, Guid? schoolId = null) =>
        service.GetStudentCourseDetailAsync(GetUserId(), teachingClassId, schoolId);

    [HttpGet("student/today")]
    public Task<SchoolStudentTodayDto> GetStudentTodayAsync(Guid? schoolId = null) =>
        service.GetStudentTodayAsync(GetUserId(), schoolId);

    [HttpGet("student/dormitory")]
    public Task<SchoolDormitoryInfoDto?> GetStudentDormitoryAsync(Guid? schoolId = null) => service.GetStudentDormitoryAsync(GetUserId(), schoolId);

    [HttpGet("student/dormitory/history")]
    public Task<List<SchoolDormitoryInfoDto>> GetStudentDormitoryHistoryAsync(Guid? schoolId = null) => service.GetStudentDormitoryHistoryAsync(GetUserId(), schoolId);

    [HttpGet("teacher/dashboard")]
    public Task<SchoolTeacherDashboardDto> GetTeacherDashboardAsync(Guid? schoolId = null) => service.GetTeacherDashboardAsync(GetUserId(), schoolId);

    [HttpGet("teacher/advisor/dashboard")]
    public Task<SchoolAdvisorDashboardDto> GetAdvisorDashboardAsync(Guid? schoolId = null) => service.GetAdvisorDashboardAsync(GetUserId(), schoolId);

    [HttpGet("teacher/teaching-classes")]
    public Task<PageResult<SchoolTeacherTeachingClassDto>> GetTeacherTeachingClassesAsync([FromQuery] SchoolTeacherTeachingClassQuery input) => service.GetTeacherTeachingClassesAsync(GetUserId(), input);

    [HttpGet("teacher/teaching-classes/{id:guid}")]
    public Task<SchoolTeacherTeachingClassDetailDto> GetTeacherTeachingClassAsync(Guid id, Guid? schoolId = null) => service.GetTeacherTeachingClassAsync(GetUserId(), id, schoolId);

    [HttpGet("teacher/teaching-classes/{id:guid}/students")]
    public Task<List<SchoolTeacherTeachingClassStudentDto>> GetTeacherTeachingClassStudentsAsync(Guid id, Guid? schoolId = null) => service.GetTeacherTeachingClassStudentsAsync(GetUserId(), id, schoolId);

    [HttpGet("teacher/teaching-classes/{id:guid}/stats")]
    public Task<SchoolTeacherTeachingClassStatsDto> GetTeacherTeachingClassStatsAsync(Guid id, Guid? schoolId = null) => service.GetTeacherTeachingClassStatsAsync(GetUserId(), id, schoolId);

    [HttpGet("teacher/teaching-classes/{id:guid}/grade-distribution")]
    public Task<SchoolTeacherGradeDistributionDto> GetTeacherGradeDistributionAsync(Guid id, Guid? schoolId = null) =>
        service.GetTeacherGradeDistributionAsync(GetUserId(), id, schoolId);

    [HttpGet("teacher/teaching-classes/{id:guid}/attendance-trend")]
    public Task<List<SchoolTeacherAttendanceTrendItemDto>> GetTeacherAttendanceTrendAsync(Guid id, int take = 20, Guid? schoolId = null) =>
        service.GetTeacherAttendanceTrendAsync(GetUserId(), id, take, schoolId);

    [HttpGet("teacher/teaching-classes/{teachingClassId:guid}/students/{studentId:guid}")]
    public Task<SchoolTeacherStudentDetailDto> GetTeacherStudentDetailAsync(Guid teachingClassId, Guid studentId, Guid? schoolId = null) =>
        service.GetTeacherStudentDetailAsync(GetUserId(), teachingClassId, studentId, schoolId);

    [HttpGet("teacher/schedule")]
    public Task<List<SchoolPortalScheduleDto>> GetTeacherScheduleAsync([FromQuery] SchoolDateRangeQuery input) => service.GetTeacherScheduleAsync(GetUserId(), input);

    [HttpGet("teacher/today")]
    public Task<SchoolTeacherTodayDto> GetTeacherTodayAsync(Guid? schoolId = null) =>
        service.GetTeacherTodayAsync(GetUserId(), schoolId);

    [HttpGet("teacher/sessions/{sessionId:guid}/attendance")]
    public Task<List<SchoolSessionStudentAttendanceDto>> GetTeacherSessionAttendanceAsync(Guid sessionId, Guid? schoolId = null) => service.GetTeacherSessionAttendanceAsync(GetUserId(), sessionId, schoolId);

    [HttpPost("teacher/attendance")]
    public async Task<IActionResult> SaveTeacherAttendanceAsync(SaveTeacherAttendanceBatchInput input) { await service.SaveTeacherAttendanceAsync(GetUserId(), input); return NoContent(); }

    [HttpGet("teacher/leaves")]
    public Task<PageResult<SchoolTeacherLeaveDto>> GetTeacherLeavesAsync([FromQuery] SchoolTeacherLeaveQuery input) => service.GetTeacherLeavesAsync(GetUserId(), input);

    [HttpPost("teacher/leaves/{id:guid}/review")]
    public async Task<IActionResult> ReviewTeacherLeaveAsync(Guid id, ReviewTeacherLeaveInput input) { await service.ReviewTeacherLeaveAsync(GetUserId(), id, input); return NoContent(); }

    [HttpGet("teacher/exams")]
    public Task<PageResult<SchoolTeacherExamDto>> GetTeacherExamsAsync([FromQuery] SchoolPortalPageQuery input) => service.GetTeacherExamsAsync(GetUserId(), input);

    [HttpGet("teacher/exams/{examId:guid}/scores")]
    public Task<List<SchoolTeacherExamScoreDto>> GetTeacherExamScoresAsync(Guid examId, Guid? schoolId = null) => service.GetTeacherExamScoresAsync(GetUserId(), examId, schoolId);

    [HttpPost("teacher/exam-scores")]
    public async Task<IActionResult> SaveTeacherExamScoresAsync(SaveTeacherExamScoresInput input) { await service.SaveTeacherExamScoresAsync(GetUserId(), input); return NoContent(); }

    [HttpGet("teacher/grades")]
    public Task<PageResult<SchoolTeacherCourseGradeDto>> GetTeacherCourseGradesAsync([FromQuery] SchoolTeacherGradeQuery input) => service.GetTeacherCourseGradesAsync(GetUserId(), input);

    [HttpPost("teacher/grades/save")]
    public async Task<IActionResult> SaveTeacherCourseGradeAsync(SaveTeacherCourseGradeInput input) { await service.SaveTeacherCourseGradeAsync(GetUserId(), input); return NoContent(); }

    [HttpPost("teacher/grades/submit")]
    public async Task<IActionResult> SubmitTeacherCourseGradesAsync(SubmitTeacherGradesInput input) { await service.SubmitTeacherCourseGradesAsync(GetUserId(), input); return NoContent(); }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

