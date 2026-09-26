using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/users")]
public class PublicUserController(PublicUserService service) : AbpControllerBase
{
    [AllowAnonymous]
    [HttpGet("batch")]
    public Task<List<PublicUserDto>> GetBatchAsync([FromQuery] string? ids)
    {
        var userIds = (ids ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => Guid.TryParse(x, out var id) ? id : Guid.Empty)
            .Where(x => x != Guid.Empty)
            .ToList();
        return service.GetBatchAsync(userIds);
    }

    [AllowAnonymous]
    [HttpGet("{userId:guid}/profile")]
    public Task<PublicUserProfileDto> GetPublicProfileAsync(Guid userId) =>
        service.GetPublicProfileAsync(userId);
}
