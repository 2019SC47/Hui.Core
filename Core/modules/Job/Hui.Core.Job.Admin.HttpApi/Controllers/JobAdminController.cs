using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Job.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/jobs")]
public class JobAdminController(JobAdminService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<JobDto>> GetJobsAsync([FromQuery] JobQuery input) => service.GetJobsAsync(input);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveJobInput input) => service.SaveAsync(input, GetUserId());

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }

    [HttpPost("{id:guid}/run")]
    public async Task<IActionResult> RunNowAsync(Guid id)
    {
        await service.RunNowAsync(id);
        return NoContent();
    }

    [HttpGet("logs")]
    public Task<PageResult<JobLogDto>> GetLogsAsync([FromQuery] JobLogQuery input) => service.GetLogsAsync(input);

    private Guid? GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
