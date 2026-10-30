using Hui.Core.Paging;

namespace Hui.Core.MES.Admin;

public interface IMesWorkOrderAdminService
{
    Task<PageResult<MesWorkOrderDto>> GetListAsync(Guid orgId, MesWorkOrderQuery input);
    Task<MesWorkOrderDto?> GetAsync(Guid orgId, Guid id);
    Task<MesWorkOrderResult> SaveAsync(Guid orgId, Guid actorUserId, SaveMesWorkOrderInput input);
}
