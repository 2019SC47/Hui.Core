using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.CloudDisk.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/cloud-disk")]
public sealed class CloudDiskAdminController(CloudDiskAdminService service) : BaseApiController
{
    [HttpGet("files")]
    public Task<ApiResponse<PageResult<CloudDiskAdminFileDto>>> GetFilesAsync([FromQuery] CloudDiskAdminFileQuery input) =>
        SuccessAsync(service.GetFilesAsync(input));

    [HttpGet("files/{id:guid}/content")]
    public async Task<IActionResult> DownloadFileAsync(Guid id)
    {
        var result = await service.OpenFileAsync(id);
        return File(result.Stream, result.ContentType, result.FileName, enableRangeProcessing: true);
    }

    [HttpDelete("files/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteFileAsync(Guid id) => SuccessAsync(service.DeleteFileAsync(id));

    [HttpGet("shares")]
    public Task<ApiResponse<PageResult<CloudDiskAdminShareDto>>> GetSharesAsync([FromQuery] CloudDiskAdminShareQuery input) =>
        SuccessAsync(service.GetSharesAsync(input));

    [HttpDelete("shares/{id:guid}")]
    public Task<ApiResponse<object?>> RevokeShareAsync(Guid id) => SuccessAsync(service.RevokeShareAsync(id));

    [HttpGet("users/{userId:guid}/quota")]
    public Task<ApiResponse<CloudDiskUserQuotaDto>> GetUserQuotaAsync(Guid userId) => SuccessAsync(service.GetUserQuotaAsync(userId));

    [HttpPut("users/{userId:guid}/quota")]
    public Task<ApiResponse<CloudDiskUserQuotaDto>> SetUserQuotaAsync(Guid userId, SetCloudDiskUserQuotaInput input) =>
        SuccessAsync(service.SetUserQuotaAsync(userId, input, GetUserId()));

    [HttpDelete("users/{userId:guid}/quota")]
    public Task<ApiResponse<CloudDiskUserQuotaDto>> ClearUserQuotaAsync(Guid userId) =>
        SuccessAsync(service.ClearUserQuotaAsync(userId));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
