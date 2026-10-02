using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.Storage.Files;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Storage.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/storage")]
public class StorageAdminController(StorageAdminService service) : BaseApiController
{
    [HttpGet("files")]
    public Task<ApiResponse<PageResult<FileStorageDto>>> GetFilesAsync([FromQuery] FileStorageQuery input) => SuccessAsync(service.GetFilesAsync(input));

    [HttpPost("files/register")]
    public Task<ApiResponse<Guid>> RegisterAsync(RegisterPhysicalFileInput input) => SuccessAsync(service.RegisterAsync(input, GetUserId()));

    [HttpDelete("files/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteRecordAsync(Guid id) => SuccessAsync(service.DeleteRecordAsync(id));

    [HttpGet("relations")]
    public Task<ApiResponse<List<FileRelationDto>>> GetRelationsAsync(string bizType, Guid bizId, Guid? bizSubId) =>
        SuccessAsync(service.GetRelationsAsync(bizType, bizId, bizSubId));

    [HttpPost("relations/attach")]
    public Task<ApiResponse<Guid>> AttachAsync(AttachFileInput input) => SuccessAsync(service.AttachAsync(input, GetUserId()));

    [HttpDelete("relations/{id:guid}")]
    public Task<ApiResponse<object?>> DetachAsync(Guid id) => SuccessAsync(service.DetachAsync(id));

    private Guid? GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }
}
