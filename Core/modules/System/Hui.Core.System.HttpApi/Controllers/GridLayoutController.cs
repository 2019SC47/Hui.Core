using Hui.Core.HttpApi;
using Hui.Core.System.GridLayouts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/grid-layouts")]
public class GridLayoutController(GridLayoutService service) : BaseApiController
{
    [HttpGet("context")]
    public Task<ApiResponse<GridLayoutContextDto>> GetContextAsync(string menuCode, string? systemCode = null, string? businessSystemCode = null) =>
        SuccessAsync(service.GetContextAsync(GetUserId(), menuCode, systemCode, businessSystemCode));

    [HttpPost("layouts")]
    public Task<ApiResponse<Guid>> CreateAsync(CreateGridLayoutInput input) => SuccessAsync(service.CreateAsync(GetUserId(), input));

    [HttpPut("layouts/{layoutCode:guid}")]
    public Task<ApiResponse<object?>> UpdateAsync(Guid layoutCode, UpdateGridLayoutInput input) =>
        SuccessAsync(service.UpdateAsync(GetUserId(), layoutCode, input));

    [HttpDelete("layouts/{layoutCode:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid layoutCode) =>
        SuccessAsync(service.DeleteAsync(GetUserId(), layoutCode));

    [HttpPost("preferred")]
    public Task<ApiResponse<object?>> SetPreferredAsync(SetGridLayoutPointerInput input) =>
        SuccessAsync(service.SetPreferredAsync(GetUserId(), input));

    [HttpDelete("preferred")]
    public Task<ApiResponse<object?>> ClearPreferredAsync(
        string menuCode,
        string gridKey,
        string? sceneKey = null,
        string? systemCode = null,
        string? businessSystemCode = null) =>
        SuccessAsync(service.ClearPreferredAsync(GetUserId(), menuCode, gridKey, sceneKey, systemCode, businessSystemCode));

    [HttpPost("public-default")]
    public Task<ApiResponse<object?>> SetPublicDefaultAsync(SetGridLayoutPointerInput input) =>
        SuccessAsync(service.SetPublicDefaultAsync(GetUserId(), input));

    [HttpDelete("public-default")]
    public Task<ApiResponse<object?>> ClearPublicDefaultAsync(
        string menuCode,
        string gridKey,
        string? sceneKey = null,
        string? systemCode = null,
        string? businessSystemCode = null) =>
        SuccessAsync(service.ClearPublicDefaultAsync(GetUserId(), menuCode, gridKey, sceneKey, systemCode, businessSystemCode));

    [HttpGet("column-perms")]
    public Task<ApiResponse<GridColumnPermConfigDto>> GetColumnPermsAsync(
        string menuCode,
        string gridKey,
        string? sceneKey = null,
        string? systemCode = null,
        string? businessSystemCode = null) =>
        SuccessAsync(service.GetColumnPermsAsync(menuCode, gridKey, sceneKey, systemCode, businessSystemCode));

    [HttpPost("column-perms")]
    public Task<ApiResponse<object?>> SaveColumnPermsAsync(SaveGridColumnPermInput input) =>
        SuccessAsync(service.SaveColumnPermsAsync(GetUserId(), input));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
