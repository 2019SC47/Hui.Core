namespace Hui.Core.CloudDisk;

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
}
