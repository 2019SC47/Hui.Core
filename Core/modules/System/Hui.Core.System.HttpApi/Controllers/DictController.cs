using Hui.Core.System.Dicts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/dicts")]
public class DictController(DictService service) : AbpControllerBase
{
    [HttpGet("types")]
    public Task<List<DictTypeDto>> GetTypesAsync() => service.GetTypesAsync();

    [HttpGet("items")]
    public Task<List<DictItemDto>> GetItemsAsync(Guid typeId) => service.GetItemsAsync(typeId);

    [HttpPost("type/save")]
    public Task<Guid> SaveTypeAsync(SaveDictTypeInput input) => service.SaveTypeAsync(input);

    [HttpPost("item/save")]
    public Task<Guid> SaveItemAsync(SaveDictItemInput input) => service.SaveItemAsync(input);

    [HttpDelete("type/{id:guid}")]
    public async Task<IActionResult> DeleteTypeAsync(Guid id)
    {
        await service.DeleteTypeAsync(id);
        return NoContent();
    }

    [HttpDelete("item/{id:guid}")]
    public async Task<IActionResult> DeleteItemAsync(Guid id)
    {
        await service.DeleteItemAsync(id);
        return NoContent();
    }
}

