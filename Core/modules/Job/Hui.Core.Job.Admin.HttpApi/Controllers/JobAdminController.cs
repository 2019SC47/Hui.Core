using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Job.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/jobs")]
public class JobAdminController(JobAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<JobDto>>> GetJobsAsync([FromQuery] JobQuery input) => SuccessAsync(service.GetJobsAsync(input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveJobInput input) => SuccessAsync(service.SaveAsync(input, GetUserId()));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));

    [HttpPost("{id:guid}/run")]
    public Task<ApiResponse<object?>> RunNowAsync(Guid id) => SuccessAsync(service.RunNowAsync(id));

    [HttpPost("{id:guid}/sync")]
    public Task<ApiResponse<object?>> RetrySyncAsync(Guid id) => SuccessAsync(service.RetrySyncAsync(id));

    [HttpGet("logs")]
    public Task<ApiResponse<PageResult<JobLogDto>>> GetLogsAsync([FromQuery] JobLogQuery input) => SuccessAsync(service.GetLogsAsync(input));

    private Guid? GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
