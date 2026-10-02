using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace Hui.Wpf;

public sealed class DiskApiClient(HttpClient http)
{
    public async Task<List<DiskEntryDto>> GetEntriesAsync(Guid? parentId, CancellationToken cancellationToken = default)
    {
        var url = parentId.HasValue
            ? $"api/v1/disk/entries?parentId={parentId}"
            : "api/v1/disk/entries";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<DiskEntryDto>>(response, cancellationToken);
    }

    public async Task<DiskUsageDto> GetUsageAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/disk/usage", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<DiskUsageDto>(response, cancellationToken);
    }

    public async Task<Guid> CreateFolderAsync(string name, Guid? parentId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/disk/folders",
            new { name, parentId }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task<DiskEntryDto> UploadFileAsync(string filePath, Guid? parentId, CancellationToken cancellationToken = default)
    {
        await using var stream = File.OpenRead(filePath);
        using var content = new MultipartFormDataContent();
        var fileContent = new StreamContent(stream);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        content.Add(fileContent, "file", Path.GetFileName(filePath));
        if (parentId.HasValue)
        {
            content.Add(new StringContent(parentId.Value.ToString()), "parentId");
        }
        using var response = await http.PostAsync("api/v1/disk/files", content, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<DiskEntryDto>(response, cancellationToken);
    }

    /// <summary>流式下载到目标文件；返回实际字节数。取消由 cancellationToken 贯穿。</summary>
    public async Task<long> DownloadFileAsync(Guid id, string destPath, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/disk/files/{id}/content", HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        response.EnsureSuccessStatusCode();
        await using var source = await response.Content.ReadAsStreamAsync(cancellationToken);
        await using var target = File.Create(destPath);
        var buffer = new byte[81920];
        long total = 0;
        int read;
        while ((read = await source.ReadAsync(buffer, cancellationToken)) > 0)
        {
            await target.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
            total += read;
        }
        return total;
    }
}
