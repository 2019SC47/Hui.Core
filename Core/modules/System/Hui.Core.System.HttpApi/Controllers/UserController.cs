using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Hui.Core.DataExport;
using Volo.Abp;
using Hui.Core.System.Authorization;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/users")]
public class UserController(UserService service, UserPermissionService permissionService) : BaseApiController
{
    [HttpGet("export-schema")]
    public async Task<IActionResult> GetExportSchemaAsync()
    {
        var denied = await CheckExportPermissionAsync();
        return denied ?? Ok(ApiResponse<IReadOnlyList<ExportColumnInfoDto>>.Ok(service.GetExportSchema()));
    }

    [HttpPost("export")]
    [RequestSizeLimit(65536)]
    public async Task<IActionResult> ExportAsync([FromBody] ExportRequest<UserListInput> input, CancellationToken cancellationToken)
    {
        var denied = await CheckExportPermissionAsync();
        if (denied != null) return denied;
        try
        {
            var stream = await service.ExportAsync(input, cancellationToken);
            Response.Headers.CacheControl = "no-store";
            return File(stream, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                $"用户-{DateTime.UtcNow:yyyyMMdd-HHmmss}.xlsx");
        }
        catch (ExportBusyException)
        {
            Response.Headers.RetryAfter = "5";
            return StatusCode(429, ApiResponse<object?>.Fail("导出任务较多，请稍后重试。", ApiResponseCodes.TooManyRequests));
        }
        catch (ExportValidationException exception)
        {
            return BadRequest(ApiResponse<object?>.Fail(exception.Message, ApiResponseCodes.InvalidArgument));
        }
        catch (UserFriendlyException exception)
        {
            return BadRequest(ApiResponse<object?>.Fail(exception.Message, ApiResponseCodes.InvalidArgument));
        }
    }

    private async Task<IActionResult?> CheckExportPermissionAsync()
        => await CheckPermissionAsync("system.user.export", "导出用户");

    private Guid CurrentOperatorId => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value,
        out var id) ? id : Guid.Empty;

    private async Task<IActionResult?> CheckPermissionAsync(string permission, string action)
    {
        if (CurrentOperatorId == Guid.Empty)
            return Unauthorized(ApiResponse<object?>.Fail("请重新登录后操作。", ApiResponseCodes.Unauthorized));
        return await permissionService.HasPermissionCodeAsync(CurrentOperatorId, permission) ? null :
            StatusCode(403, ApiResponse<object?>.Fail($"你没有{action}的权限。", ApiResponseCodes.Forbidden));
    }

    [HttpPost("batch-enable")]
    [RequestSizeLimit(65536)]
    public async Task<IActionResult> BatchEnableAsync(BatchUserInput input)
    {
        var denied = await CheckPermissionAsync("system.user.batch-enable", "批量启用用户");
        if (denied != null) return denied;
        try { return Ok(ApiResponse<BatchUserResult>.Ok(await service.BatchEnableAsync(input))); }
        catch (UserFriendlyException exception) { return BadRequest(ApiResponse<object?>.Fail(exception.Message, ApiResponseCodes.InvalidArgument)); }
    }

    [HttpPost("batch-delete")]
    [RequestSizeLimit(65536)]
    public async Task<IActionResult> BatchDeleteAsync(BatchUserInput input)
    {
        var denied = await CheckPermissionAsync("system.user.batch-delete", "批量删除用户");
        if (denied != null) return denied;
        try { return Ok(ApiResponse<BatchUserResult>.Ok(await service.BatchDeleteAsync(input, CurrentOperatorId))); }
        catch (UserFriendlyException exception) { return BadRequest(ApiResponse<object?>.Fail(exception.Message, ApiResponseCodes.InvalidArgument)); }
    }

    [HttpGet]
    public Task<ApiResponse<PageResult<UserDto>>> GetListAsync([FromQuery] UserListInput input) => SuccessAsync(service.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<UserDetailDto>>> GetAsync(Guid id)
    {
        var data = await service.GetAsync(id);
        return SuccessOrNotFound(data);
    }

    [HttpPost("save")]
    public async Task<IActionResult> SaveAsync(SaveUserInput input)
    {
        if (CurrentOperatorId == Guid.Empty)
            return Unauthorized(ApiResponse<object?>.Fail("请重新登录后操作。", ApiResponseCodes.Unauthorized));
        return Ok(ApiResponse<Guid>.Ok(await service.SaveAsync(input, CurrentOperatorId)));
    }

    [HttpPost("{id:guid}/reset-password")]
    public Task<ApiResponse<object?>> ResetPasswordAsync(Guid id, ResetUserPasswordInput input) => SuccessAsync(service.ResetPasswordAsync(id, input));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        var denied = await CheckPermissionAsync("system.user", "删除用户");
        if (denied != null) return denied;
        try
        {
            await service.DeleteAsync(id, CurrentOperatorId);
            return Ok(ApiResponse<object?>.Ok(null));
        }
        catch (UserFriendlyException exception) { return BadRequest(ApiResponse<object?>.Fail(exception.Message, ApiResponseCodes.InvalidArgument)); }
    }
}

