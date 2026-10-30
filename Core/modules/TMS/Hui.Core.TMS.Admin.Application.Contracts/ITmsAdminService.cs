using Hui.Core.Paging;

namespace Hui.Core.TMS.Admin;

public interface ITmsAdminService
{
    Task<PageResult<TmsConsignmentDto>> GetListAsync(Guid orgId, TmsConsignmentQuery input);
    Task<TmsConsignmentDetailDto?> GetAsync(Guid orgId, Guid id);
    Task<TmsConsignmentResult> SaveAsync(Guid orgId, Guid actorUserId, SaveTmsConsignmentInput input);
    Task<TmsTrackResult> AppendTrackAsync(Guid orgId, Guid actorUserId, Guid id, AppendTmsTrackInput input);
    Task<TmsConsignmentResult> SavePodsAsync(Guid orgId, Guid actorUserId, Guid id, SaveTmsPodsInput input);
}
