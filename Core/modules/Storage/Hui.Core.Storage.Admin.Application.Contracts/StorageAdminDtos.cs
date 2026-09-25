using Hui.Core.Paging;

namespace Hui.Core.Storage.Admin;

public sealed class FileStorageQuery : PageRequest
{
    public string? FtpServerCode { get; set; }
    public string? Keyword { get; set; }
}
