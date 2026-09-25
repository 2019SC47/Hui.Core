using Hui.Core.Storage.Files;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Storage.Controllers;

[ApiController]
[Route("api/v1/storage")]
public class StorageController(StorageService service) : AbpControllerBase
{
    [Authorize]
    [HttpPost("files")]
    [RequestSizeLimit(209_715_200)]
    public async Task<FileStorageDto> UploadAsync(
        [FromForm] IFormFile file,
        [FromForm] bool isPublic = false,
        CancellationToken cancellationToken = default)
    {
        await using var stream = file.OpenReadStream();
        return await service.UploadAsync(
            stream,
            file.FileName,
            file.ContentType,
            file.Length,
            isPublic,
            GetUserId(),
            cancellationToken);
    }

    [HttpGet("files/{id:guid}/content")]
    public async Task<IActionResult> DownloadAsync(Guid id)
    {
        var file = await service.GetFileAsync(id);
        if (!file.IsPublic && (!User.Identity?.IsAuthenticated ?? true)) return Unauthorized();
        if (!file.IsPublic && file.CreatedBy != GetUserId()) return Forbid();

        var stream = await service.OpenReadAsync(file);
        return File(stream, file.ContentType ?? "application/octet-stream", file.OriginalName, enableRangeProcessing: false);
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
