using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class MallApiClient(HttpClient http)
{
    public async Task<List<MallCategoryDto>> GetCategoriesAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/mall/categories", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<MallCategoryDto>>(response, cancellationToken);
    }

    public async Task<PagedResult<MallProductDto>> GetProductsAsync(Guid? categoryId, string? keyword, bool? recommend, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/mall/products?pageIndex={pageIndex}&pageSize={pageSize}";
        if (categoryId.HasValue) url += $"&categoryId={categoryId.Value}";
        if (!string.IsNullOrWhiteSpace(keyword)) url += $"&keyword={Uri.EscapeDataString(keyword.Trim())}";
        if (recommend.HasValue) url += $"&recommend={recommend.Value.ToString().ToLowerInvariant()}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<MallProductDto>>(response, cancellationToken);
    }

    public async Task<MallProductDetailDto> GetProductAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/mall/products/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<MallProductDetailDto>(response, cancellationToken);
    }

    public async Task<List<MallCartDto>> GetCartAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/mall/cart", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<MallCartDto>>(response, cancellationToken);
    }

    /// <summary>同 Sku 以本次提交数量覆盖</summary>
    public async Task SaveCartAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/mall/cart", new { skuId, quantity }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task RemoveCartAsync(Guid skuId, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/mall/cart/{skuId}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<ToggleMallFavoriteDto> ToggleFavoriteAsync(Guid productId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/mall/products/{productId}/favorite", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleMallFavoriteDto>(response, cancellationToken);
    }

    public async Task<List<MallAddressDto>> GetAddressesAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/mall/addresses", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<MallAddressDto>>(response, cancellationToken);
    }

    public async Task<Guid> SaveAddressAsync(SaveMallAddressInput input, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/mall/addresses/save", input, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task DeleteAddressAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/mall/addresses/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<List<MallCountryDto>> GetCountriesAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/mall/countries", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<MallCountryDto>>(response, cancellationToken);
    }

    /// <summary>parentId 为空时按国家取顶级（省/州），否则按父级取子级（市/区县）</summary>
    public async Task<List<MallRegionDto>> GetRegionsAsync(Guid? countryId, Guid? parentId, CancellationToken cancellationToken = default)
    {
        var url = "api/v1/mall/regions?";
        if (countryId.HasValue) url += $"countryId={countryId.Value}&";
        if (parentId.HasValue) url += $"parentId={parentId.Value}&";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<MallRegionDto>>(response, cancellationToken);
    }

    public async Task<MallOrderPreviewDto> PreviewOrderAsync(IReadOnlyCollection<CreateMallOrderItemInput> items, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/mall/orders/preview", new { items }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<MallOrderPreviewDto>(response, cancellationToken);
    }

    public async Task<Guid> CreateOrderAsync(Guid addressId, string? remark, IReadOnlyCollection<CreateMallOrderItemInput> items, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/mall/orders", new { addressId, remark, items }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task<PagedResult<MallOrderDto>> GetOrdersAsync(short? status, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/mall/orders?pageIndex={pageIndex}&pageSize={pageSize}";
        if (status.HasValue) url += $"&status={status.Value}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<MallOrderDto>>(response, cancellationToken);
    }

    public async Task<MallOrderDetailDto> GetOrderAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/mall/orders/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<MallOrderDetailDto>(response, cancellationToken);
    }

    public async Task CancelOrderAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/mall/orders/{id}/cancel", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task CompleteOrderAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/mall/orders/{id}/complete", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task PaySimulatedAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/mall/orders/{id}/pay-simulated", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task PayWithBalanceAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/mall/orders/{id}/pay-balance", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<PagedResult<MallAfterSaleDto>> GetAfterSalesAsync(short? status, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/mall/after-sales?pageIndex={pageIndex}&pageSize={pageSize}";
        if (status.HasValue) url += $"&status={status.Value}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<MallAfterSaleDto>>(response, cancellationToken);
    }

    public async Task<MallAfterSaleDetailDto> GetAfterSaleAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/mall/after-sales/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<MallAfterSaleDetailDto>(response, cancellationToken);
    }

    public async Task<Guid> CreateAfterSaleAsync(Guid orderId, string reason, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync($"api/v1/mall/orders/{orderId}/after-sales", new { reason }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task CancelAfterSaleAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/mall/after-sales/{id}/cancel", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<PagedResult<MallProductDto>> GetFavoritesAsync(int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/mall/favorites?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<MallProductDto>>(response, cancellationToken);
    }
}
