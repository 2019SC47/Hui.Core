using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/work-items")]
public class WorkItemController(WorkItemService service) : BaseApiController
{
    [HttpGet("pending")]
    public Task<ApiResponse<PageResult<WorkItemDto>>> GetPendingAsync([FromQuery] WorkItemQuery input) =>
        SuccessAsync(service.GetPendingAsync(GetUserId(), GetOrgId(), input));

    [HttpGet("summary")]
    public Task<ApiResponse<WorkItemSummaryDto>> GetSummaryAsync([FromQuery] WorkItemQuery input) =>
        SuccessAsync(service.GetSummaryAsync(GetUserId(), GetOrgId(), input));

    [HttpPost("{id:guid}/claim")]
    public Task<ApiResponse<WorkItemClaimStateDto>> ClaimAsync(Guid id) =>
        SuccessAsync(service.ClaimAsync(GetUserId(), GetOrgId(), id));

    [HttpPost("{id:guid}/release")]
    public Task<ApiResponse<WorkItemClaimStateDto>> ReleaseAsync(Guid id) =>
        SuccessAsync(service.ReleaseAsync(GetUserId(), GetOrgId(), id));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }

    private Guid? GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) ? id : null;
}
