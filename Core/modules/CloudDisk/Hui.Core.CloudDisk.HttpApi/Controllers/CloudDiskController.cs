using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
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

    [HttpPost("files")]
    [RequestSizeLimit(209_715_200)]
    public async Task<DiskEntryDto> UploadFileAsync(
        [FromForm] IFormFile file,
        [FromForm] Guid? parentId,
        CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        return await service.UploadFileAsync(
            parentId,
            file.FileName,
            file.ContentType,
            file.Length,
            stream,
            GetUserId(),
            cancellationToken);
    }

    [HttpGet("files/{id:guid}/content")]
    public async Task<IActionResult> DownloadFileAsync(Guid id)
    {
        var file = await service.OpenReadAsync(id, GetUserId());
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: false);
    }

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

    [HttpDelete("entries/{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id, GetUserId());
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
