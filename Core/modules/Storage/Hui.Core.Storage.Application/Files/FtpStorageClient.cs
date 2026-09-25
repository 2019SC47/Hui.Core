using System.Net;
using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Storage.Files;

public sealed class FtpStorageClient(IOptions<StorageFtpOptions> options) : ITransientDependency
{
    private readonly StorageFtpOptions _options = options.Value;

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_options.Host) &&
        !string.IsNullOrWhiteSpace(_options.UserName);

    public async Task<FtpUploadResult> UploadAsync(Stream source, string originalName, CancellationToken cancellationToken)
    {
        EnsureConfigured();

        var extension = Path.GetExtension(originalName);
        var storedName = $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var directory = CombinePath(_options.RootPath, DateTime.UtcNow.ToString("yyyy/MM/dd"));
        await EnsureDirectoryAsync(directory);

        var request = CreateRequest(CombinePath(directory, storedName), WebRequestMethods.Ftp.UploadFile);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        await using (var target = await request.GetRequestStreamAsync())
        {
            var buffer = new byte[81920];
            while (true)
            {
                var read = await source.ReadAsync(buffer.AsMemory(0, buffer.Length), cancellationToken);
                if (read == 0) break;
                hash.AppendData(buffer, 0, read);
                await target.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
            }
        }

        using var response = (FtpWebResponse)await request.GetResponseAsync();
        return new FtpUploadResult(
            _options.ServerCode,
            directory,
            storedName,
            Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant());
    }

    public async Task<Stream> OpenReadAsync(string ftpPath, string storedName)
    {
        EnsureConfigured();
        var request = CreateRequest(CombinePath(ftpPath, storedName), WebRequestMethods.Ftp.DownloadFile);
        var response = (FtpWebResponse)await request.GetResponseAsync();
        return new FtpResponseStream(response.GetResponseStream(), response);
    }

    public async Task DeleteAsync(string ftpPath, string storedName)
    {
        if (!IsConfigured) return;
        try
        {
            var request = CreateRequest(CombinePath(ftpPath, storedName), WebRequestMethods.Ftp.DeleteFile);
            using var response = (FtpWebResponse)await request.GetResponseAsync();
        }
        catch (WebException)
        {
            // 清理失败不覆盖原业务异常，后续可由存储清理任务处理。
        }
    }

    private void EnsureConfigured()
    {
        if (!IsConfigured)
            throw new UserFriendlyException("FTP Storage 未配置。");
    }

    private async Task EnsureDirectoryAsync(string path)
    {
        var current = string.Empty;
        foreach (var segment in path.Split('/', StringSplitOptions.RemoveEmptyEntries))
        {
            current += "/" + segment;
            try
            {
                var request = CreateRequest(current, WebRequestMethods.Ftp.MakeDirectory);
                using var response = (FtpWebResponse)await request.GetResponseAsync();
            }
            catch (WebException ex) when (ex.Response is FtpWebResponse response &&
                                          response.StatusCode == FtpStatusCode.ActionNotTakenFileUnavailable)
            {
                response.Dispose();
            }
        }
    }

    private FtpWebRequest CreateRequest(string path, string method)
    {
#pragma warning disable SYSLIB0014
        var request = (FtpWebRequest)WebRequest.Create(BuildUri(path));
#pragma warning restore SYSLIB0014
        request.Method = method;
        request.Credentials = new NetworkCredential(_options.UserName, _options.Password);
        request.EnableSsl = _options.EnableSsl;
        request.UseBinary = true;
        request.KeepAlive = false;
        return request;
    }

    private Uri BuildUri(string path)
    {
        var host = _options.Host.Trim();
        if (host.StartsWith("ftp://", StringComparison.OrdinalIgnoreCase)) host = host[6..];
        host = host.TrimEnd('/');
        var escapedPath = string.Join('/', path.Split('/', StringSplitOptions.RemoveEmptyEntries)
            .Select(Uri.EscapeDataString));
        return new Uri($"ftp://{host}:{_options.Port}/{escapedPath}");
    }

    private static string CombinePath(string left, string right) =>
        $"/{left.Trim('/')}/{right.Trim('/')}".Replace("//", "/");
}

public sealed record FtpUploadResult(string ServerCode, string FtpPath, string StoredName, string FileHash);

internal sealed class FtpResponseStream(Stream inner, FtpWebResponse response) : Stream
{
    public override bool CanRead => inner.CanRead;
    public override bool CanSeek => inner.CanSeek;
    public override bool CanWrite => false;
    public override long Length => inner.Length;
    public override long Position { get => inner.Position; set => inner.Position = value; }
    public override void Flush() => inner.Flush();
    public override int Read(byte[] buffer, int offset, int count) => inner.Read(buffer, offset, count);
    public override long Seek(long offset, SeekOrigin origin) => inner.Seek(offset, origin);
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken cancellationToken) =>
        inner.ReadAsync(buffer, offset, count, cancellationToken);
    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            inner.Dispose();
            response.Dispose();
        }
        base.Dispose(disposing);
    }

    public override async ValueTask DisposeAsync()
    {
        await inner.DisposeAsync();
        response.Dispose();
        GC.SuppressFinalize(this);
    }
}
