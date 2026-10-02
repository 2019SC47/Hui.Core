using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpStockAdminController(ErpStockAdminService service) : BaseApiController
{
    [HttpGet("goods-receipts")]
    public Task<ApiResponse<PageResult<ErpStockDocumentDto>>> GetGoodsReceiptsAsync([FromQuery] ErpStockQuery input) => SuccessAsync(service.GetGoodsReceiptsAsync(GetOrgId(), input));
    [HttpGet("goods-receipts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpStockDocumentDto>>> GetGoodsReceiptAsync(Guid id) => SuccessOrNotFound(await service.GetGoodsReceiptAsync(GetOrgId(), id));
    [HttpPost("goods-receipts/save")]
    public Task<ApiResponse<Guid>> CreateGoodsReceiptAsync(CreateErpGoodsReceiptInput input) => SuccessAsync(service.CreateGoodsReceiptAsync(GetOrgId(), GetUserId(), input));
    [HttpPost("goods-receipts/{id:guid}/confirm")]
    public Task<ApiResponse<object?>> ConfirmGoodsReceiptAsync(Guid id, PostErpStockDocumentInput input) => SuccessAsync(service.ConfirmGoodsReceiptAsync(GetOrgId(), GetUserId(), id, input));
    [HttpGet("stock-receipts")]
    public Task<ApiResponse<PageResult<ErpStockDocumentDto>>> GetStockReceiptsAsync([FromQuery] ErpStockQuery input) => SuccessAsync(service.GetStockReceiptsAsync(GetOrgId(), input));
    [HttpGet("stock-receipts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpStockDocumentDto>>> GetStockReceiptAsync(Guid id) => SuccessOrNotFound(await service.GetStockReceiptAsync(GetOrgId(), id));
    [HttpPost("stock-receipts/save")]
    public Task<ApiResponse<Guid>> CreateStockReceiptAsync(CreateErpStockReceiptInput input) => SuccessAsync(service.CreateStockReceiptAsync(GetOrgId(), GetUserId(), input));
    [HttpPost("stock-receipts/{id:guid}/post")]
    public Task<ApiResponse<object?>> PostStockReceiptAsync(Guid id, PostErpStockDocumentInput input) => SuccessAsync(service.PostStockReceiptAsync(GetOrgId(), GetUserId(), id, input));
    [HttpGet("inventory")]
    public Task<ApiResponse<PageResult<ErpInventoryDto>>> GetInventoryAsync([FromQuery] ErpStockQuery input) => SuccessAsync(service.GetInventoryAsync(GetOrgId(), input));
    [HttpGet("inventory/flows")]
    public Task<ApiResponse<PageResult<ErpInventoryFlowDto>>> GetInventoryFlowsAsync([FromQuery] ErpStockQuery input) => SuccessAsync(service.GetInventoryFlowsAsync(GetOrgId(), input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => ParseClaim("Uid");
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
