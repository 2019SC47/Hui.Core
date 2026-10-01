using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/reports")]
public class ReportAdminController(ReportService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<ReportDto>>> GetListAsync([FromQuery] ReportQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpPut("{id:guid}/handle")]
    public Task<ApiResponse<object?>> HandleAsync(Guid id, HandleReportInput input) => SuccessAsync(service.HandleAsync(id, input, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
