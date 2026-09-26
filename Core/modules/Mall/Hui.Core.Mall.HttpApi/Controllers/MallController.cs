using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Mall.Controllers;

[ApiController]
[Route("api/v1/mall")]
public class MallController(MallService service) : AbpControllerBase
{
    [HttpGet("categories")]
    public Task<List<MallCategoryDto>> GetCategoriesAsync() => service.GetCategoriesAsync();

    [HttpGet("ips")]
    public Task<List<MallIpDto>> GetIpsAsync() => service.GetIpsAsync();

    [HttpGet("products")]
    public Task<PageResult<MallProductDto>> GetProductsAsync([FromQuery] MallProductQuery input) => service.GetProductsAsync(input, TryGetUserId());

    [HttpGet("products/{id:guid}")]
    public async Task<ActionResult<MallProductDetailDto>> GetProductAsync(Guid id)
    {
        var item = await service.GetProductAsync(id, TryGetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [Authorize]
    [HttpGet("cart")]
    public Task<List<MallCartDto>> GetCartAsync() => service.GetCartAsync(GetUserId());

    [Authorize]
    [HttpPost("cart")]
    public async Task<IActionResult> SaveCartAsync(SaveMallCartInput input)
    {
        await service.SaveCartAsync(input, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpDelete("cart/{skuId:guid}")]
    public async Task<IActionResult> RemoveCartAsync(Guid skuId)
    {
        await service.RemoveCartAsync(skuId, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("products/{id:guid}/favorite")]
    public Task<ToggleMallFavoriteDto> ToggleFavoriteAsync(Guid id) => service.ToggleFavoriteAsync(id, GetUserId());

    [Authorize]
    [HttpGet("favorites")]
    public Task<PageResult<MallProductDto>> GetFavoritesAsync([FromQuery] PageRequest input) => service.GetFavoritesAsync(input, GetUserId());

    [Authorize]
    [HttpGet("addresses")]
    public Task<List<MallAddressDto>> GetAddressesAsync() => service.GetAddressesAsync(GetUserId());

    [Authorize]
    [HttpPost("addresses/save")]
    public Task<Guid> SaveAddressAsync(SaveMallAddressInput input) => service.SaveAddressAsync(input, GetUserId());

    [Authorize]
    [HttpDelete("addresses/{id:guid}")]
    public async Task<IActionResult> DeleteAddressAsync(Guid id)
    {
        await service.DeleteAddressAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("orders")]
    public Task<Guid> CreateOrderAsync(CreateMallOrderInput input) => service.CreateOrderAsync(input, GetUserId());

    [Authorize]
    [HttpGet("orders")]
    public Task<PageResult<MallOrderDto>> GetOrdersAsync([FromQuery] MallOrderQuery input) => service.GetOrdersAsync(input, GetUserId());

    [Authorize]
    [HttpGet("orders/{id:guid}")]
    public async Task<ActionResult<MallOrderDetailDto>> GetOrderAsync(Guid id)
    {
        var item = await service.GetOrderAsync(id, GetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [Authorize]
    [HttpPost("orders/{id:guid}/cancel")]
    public async Task<IActionResult> CancelOrderAsync(Guid id)
    {
        await service.CancelOrderAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("orders/{id:guid}/complete")]
    public async Task<IActionResult> CompleteOrderAsync(Guid id)
    {
        await service.CompleteOrderAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("orders/{id:guid}/pay-balance")]
    public async Task<IActionResult> PayWithBalanceAsync(Guid id)
    {
        await service.PayWithBalanceAsync(id, GetUserId());
        return NoContent();
    }

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}

