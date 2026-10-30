using Hui.Core.Paging;

namespace Hui.Core.Drawing.Admin;

public interface IDrawingAdminService
{
    Task<PageResult<DrawingSheetDto>> GetListAsync(Guid orgId, DrawingQuery input);
    Task<DrawingSheetDetailDto?> GetAsync(Guid orgId, Guid id);
    Task<DrawingCommandResult> SaveAsync(Guid orgId, Guid actorUserId, SaveDrawingInput input);
    Task<DrawingCommandResult> ReviseAsync(Guid orgId, Guid actorUserId, Guid id, ReviseDrawingInput input);
}
