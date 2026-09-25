using Hui.Core.Paging;
using Hui.Core.Storage.Files;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Storage.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/storage")]
public class StorageAdminController(StorageAdminService service) : AbpControllerBase
{
    [HttpGet("files")]
    public Task<PageResult<FileStorageDto>> GetFilesAsync([FromQuery] FileStorageQuery input) => service.GetFilesAsync(input);

    [HttpPost("files/register")]
    public Task<Guid> RegisterAsync(RegisterPhysicalFileInput input) => service.RegisterAsync(input, GetUserId());

    [HttpDelete("files/{id:guid}")]
    public async Task<IActionResult> DeleteRecordAsync(Guid id)
    {
        await service.DeleteRecordAsync(id);
        return NoContent();
    }

    [HttpGet("relations")]
    public Task<List<FileRelationDto>> GetRelationsAsync(string bizType, Guid bizId, Guid? bizSubId) =>
        service.GetRelationsAsync(bizType, bizId, bizSubId);

    [HttpPost("relations/attach")]
    public Task<Guid> AttachAsync(AttachFileInput input) => service.AttachAsync(input, GetUserId());

    [HttpDelete("relations/{id:guid}")]
    public async Task<IActionResult> DetachAsync(Guid id)
    {
        await service.DetachAsync(id);
        return NoContent();
    }

    private Guid? GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }
}
