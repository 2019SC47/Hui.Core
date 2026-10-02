using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpSalesAdminController(ErpSalesAdminService service) : BaseApiController
{
    [HttpGet("sales-orders")]
    public Task<ApiResponse<PageResult<ErpSalesOrderDto>>> GetSalesOrdersAsync([FromQuery] ErpSalesQuery input)
        => SuccessAsync(service.GetSalesOrdersAsync(GetOrgId(), input));

    [HttpGet("sales-orders/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpSalesOrderDto>>> GetSalesOrderAsync(Guid id)
        => SuccessOrNotFound(await service.GetSalesOrderAsync(GetOrgId(), id));

    [HttpPost("sales-orders/save")]
    public Task<ApiResponse<Guid>> CreateSalesOrderAsync(CreateErpSalesOrderInput input)
        => SuccessAsync(service.CreateSalesOrderAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("deliveries")]
    public Task<ApiResponse<PageResult<ErpDeliveryDto>>> GetDeliveriesAsync([FromQuery] ErpSalesQuery input)
        => SuccessAsync(service.GetDeliveriesAsync(GetOrgId(), input));

    [HttpGet("deliveries/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpDeliveryDto>>> GetDeliveryAsync(Guid id)
        => SuccessOrNotFound(await service.GetDeliveryAsync(GetOrgId(), id));

    [HttpPost("deliveries/save")]
    public Task<ApiResponse<Guid>> CreateDeliveryAsync(CreateErpDeliveryInput input)
        => SuccessAsync(service.CreateDeliveryAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("deliveries/{id:guid}/post")]
    public Task<ApiResponse<object?>> PostDeliveryAsync(Guid id, PostErpDeliveryInput input)
        => SuccessAsync(service.PostDeliveryAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");

    private Guid GetUserId() => ParseClaim("Uid");

    private Guid ParseClaim(string type)
        => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
            ? id
            : throw new UnauthorizedAccessException();
}
