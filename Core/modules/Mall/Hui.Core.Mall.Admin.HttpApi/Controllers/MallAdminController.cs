using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.Mall;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Mall.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/mall")]
public class MallAdminController(MallAdminService service) : BaseApiController
{
    [HttpGet("categories")]
    public Task<ApiResponse<List<MallCategoryDto>>> GetCategoriesAsync() => SuccessAsync(service.GetCategoriesAsync());

    [HttpPost("categories/save")]
    public Task<ApiResponse<Guid>> SaveCategoryAsync(SaveMallCategoryInput input) => SuccessAsync(service.SaveCategoryAsync(input));

    [HttpDelete("categories/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCategoryAsync(Guid id) => SuccessAsync(service.DeleteCategoryAsync(id));

    [HttpGet("ips")]
    public Task<ApiResponse<List<MallIpDto>>> GetIpsAsync() => SuccessAsync(service.GetIpsAsync());

    [HttpPost("ips/save")]
    public Task<ApiResponse<Guid>> SaveIpAsync(SaveMallIpInput input) => SuccessAsync(service.SaveIpAsync(input));

    [HttpDelete("ips/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteIpAsync(Guid id) => SuccessAsync(service.DeleteIpAsync(id));

    [HttpGet("countries")]
    public Task<ApiResponse<List<MallCountryDto>>> GetCountriesAsync() => SuccessAsync(service.GetCountriesAsync());

    [HttpPost("countries/save")]
    public Task<ApiResponse<Guid>> SaveCountryAsync(SaveMallCountryInput input) => SuccessAsync(service.SaveCountryAsync(input));

    [HttpDelete("countries/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCountryAsync(Guid id) => SuccessAsync(service.DeleteCountryAsync(id));

    [HttpGet("regions")]
    public Task<ApiResponse<List<MallRegionDto>>> GetRegionsAsync([FromQuery] Guid? countryId) => SuccessAsync(service.GetRegionsAsync(countryId));

    [HttpPost("regions/save")]
    public Task<ApiResponse<Guid>> SaveRegionAsync(SaveMallRegionInput input) => SuccessAsync(service.SaveRegionAsync(input));

    [HttpPost("regions/import")]
    public Task<ApiResponse<ImportMallRegionsResult>> ImportRegionsAsync(ImportMallRegionsInput input) =>
        SuccessAsync(service.ImportRegionsAsync(input));

    [HttpDelete("regions/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteRegionAsync(Guid id) => SuccessAsync(service.DeleteRegionAsync(id));

    [HttpGet("delivery-companies")]
    public Task<ApiResponse<List<MallDeliveryCompanyDto>>> GetDeliveryCompaniesAsync() => SuccessAsync(service.GetDeliveryCompaniesAsync());

    [HttpPost("delivery-companies/save")]
    public Task<ApiResponse<Guid>> SaveDeliveryCompanyAsync(SaveMallDeliveryCompanyInput input) => SuccessAsync(service.SaveDeliveryCompanyAsync(input));

    [HttpDelete("delivery-companies/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteDeliveryCompanyAsync(Guid id) => SuccessAsync(service.DeleteDeliveryCompanyAsync(id));

    [HttpGet("products")]
    public Task<ApiResponse<PageResult<MallProductDto>>> GetProductsAsync([FromQuery] MallProductAdminQuery input) => SuccessAsync(service.GetProductsAsync(input));

    [HttpGet("products/{id:guid}")]
    public async Task<ActionResult<ApiResponse<MallProductDetailDto>>> GetProductAsync(Guid id)
    {
        var item = await service.GetProductAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPost("products/save")]
    public Task<ApiResponse<Guid>> SaveProductAsync(SaveMallProductInput input) => SuccessAsync(service.SaveProductAsync(input));

    [HttpDelete("products/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteProductAsync(Guid id) => SuccessAsync(service.DeleteProductAsync(id));

    [HttpPost("skus/save")]
    public Task<ApiResponse<Guid>> SaveSkuAsync(SaveMallSkuInput input) => SuccessAsync(service.SaveSkuAsync(input));

    [HttpDelete("skus/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteSkuAsync(Guid id) => SuccessAsync(service.DeleteSkuAsync(id));

    [HttpGet("orders")]
    public Task<ApiResponse<PageResult<MallOrderDto>>> GetOrdersAsync([FromQuery] MallOrderAdminQuery input) => SuccessAsync(service.GetOrdersAsync(input));

    [HttpGet("orders/{id:guid}")]
    public async Task<ActionResult<ApiResponse<MallOrderDetailDto>>> GetOrderAsync(Guid id)
    {
        var item = await service.GetOrderAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPost("orders/{id:guid}/payments/confirm")]
    public Task<ApiResponse<object?>> ConfirmPaymentAsync(Guid id, ConfirmMallPaymentInput input) => SuccessAsync(service.ConfirmPaymentAsync(id, input));

    [HttpPost("orders/{id:guid}/ship")]
    public Task<ApiResponse<object?>> ShipOrderAsync(Guid id, ShipMallOrderInput input) => SuccessAsync(service.ShipOrderAsync(id, input));

    [HttpGet("after-sales")]
    public Task<ApiResponse<PageResult<MallAfterSaleDto>>> GetAfterSalesAsync([FromQuery] MallAfterSaleAdminQuery input) =>
        SuccessAsync(service.GetAfterSalesAsync(input));

    [HttpGet("after-sales/{id:guid}")]
    public async Task<ActionResult<ApiResponse<MallAfterSaleDetailDto>>> GetAfterSaleAsync(Guid id)
    {
        var item = await service.GetAfterSaleAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPost("after-sales/{id:guid}/approve")]
    public Task<ApiResponse<object?>> ApproveAfterSaleAsync(Guid id, HandleMallAfterSaleInput input) => SuccessAsync(service.ApproveAfterSaleAsync(id, input));

    [HttpPost("after-sales/{id:guid}/reject")]
    public Task<ApiResponse<object?>> RejectAfterSaleAsync(Guid id, HandleMallAfterSaleInput input) => SuccessAsync(service.RejectAfterSaleAsync(id, input));

    [HttpPost("after-sales/{id:guid}/refund")]
    public Task<ApiResponse<object?>> RefundAfterSaleAsync(Guid id) => SuccessAsync(service.RefundAfterSaleAsync(id));
}

