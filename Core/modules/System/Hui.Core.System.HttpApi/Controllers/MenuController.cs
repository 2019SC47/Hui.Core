using Hui.Core.System.Menus;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/menus")]
public class MenuController(MenuService service) : AbpControllerBase
{
    [HttpGet("systems")] public List<MenuSystemDto> GetSystems() => MenuService.GetSystems();
    [HttpGet("business-systems")] public Task<List<BusinessSystemDto>> GetBusinessSystemsAsync() => service.GetBusinessSystemsAsync();
    [HttpGet("my-business-systems")]
    public Task<List<BusinessSystemDto>> GetMyBusinessSystemsAsync(string systemCode)
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(userIdValue, out var userId)
            ? service.GetMyBusinessSystemsAsync(systemCode, userId)
            : Task.FromResult(new List<BusinessSystemDto>());
    }
    [HttpGet] public Task<List<MenuDto>> GetListAsync(string systemCode, string? businessSystemCode = null) => service.GetListAsync(systemCode, businessSystemCode);
    [HttpGet("tree")] public Task<List<MenuTreeDto>> GetTreeAsync(string systemCode, string? businessSystemCode = null) => service.GetTreeAsync(systemCode, businessSystemCode);
    [HttpGet("my-tree")]
    public Task<List<MenuTreeDto>> GetMyTreeAsync(string systemCode, string? businessSystemCode = null)
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(userIdValue, out var userId)
            ? service.GetMyTreeAsync(systemCode, userId, businessSystemCode)
            : Task.FromResult(new List<MenuTreeDto>());
    }
    [HttpGet("my-permissions")]
    public Task<List<string>> GetMyPermissionsAsync()
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(userIdValue, out var userId)
            ? service.GetMyPermissionsAsync(userId)
            : Task.FromResult(new List<string>());
    }
    [HttpPost("save")] public Task<Guid> SaveAsync(SaveMenuInput input) => service.SaveAsync(input);
    [HttpDelete("{id:guid}")] public async Task<IActionResult> DeleteAsync(Guid id) { await service.DeleteAsync(id); return NoContent(); }
    [HttpGet("{menuId:guid}/buttons")] public Task<List<MenuButtonDto>> GetButtonsAsync(Guid menuId) => service.GetButtonsAsync(menuId);
    [HttpPost("buttons/save")] public Task<Guid> SaveButtonAsync(SaveMenuButtonInput input) => service.SaveButtonAsync(input);
    [HttpDelete("buttons/{id:guid}")] public async Task<IActionResult> DeleteButtonAsync(Guid id) { await service.DeleteButtonAsync(id); return NoContent(); }
    [HttpGet("actions")] public Task<List<FuncActionDto>> GetActionsAsync(Guid? menuId) => service.GetActionsAsync(menuId);
    [HttpPost("actions/save")] public Task<Guid> SaveActionAsync(SaveFuncActionInput input) => service.SaveActionAsync(input);
    [HttpDelete("actions/{id:guid}")] public async Task<IActionResult> DeleteActionAsync(Guid id) { await service.DeleteActionAsync(id); return NoContent(); }
}

