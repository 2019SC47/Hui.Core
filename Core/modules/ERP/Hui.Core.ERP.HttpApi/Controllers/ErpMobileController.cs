using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/erp/mobile")]
public sealed class ErpMobileController(ErpMobileService service) : BaseApiController
{
    [HttpGet("warehouses")]
    public Task<ApiResponse<List<ErpMobileWarehouseDto>>> GetWarehousesAsync() =>
        SuccessAsync(service.GetWarehousesAsync(GetOrgId(), GetUserId()));

    [HttpGet("inventory")]
    public Task<ApiResponse<PageResult<ErpMobileInventoryDto>>> GetInventoryAsync([FromQuery] ErpMobileInventoryQuery input) =>
        SuccessAsync(service.GetInventoryAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("materials/by-code")]
    public async Task<ActionResult<ApiResponse<ErpMobileMaterialDto>>> GetMaterialByCodeAsync([FromQuery] string code) =>
        SuccessOrNotFound(await service.GetMaterialByCodeAsync(GetOrgId(), GetUserId(), code));

    [HttpGet("goods-receipts")]
    public Task<ApiResponse<PageResult<ErpMobileGoodsReceiptDto>>> GetGoodsReceiptsAsync([FromQuery] ErpMobileGoodsReceiptQuery input) =>
        SuccessAsync(service.GetGoodsReceiptsAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("goods-receipts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpMobileGoodsReceiptDto>>> GetGoodsReceiptAsync(Guid id) =>
        SuccessOrNotFound(await service.GetGoodsReceiptAsync(GetOrgId(), GetUserId(), id));

    private Guid GetOrgId()
    {
        var value = User.FindFirst("OrgId")?.Value;
        return Guid.TryParse(value, out var orgId) ? orgId : throw new UnauthorizedAccessException();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
