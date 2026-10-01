using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/users")]
public class UserController(UserService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<UserDto>>> GetListAsync([FromQuery] UserListInput input) => SuccessAsync(service.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<UserDetailDto>>> GetAsync(Guid id)
    {
        var data = await service.GetAsync(id);
        return SuccessOrNotFound(data);
    }

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveUserInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpPost("{id:guid}/reset-password")]
    public Task<ApiResponse<object?>> ResetPasswordAsync(Guid id, ResetUserPasswordInput input) => SuccessAsync(service.ResetPasswordAsync(id, input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}

