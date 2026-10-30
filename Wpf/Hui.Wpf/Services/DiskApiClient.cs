using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;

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

    /// <summary>流式上传；progress 按已发送字节回报 0~1，取消由 cancellationToken 贯穿。</summary>
    public async Task<DiskEntryDto> UploadFileAsync(string filePath, Guid? parentId, IProgress<double>? progress = null, CancellationToken cancellationToken = default)
    {
        await using var stream = File.OpenRead(filePath);
        using var content = new MultipartFormDataContent();
        using var fileContent = new ProgressStreamContent(stream, stream.Length, progress);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        content.Add(fileContent, "file", Path.GetFileName(filePath));
        if (parentId.HasValue)
        {
            content.Add(new StringContent(parentId.Value.ToString()), "parentId");
        }
        using var response = await http.PostAsync("api/v1/disk/files", content, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<DiskEntryDto>(response, cancellationToken);
    }

    /// <summary>流式下载到目标文件；progress 按已接收字节回报 0~1，返回实际字节数。</summary>
    public async Task<long> DownloadFileAsync(Guid id, string destPath, IProgress<double>? progress = null, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/disk/files/{id}/content", HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
        }
        var total = response.Content.Headers.ContentLength ?? -1;
        var tempPath = destPath + ".part";
        long received = 0;
        try
        {
            await using var source = await response.Content.ReadAsStreamAsync(cancellationToken);
            await using var target = File.Create(tempPath);
            var buffer = new byte[81920];
            int read;
            while ((read = await source.ReadAsync(buffer, cancellationToken)) > 0)
            {
                await target.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                received += read;
                if (total > 0) progress?.Report(Math.Min(1d, (double)received / total));
            }
        }
        catch
        {
            File.Delete(tempPath);
            throw;
        }
        File.Move(tempPath, destPath, overwrite: true);
        progress?.Report(1d);
        return received;
    }

    public async Task RenameEntryAsync(Guid id, string name, CancellationToken cancellationToken = default)
    {
        using var response = await http.PutAsJsonAsync($"api/v1/disk/entries/{id}/rename",
            new { name }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task MoveEntryAsync(Guid id, Guid? parentId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PutAsJsonAsync($"api/v1/disk/entries/{id}/move",
            new { parentId }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task DeleteEntryAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/disk/entries/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<PagedResult<DiskEntryDto>> GetRecycleBinPageAsync(int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/disk/recycle-bin/page?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<DiskEntryDto>>(response, cancellationToken);
    }

    public async Task RestoreAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/disk/recycle-bin/{id}/restore", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task PermanentlyDeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/disk/recycle-bin/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task EmptyRecycleBinAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync("api/v1/disk/recycle-bin", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<PagedResult<DiskShareDto>> GetSharesPageAsync(int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/disk/shares/page?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<DiskShareDto>>(response, cancellationToken);
    }

    public async Task RevokeShareAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/disk/shares/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}

/// <summary>上传流包装：声明 Content-Length 并按已发送字节回报进度。</summary>
internal sealed class ProgressStreamContent(Stream stream, long length, IProgress<double>? progress) : HttpContent
{
    private const int BufferSize = 81920;

    protected override async Task SerializeToStreamAsync(Stream target, TransportContext? context)
    {
        var buffer = new byte[BufferSize];
        long sent = 0;
        int read;
        while ((read = await stream.ReadAsync(buffer)) > 0)
        {
            await target.WriteAsync(buffer.AsMemory(0, read));
            sent += read;
            if (length > 0) progress?.Report(Math.Min(1d, (double)sent / length));
        }
        progress?.Report(1d);
    }

    protected override bool TryComputeLength(out long contentLength)
    {
        contentLength = length;
        return true;
    }
}
