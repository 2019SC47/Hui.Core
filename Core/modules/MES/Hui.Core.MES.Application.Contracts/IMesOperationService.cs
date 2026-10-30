using Hui.Core.Paging;

namespace Hui.Core.MES;

public interface IMesOperationService
{
    Task<PageResult<MesOperationTaskDto>> GetMyTasksAsync(Guid orgId, Guid actorUserId, MesOperationQuery input);
    Task<MesOperationTaskDto?> GetMyTaskAsync(Guid orgId, Guid actorUserId, Guid id);
    Task<MesReportResult> SaveReportAsync(Guid orgId, Guid actorUserId, Guid id, SaveMesReportInput input);
}
