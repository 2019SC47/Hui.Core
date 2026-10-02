using Hui.Core.HttpApi;
using Hui.Core.System.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/reports")]
public class ReportController(ReportService service) : BaseApiController
{
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateReportInput input) => SuccessAsync(service.CreateAsync(input, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
