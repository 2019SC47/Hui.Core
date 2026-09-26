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
    [HttpGet]
    public Task<List<GridLayoutDto>> GetListAsync(string menuCode, string? layoutKey = null) =>
        service.GetListAsync(GetUserId(), menuCode, layoutKey);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveGridLayoutInput input) => service.SaveAsync(GetUserId(), input);

    [HttpDelete]
    public async Task<IActionResult> DeleteAsync(string menuCode, string layoutKey)
    {
        if (await service.DeleteAsync(GetUserId(), menuCode, layoutKey) == 0)
        {
            return Problem(statusCode: StatusCodes.Status404NotFound, title: "还没有保存过该表格的列布局。");
        }
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
