using Hui.Core.Paging;
using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/users")]
public class UserController(UserService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<UserDto>> GetListAsync([FromQuery] UserListInput input) => service.GetListAsync(input);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<UserDetailDto>> GetAsync(Guid id)
    {
        var data = await service.GetAsync(id);
        return data == null ? NotFound() : Ok(data);
    }

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveUserInput input) => service.SaveAsync(input);

    [HttpPost("{id:guid}/reset-password")]
    public Task ResetPasswordAsync(Guid id, ResetUserPasswordInput input) => service.ResetPasswordAsync(id, input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}

