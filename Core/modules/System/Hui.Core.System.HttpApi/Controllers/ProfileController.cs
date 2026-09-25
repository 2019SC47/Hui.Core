using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/profile")]
public class ProfileController(PublicUserService service) : AbpControllerBase
{
    [HttpGet("users/{userId:guid}")]
    [AllowAnonymous]
    public Task<PublicUserProfileDto> GetPublicAsync(Guid userId)
    {
        return service.GetPublicProfileAsync(userId);
    }

    [HttpGet]
    public Task<ProfileDto> GetAsync() => service.GetProfileAsync(GetUserId());

    [HttpPut]
    public async Task<IActionResult> UpdateAsync(UpdateProfileInput input)
    {
        await service.UpdateProfileAsync(GetUserId(), input);
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
