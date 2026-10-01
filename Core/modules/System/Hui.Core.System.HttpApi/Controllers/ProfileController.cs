using Hui.Core.HttpApi;
using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/profile")]
public class ProfileController(PublicUserService service) : BaseApiController
{
    [HttpGet("users/{userId:guid}")]
    [AllowAnonymous]
    public Task<ApiResponse<PublicUserProfileDto>> GetPublicAsync(Guid userId)
    {
        return SuccessAsync(service.GetPublicProfileAsync(userId));
    }

    [HttpGet]
    public Task<ApiResponse<ProfileDto>> GetAsync() => SuccessAsync(service.GetProfileAsync(GetUserId()));

    [HttpPut]
    public Task<ApiResponse<object?>> UpdateAsync(UpdateProfileInput input) => SuccessAsync(service.UpdateProfileAsync(GetUserId(), input));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
