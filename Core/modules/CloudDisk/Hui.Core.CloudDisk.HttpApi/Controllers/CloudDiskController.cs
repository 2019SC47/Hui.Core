using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.CloudDisk.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/disk")]
public class CloudDiskController(CloudDiskService service) : AbpControllerBase
{
    [HttpGet("entries")]
    public Task<List<DiskEntryDto>> GetListAsync(Guid? parentId) => service.GetListAsync(GetUserId(), parentId);

    [HttpPost("folders")]
    public Task<Guid> CreateFolderAsync(CreateDiskFolderInput input) => service.CreateFolderAsync(input, GetUserId());

    [HttpPost("files/register")]
    public Task<Guid> RegisterFileAsync(RegisterDiskFileInput input) => service.RegisterFileAsync(input, GetUserId());

    [HttpPut("entries/{id:guid}/rename")]
    public async Task<IActionResult> RenameAsync(Guid id, RenameDiskEntryInput input)
    {
        await service.RenameAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpPut("entries/{id:guid}/move")]
    public async Task<IActionResult> MoveAsync(Guid id, MoveDiskEntryInput input)
    {
        await service.MoveAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpGet("usage")]
    public Task<DiskUsageDto> GetUsageAsync() => service.GetUsageAsync(GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
