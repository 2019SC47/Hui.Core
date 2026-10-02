using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaDashboardService(
    ISqlSugarClient db,
    OaService oaService,
    IWorkflowService workflowService) : ITransientDependency
{
    public async Task<OaDashboardDto> GetAsync(Guid userId)
    {
        var pending = await workflowService.GetPendingAsync(new WorkflowTaskQuery
        {
            PageIndex = 1,
            PageSize = 5
        }, userId);
        var initiated = await workflowService.GetInitiatedAsync(new WorkflowTaskQuery
        {
            PageIndex = 1,
            PageSize = 1
        }, userId);

        var today = DateTime.Today;
        var tomorrow = today.AddDays(1);
        var now = DateTime.Now;
        var meetings = await oaService.GetMeetingsAsync(new OaMeetingQuery
        {
            PageIndex = 1,
            PageSize = 5,
            StartAt = now,
            EndAt = now.AddDays(7),
            Status = OaMeetingStatuses.Scheduled
        }, userId);
        var notices = await oaService.GetNoticesAsync(new OaNoticeQuery
        {
            PageIndex = 1,
            PageSize = 5
        }, userId);

        var schedules = await oaService.GetSchedulesAsync(new OaScheduleQuery
        {
            StartAt = today,
            EndAt = tomorrow
        }, userId);

        var leavePending = await db.Queryable<Entities.OaLeaveRequest>()
            .Where(x => x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Pending)
            .CountAsync();
        var tripPending = await db.Queryable<Entities.OaTripRequest>()
            .Where(x => x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Pending)
            .CountAsync();
        var expensePending = await db.Queryable<Entities.OaExpenseRequest>()
            .Where(x => x.ApplicantUserId == userId && x.Status == OaRequestStatuses.Pending)
            .CountAsync();

        return new OaDashboardDto
        {
            PendingTaskCount = pending.TotalCount,
            InitiatedCount = initiated.TotalCount,
            PendingRequestCount = leavePending + tripPending + expensePending,
            PendingTasks = pending.Items.Select(x => new OaDashboardTaskDto
            {
                Id = x.Id,
                InstanceId = x.InstanceId,
                Title = x.Title,
                Category = x.Category,
                Priority = x.Priority,
                CurrentStep = x.CurrentStep,
                CreatedAt = x.CreatedAt
            }).ToList(),
            TodaySchedules = schedules.Take(5).ToList(),
            UpcomingMeetings = meetings.Items.ToList(),
            LatestNotices = notices.Items.ToList()
        };
    }
}
