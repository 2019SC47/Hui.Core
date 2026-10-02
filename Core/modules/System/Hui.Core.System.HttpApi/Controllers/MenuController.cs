using Hui.Core.HttpApi;
using Hui.Core.System.Menus;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/menus")]
public class MenuController(MenuService service) : BaseApiController
{
    [HttpGet("systems")] public ApiResponse<List<MenuSystemDto>> GetSystems() => Success(MenuService.GetSystems());
    [HttpGet("business-systems")] public Task<ApiResponse<List<BusinessSystemDto>>> GetBusinessSystemsAsync() => SuccessAsync(service.GetBusinessSystemsAsync());
    [HttpGet("my-business-systems")]
    public Task<ApiResponse<List<BusinessSystemDto>>> GetMyBusinessSystemsAsync(string systemCode)
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        var task = Guid.TryParse(userIdValue, out var userId)
            ? service.GetMyBusinessSystemsAsync(systemCode, userId)
            : Task.FromResult(new List<BusinessSystemDto>());
        return SuccessAsync(task);
    }
    [HttpGet] public Task<ApiResponse<List<MenuDto>>> GetListAsync(string systemCode, string? businessSystemCode = null) => SuccessAsync(service.GetListAsync(systemCode, businessSystemCode));
    [HttpGet("tree")] public Task<ApiResponse<List<MenuTreeDto>>> GetTreeAsync(string systemCode, string? businessSystemCode = null) => SuccessAsync(service.GetTreeAsync(systemCode, businessSystemCode));
    [HttpGet("my-tree")]
    public Task<ApiResponse<List<MenuTreeDto>>> GetMyTreeAsync(string systemCode, string? businessSystemCode = null)
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        var task = Guid.TryParse(userIdValue, out var userId)
            ? service.GetMyTreeAsync(systemCode, userId, businessSystemCode)
            : Task.FromResult(new List<MenuTreeDto>());
        return SuccessAsync(task);
    }
    [HttpGet("my-permissions")]    public Task<ApiResponse<List<string>>> GetMyPermissionsAsync()
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        var task = Guid.TryParse(userIdValue, out var userId)
            ? service.GetMyPermissionsAsync(userId)
            : Task.FromResult(new List<string>());
        return SuccessAsync(task);
    }
    [HttpGet("permission-catalog")]
    public Task<ApiResponse<List<PermissionCatalogDto>>> GetPermissionCatalogAsync() => SuccessAsync(service.GetPermissionCatalogAsync());
    [HttpPost("save")] public Task<ApiResponse<Guid>> SaveAsync(SaveMenuInput input) => SuccessAsync(service.SaveAsync(input));
    [HttpDelete("{id:guid}")] public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
    [HttpGet("{menuId:guid}/buttons")] public Task<ApiResponse<List<MenuButtonDto>>> GetButtonsAsync(Guid menuId) => SuccessAsync(service.GetButtonsAsync(menuId));
    [HttpPost("buttons/save")] public Task<ApiResponse<Guid>> SaveButtonAsync(SaveMenuButtonInput input) => SuccessAsync(service.SaveButtonAsync(input));
    [HttpDelete("buttons/{id:guid}")] public Task<ApiResponse<object?>> DeleteButtonAsync(Guid id) => SuccessAsync(service.DeleteButtonAsync(id));
    [HttpGet("actions")] public Task<ApiResponse<List<FuncActionDto>>> GetActionsAsync(Guid? menuId) => SuccessAsync(service.GetActionsAsync(menuId));
    [HttpPost("actions/save")] public Task<ApiResponse<Guid>> SaveActionAsync(SaveFuncActionInput input) => SuccessAsync(service.SaveActionAsync(input));
    [HttpDelete("actions/{id:guid}")] public Task<ApiResponse<object?>> DeleteActionAsync(Guid id) => SuccessAsync(service.DeleteActionAsync(id));
}

