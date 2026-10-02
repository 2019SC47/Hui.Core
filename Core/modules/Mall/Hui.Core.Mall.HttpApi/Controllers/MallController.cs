using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Mall.Controllers;

[ApiController]
[Route("api/v1/mall")]
public class MallController(MallService service) : BaseApiController
{
    [HttpGet("categories")]
    public Task<ApiResponse<List<MallCategoryDto>>> GetCategoriesAsync() => SuccessAsync(service.GetCategoriesAsync());

    [HttpGet("ips")]
    public Task<ApiResponse<List<MallIpDto>>> GetIpsAsync() => SuccessAsync(service.GetIpsAsync());

    [HttpGet("countries")]
    public Task<ApiResponse<List<MallCountryDto>>> GetCountriesAsync() => SuccessAsync(service.GetCountriesAsync());

    [HttpGet("regions")]
    public Task<ApiResponse<List<MallRegionDto>>> GetRegionsAsync([FromQuery] Guid? countryId, [FromQuery] Guid? parentId) =>
        SuccessAsync(service.GetRegionsAsync(countryId, parentId));

    [HttpGet("delivery-companies")]
    public Task<ApiResponse<List<MallDeliveryCompanyDto>>> GetDeliveryCompaniesAsync() => SuccessAsync(service.GetDeliveryCompaniesAsync());

    [HttpGet("products")]
    public Task<ApiResponse<PageResult<MallProductDto>>> GetProductsAsync([FromQuery] MallProductQuery input) => SuccessAsync(service.GetProductsAsync(input, TryGetUserId()));

    [HttpGet("products/{id:guid}")]
    public async Task<ActionResult<ApiResponse<MallProductDetailDto>>> GetProductAsync(Guid id)
    {
        var item = await service.GetProductAsync(id, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpGet("cart")]
    public Task<ApiResponse<List<MallCartDto>>> GetCartAsync() => SuccessAsync(service.GetCartAsync(GetUserId()));

    [Authorize]
    [HttpPost("cart")]
    public Task<ApiResponse<object?>> SaveCartAsync(SaveMallCartInput input) => SuccessAsync(service.SaveCartAsync(input, GetUserId()));

    [Authorize]
    [HttpDelete("cart/{skuId:guid}")]
    public Task<ApiResponse<object?>> RemoveCartAsync(Guid skuId) => SuccessAsync(service.RemoveCartAsync(skuId, GetUserId()));

    [Authorize]
    [HttpPost("products/{id:guid}/favorite")]
    public Task<ApiResponse<ToggleMallFavoriteDto>> ToggleFavoriteAsync(Guid id) => SuccessAsync(service.ToggleFavoriteAsync(id, GetUserId()));

    [Authorize]
    [HttpGet("favorites")]
    public Task<ApiResponse<PageResult<MallProductDto>>> GetFavoritesAsync([FromQuery] PageRequest input) => SuccessAsync(service.GetFavoritesAsync(input, GetUserId()));

    [Authorize]
    [HttpGet("addresses")]
    public Task<ApiResponse<List<MallAddressDto>>> GetAddressesAsync() => SuccessAsync(service.GetAddressesAsync(GetUserId()));

    [Authorize]
    [HttpPost("addresses/save")]
    public Task<ApiResponse<Guid>> SaveAddressAsync(SaveMallAddressInput input) => SuccessAsync(service.SaveAddressAsync(input, GetUserId()));

    [Authorize]
    [HttpDelete("addresses/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAddressAsync(Guid id) => SuccessAsync(service.DeleteAddressAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("orders/preview")]
    public Task<ApiResponse<MallOrderPreviewDto>> PreviewOrderAsync(PreviewMallOrderInput input) =>
        SuccessAsync(service.PreviewOrderAsync(input, GetUserId()));

    [Authorize]
    [HttpPost("orders")]
    public Task<ApiResponse<Guid>> CreateOrderAsync(CreateMallOrderInput input) => SuccessAsync(service.CreateOrderAsync(input, GetUserId()));

    [Authorize]
    [HttpGet("orders")]
    public Task<ApiResponse<PageResult<MallOrderDto>>> GetOrdersAsync([FromQuery] MallOrderQuery input) => SuccessAsync(service.GetOrdersAsync(input, GetUserId()));

    [Authorize]
    [HttpGet("orders/{id:guid}")]
    public async Task<ActionResult<ApiResponse<MallOrderDetailDto>>> GetOrderAsync(Guid id)
    {
        var item = await service.GetOrderAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpPost("orders/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelOrderAsync(Guid id) => SuccessAsync(service.CancelOrderAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("orders/{id:guid}/complete")]
    public Task<ApiResponse<object?>> CompleteOrderAsync(Guid id) => SuccessAsync(service.CompleteOrderAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("orders/{id:guid}/pay-balance")]
    public Task<ApiResponse<object?>> PayWithBalanceAsync(Guid id) => SuccessAsync(service.PayWithBalanceAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("orders/{id:guid}/pay-simulated")]
    public Task<ApiResponse<object?>> PaySimulatedAsync(Guid id) => SuccessAsync(service.PaySimulatedAsync(id, GetUserId()));

    [Authorize]
    [HttpGet("after-sales")]
    public Task<ApiResponse<PageResult<MallAfterSaleDto>>> GetAfterSalesAsync([FromQuery] MallAfterSaleQuery input) =>
        SuccessAsync(service.GetAfterSalesAsync(input, GetUserId()));

    [Authorize]
    [HttpGet("after-sales/{id:guid}")]
    public async Task<ActionResult<ApiResponse<MallAfterSaleDetailDto>>> GetAfterSaleAsync(Guid id)
    {
        var item = await service.GetAfterSaleAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpPost("orders/{id:guid}/after-sales")]
    public Task<ApiResponse<Guid>> CreateAfterSaleAsync(Guid id, CreateMallAfterSaleInput input) =>
        SuccessAsync(service.CreateAfterSaleAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("after-sales/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAfterSaleAsync(Guid id) => SuccessAsync(service.CancelAfterSaleAsync(id, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}

