using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpSalesAdminController(ErpSalesAdminService service) : BaseApiController
{
    [HttpPost("sales-orders/save")]
    public Task<ApiResponse<Guid>> CreateSalesOrderAsync(CreateErpSalesOrderInput input)
        => SuccessAsync(service.CreateSalesOrderAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("deliveries/save")]
    public Task<ApiResponse<Guid>> CreateDeliveryAsync(CreateErpDeliveryInput input)
        => SuccessAsync(service.CreateDeliveryAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("deliveries/{id:guid}/post")]
    public Task<ApiResponse<object?>> PostDeliveryAsync(Guid id)
        => SuccessAsync(service.PostDeliveryAsync(GetOrgId(), GetUserId(), id).ContinueWith(_ => (object?)null));

    private Guid GetOrgId() => ParseClaim("OrgId");

    private Guid GetUserId() => ParseClaim("Uid");

    private Guid ParseClaim(string type)
        => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
            ? id
            : throw new UnauthorizedAccessException();
}
