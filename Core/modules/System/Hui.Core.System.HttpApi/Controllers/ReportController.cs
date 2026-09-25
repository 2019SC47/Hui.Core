using Hui.Core.System.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/reports")]
public class ReportController(ReportService service) : AbpControllerBase
{
    [HttpPost]
    public Task<Guid> CreateAsync(CreateReportInput input) => service.CreateAsync(input, GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
