using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp/stock-transfers")]
public class ErpStockTransferAdminController(ErpStockTransferAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<ErpStockTransferDto>>> GetListAsync([FromQuery] ErpStockTransferQuery input)
        => SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpStockTransferDto>>> GetAsync(Guid id)
        => SuccessOrNotFound(await service.GetAsync(GetOrgId(), id));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> CreateAsync(CreateErpStockTransferInput input)
        => SuccessAsync(service.CreateAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id, CancelErpStockTransferInput input)
        => SuccessAsync(service.CancelAsync(GetOrgId(), id, input));

    [HttpPost("{id:guid}/post")]
    public Task<ApiResponse<object?>> PostAsync(Guid id, PostErpStockTransferInput input)
        => SuccessAsync(service.PostAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => ParseClaim("Uid");
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
