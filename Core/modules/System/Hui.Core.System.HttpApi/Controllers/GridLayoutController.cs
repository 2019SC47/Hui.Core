using Hui.Core.System.GridLayouts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/grid-layouts")]
public class GridLayoutController(GridLayoutService service) : AbpControllerBase
{
    [HttpGet("context")]
    public Task<GridLayoutContextDto> GetContextAsync(string menuCode, string? systemCode = null, string? businessSystemCode = null) =>
        service.GetContextAsync(GetUserId(), menuCode, systemCode, businessSystemCode);

    [HttpPost("layouts")]
    public Task<Guid> CreateAsync(CreateGridLayoutInput input) => service.CreateAsync(GetUserId(), input);

    [HttpPut("layouts/{layoutCode:guid}")]
    public async Task<IActionResult> UpdateAsync(Guid layoutCode, UpdateGridLayoutInput input)
    {
        await service.UpdateAsync(GetUserId(), layoutCode, input);
        return NoContent();
    }

    [HttpDelete("layouts/{layoutCode:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid layoutCode)
    {
        await service.DeleteAsync(GetUserId(), layoutCode);
        return NoContent();
    }

    [HttpPost("preferred")]
    public async Task<IActionResult> SetPreferredAsync(SetGridLayoutPointerInput input)
    {
        await service.SetPreferredAsync(GetUserId(), input);
        return NoContent();
    }

    [HttpDelete("preferred")]
    public async Task<IActionResult> ClearPreferredAsync(
        string menuCode,
        string gridKey,
        string? sceneKey = null,
        string? systemCode = null,
        string? businessSystemCode = null)
    {
        await service.ClearPreferredAsync(GetUserId(), menuCode, gridKey, sceneKey, systemCode, businessSystemCode);
        return NoContent();
    }

    [HttpPost("public-default")]
    public async Task<IActionResult> SetPublicDefaultAsync(SetGridLayoutPointerInput input)
    {
        await service.SetPublicDefaultAsync(GetUserId(), input);
        return NoContent();
    }

    [HttpDelete("public-default")]
    public async Task<IActionResult> ClearPublicDefaultAsync(
        string menuCode,
        string gridKey,
        string? sceneKey = null,
        string? systemCode = null,
        string? businessSystemCode = null)
    {
        await service.ClearPublicDefaultAsync(GetUserId(), menuCode, gridKey, sceneKey, systemCode, businessSystemCode);
        return NoContent();
    }

    [HttpGet("column-perms")]
    public Task<GridColumnPermConfigDto> GetColumnPermsAsync(
        string menuCode,
        string gridKey,
        string? sceneKey = null,
        string? systemCode = null,
        string? businessSystemCode = null) =>
        service.GetColumnPermsAsync(menuCode, gridKey, sceneKey, systemCode, businessSystemCode);

    [HttpPost("column-perms")]
    public async Task<IActionResult> SaveColumnPermsAsync(SaveGridColumnPermInput input)
    {
        await service.SaveColumnPermsAsync(GetUserId(), input);
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
