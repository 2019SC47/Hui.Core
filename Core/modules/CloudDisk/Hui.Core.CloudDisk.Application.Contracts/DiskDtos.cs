using Hui.Core.Paging;

namespace Hui.Core.CloudDisk;

public sealed class DiskEntryQuery : PageRequest
{
    public Guid? ParentId { get; set; }
    public string? Keyword { get; set; }
    public string? EntryType { get; set; }
}

public sealed class DiskRecycleQuery : PageRequest
{
}

public sealed class DiskShareQuery : PageRequest
{
}

public sealed class DiskEntryDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string EntryType { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long? FileSize { get; set; }
    public string? FileHash { get; set; }
    public string? ContentUrl { get; set; }
    public long DownloadCount { get; set; }
    public DateTime? DeletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class CreateDiskFolderInput
{
    public Guid? ParentId { get; set; }
    public string Name { get; set; } = string.Empty;
}

public sealed class RegisterDiskFileInput
{
    public Guid? ParentId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long FileSize { get; set; }
    public string? FileHash { get; set; }
    public string FtpServerCode { get; set; } = string.Empty;
    public string FtpPath { get; set; } = string.Empty;
    public string StoredName { get; set; } = string.Empty;
}

public sealed class RenameDiskEntryInput
{
    public string Name { get; set; } = string.Empty;
}

public sealed class MoveDiskEntryInput
{
    public Guid? ParentId { get; set; }
}

public sealed class DiskUsageDto
{
    public long FileCount { get; set; }
    public long TotalBytes { get; set; }
    public long QuotaBytes { get; set; }
    public long RemainingBytes { get; set; }
}

public sealed class CreateDiskShareInput
{
    public Guid EntryId { get; set; }
    public int? ExpireHours { get; set; }
}

public sealed class DiskShareDto
{
    public Guid Id { get; set; }
    public Guid EntryId { get; set; }
    public string EntryName { get; set; } = string.Empty;
    public string EntryType { get; set; } = string.Empty;
    public long AccessCount { get; set; }
    public string Token { get; set; } = string.Empty;
    public string ShareUrl { get; set; } = string.Empty;
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class PublicDiskShareDto
{
    public string Token { get; set; } = string.Empty;
    public DiskEntryDto Root { get; set; } = new();
    public List<DiskEntryDto> Entries { get; set; } = [];
    public DateTime? ExpiresAt { get; set; }
}
