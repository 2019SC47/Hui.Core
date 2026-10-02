using Hui.Core.HttpApi;
using Hui.Core.System.Dicts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/dicts")]
public class DictController(DictService service) : BaseApiController
{
    [HttpGet("types")]
    public Task<ApiResponse<List<DictTypeDto>>> GetTypesAsync() => SuccessAsync(service.GetTypesAsync());

    [HttpGet("items")]
    public Task<ApiResponse<List<DictItemDto>>> GetItemsAsync(Guid typeId) => SuccessAsync(service.GetItemsAsync(typeId));

    [HttpPost("type/save")]
    public Task<ApiResponse<Guid>> SaveTypeAsync(SaveDictTypeInput input) => SuccessAsync(service.SaveTypeAsync(input));

    [HttpPost("item/save")]
    public Task<ApiResponse<Guid>> SaveItemAsync(SaveDictItemInput input) => SuccessAsync(service.SaveItemAsync(input));

    [HttpDelete("type/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteTypeAsync(Guid id) => SuccessAsync(service.DeleteTypeAsync(id));

    [HttpDelete("item/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteItemAsync(Guid id) => SuccessAsync(service.DeleteItemAsync(id));
}

