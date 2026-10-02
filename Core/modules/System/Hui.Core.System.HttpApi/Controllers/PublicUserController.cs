using Hui.Core.HttpApi;
using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/users")]
public class PublicUserController(PublicUserService service) : BaseApiController
{
    [AllowAnonymous]
    [HttpGet("batch")]
    public Task<ApiResponse<List<PublicUserDto>>> GetBatchAsync([FromQuery] string? ids)
    {
        var userIds = (ids ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => Guid.TryParse(x, out var id) ? id : Guid.Empty)
            .Where(x => x != Guid.Empty)
            .ToList();
        return SuccessAsync(service.GetBatchAsync(userIds));
    }

    [AllowAnonymous]
    [HttpGet("{userId:guid}/profile")]
    public Task<ApiResponse<PublicUserProfileDto>> GetPublicProfileAsync(Guid userId) =>
        SuccessAsync(service.GetPublicProfileAsync(userId));
}
