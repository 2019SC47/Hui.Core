using Hui.Core.Paging;
using Hui.Core.Mall;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Mall.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/mall")]
public class MallAdminController(MallAdminService service) : AbpControllerBase
{
    [HttpGet("categories")]
    public Task<List<MallCategoryDto>> GetCategoriesAsync() => service.GetCategoriesAsync();

    [HttpPost("categories/save")]
    public Task<Guid> SaveCategoryAsync(SaveMallCategoryInput input) => service.SaveCategoryAsync(input);

    [HttpDelete("categories/{id:guid}")]
    public async Task<IActionResult> DeleteCategoryAsync(Guid id)
    {
        await service.DeleteCategoryAsync(id);
        return NoContent();
    }

    [HttpGet("ips")]
    public Task<List<MallIpDto>> GetIpsAsync() => service.GetIpsAsync();

    [HttpPost("ips/save")]
    public Task<Guid> SaveIpAsync(SaveMallIpInput input) => service.SaveIpAsync(input);

    [HttpDelete("ips/{id:guid}")]
    public async Task<IActionResult> DeleteIpAsync(Guid id)
    {
        await service.DeleteIpAsync(id);
        return NoContent();
    }

    [HttpGet("countries")]
    public Task<List<MallCountryDto>> GetCountriesAsync() => service.GetCountriesAsync();

    [HttpPost("countries/save")]
    public Task<Guid> SaveCountryAsync(SaveMallCountryInput input) => service.SaveCountryAsync(input);

    [HttpDelete("countries/{id:guid}")]
    public async Task<IActionResult> DeleteCountryAsync(Guid id)
    {
        await service.DeleteCountryAsync(id);
        return NoContent();
    }

    [HttpGet("regions")]
    public Task<List<MallRegionDto>> GetRegionsAsync([FromQuery] Guid? countryId) => service.GetRegionsAsync(countryId);

    [HttpPost("regions/save")]
    public Task<Guid> SaveRegionAsync(SaveMallRegionInput input) => service.SaveRegionAsync(input);

    [HttpDelete("regions/{id:guid}")]
    public async Task<IActionResult> DeleteRegionAsync(Guid id)
    {
        await service.DeleteRegionAsync(id);
        return NoContent();
    }

    [HttpGet("delivery-companies")]
    public Task<List<MallDeliveryCompanyDto>> GetDeliveryCompaniesAsync() => service.GetDeliveryCompaniesAsync();

    [HttpPost("delivery-companies/save")]
    public Task<Guid> SaveDeliveryCompanyAsync(SaveMallDeliveryCompanyInput input) => service.SaveDeliveryCompanyAsync(input);

    [HttpDelete("delivery-companies/{id:guid}")]
    public async Task<IActionResult> DeleteDeliveryCompanyAsync(Guid id)
    {
        await service.DeleteDeliveryCompanyAsync(id);
        return NoContent();
    }

    [HttpGet("products")]
    public Task<PageResult<MallProductDto>> GetProductsAsync([FromQuery] MallProductAdminQuery input) => service.GetProductsAsync(input);

    [HttpGet("products/{id:guid}")]
    public async Task<ActionResult<MallProductDetailDto>> GetProductAsync(Guid id)
    {
        var item = await service.GetProductAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("products/save")]
    public Task<Guid> SaveProductAsync(SaveMallProductInput input) => service.SaveProductAsync(input);

    [HttpDelete("products/{id:guid}")]
    public async Task<IActionResult> DeleteProductAsync(Guid id)
    {
        await service.DeleteProductAsync(id);
        return NoContent();
    }

    [HttpPost("skus/save")]
    public Task<Guid> SaveSkuAsync(SaveMallSkuInput input) => service.SaveSkuAsync(input);

    [HttpDelete("skus/{id:guid}")]
    public async Task<IActionResult> DeleteSkuAsync(Guid id)
    {
        await service.DeleteSkuAsync(id);
        return NoContent();
    }

    [HttpGet("orders")]
    public Task<PageResult<MallOrderDto>> GetOrdersAsync([FromQuery] MallOrderAdminQuery input) => service.GetOrdersAsync(input);

    [HttpGet("orders/{id:guid}")]
    public async Task<ActionResult<MallOrderDetailDto>> GetOrderAsync(Guid id)
    {
        var item = await service.GetOrderAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("orders/{id:guid}/payments/confirm")]
    public async Task<IActionResult> ConfirmPaymentAsync(Guid id, ConfirmMallPaymentInput input)
    {
        await service.ConfirmPaymentAsync(id, input);
        return NoContent();
    }

    [HttpPost("orders/{id:guid}/ship")]
    public async Task<IActionResult> ShipOrderAsync(Guid id, ShipMallOrderInput input)
    {
        await service.ShipOrderAsync(id, input);
        return NoContent();
    }

    [HttpGet("after-sales")]
    public Task<PageResult<MallAfterSaleDto>> GetAfterSalesAsync([FromQuery] MallAfterSaleAdminQuery input) =>
        service.GetAfterSalesAsync(input);

    [HttpGet("after-sales/{id:guid}")]
    public async Task<ActionResult<MallAfterSaleDetailDto>> GetAfterSaleAsync(Guid id)
    {
        var item = await service.GetAfterSaleAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("after-sales/{id:guid}/approve")]
    public async Task<IActionResult> ApproveAfterSaleAsync(Guid id, HandleMallAfterSaleInput input)
    {
        await service.ApproveAfterSaleAsync(id, input);
        return NoContent();
    }

    [HttpPost("after-sales/{id:guid}/reject")]
    public async Task<IActionResult> RejectAfterSaleAsync(Guid id, HandleMallAfterSaleInput input)
    {
        await service.RejectAfterSaleAsync(id, input);
        return NoContent();
    }

    [HttpPost("after-sales/{id:guid}/refund")]
    public async Task<IActionResult> RefundAfterSaleAsync(Guid id)
    {
        await service.RefundAfterSaleAsync(id);
        return NoContent();
    }
}

