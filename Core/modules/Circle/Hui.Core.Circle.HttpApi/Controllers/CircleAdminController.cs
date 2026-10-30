using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Circle.Controllers;

[Authorize]
[ApiController]
[Route("api/v2/admin/circles")]
public class CircleAdminController(CircleAdminService service) : BaseApiController
{
    [HttpPost("{id:guid}/recount")]
    public Task<ApiResponse<object?>> RecountAsync(Guid id, CircleRecountInput input) =>
        SuccessAsync(service.RecountAsync(id, input, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
