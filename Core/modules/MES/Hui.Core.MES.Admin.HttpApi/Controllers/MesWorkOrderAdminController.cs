using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.MES.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/mes/work-orders")]
public class MesWorkOrderAdminController(IMesWorkOrderAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<MesWorkOrderDto>>> GetListAsync([FromQuery] MesWorkOrderQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<MesWorkOrderDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetOrgId(), id));

    [HttpPost("save")]
    public Task<ApiResponse<MesWorkOrderResult>> SaveAsync(SaveMesWorkOrderInput input) =>
        SuccessAsync(service.SaveAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
