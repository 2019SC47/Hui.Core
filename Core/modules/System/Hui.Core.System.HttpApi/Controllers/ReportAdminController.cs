using Hui.Core.Paging;
using Hui.Core.System.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/reports")]
public class ReportAdminController(ReportService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<ReportDto>> GetListAsync([FromQuery] ReportQuery input) => service.GetListAsync(input);

    [HttpPut("{id:guid}/handle")]
    public async Task<IActionResult> HandleAsync(Guid id, HandleReportInput input)
    {
        await service.HandleAsync(id, input, GetUserId());
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
