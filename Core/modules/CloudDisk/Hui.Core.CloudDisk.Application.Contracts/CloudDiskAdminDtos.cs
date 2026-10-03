using Hui.Core.Paging;

namespace Hui.Core.CloudDisk;

public sealed class CloudDiskAdminFileQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? UserId { get; set; }
    public string? Extension { get; set; }
    public long? MinSizeBytes { get; set; }
    public bool IncludeDeleted { get; set; }
}

public sealed class CloudDiskAdminFileDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string UserAccount { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string Extension { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long DownloadCount { get; set; }
    public int ShareCount { get; set; }
    public bool IsPublic { get; set; }
    public DateTime? DeletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class CloudDiskAdminShareQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? UserId { get; set; }
    public bool? IsExpired { get; set; }
}

public sealed class CloudDiskAdminShareDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string UserAccount { get; set; } = string.Empty;
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string EntryType { get; set; } = string.Empty;
    public string Token { get; set; } = string.Empty;
    public DateTime? ExpireAt { get; set; }
    public long AccessCount { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class SetCloudDiskUserQuotaInput
{
    public long TotalQuotaBytes { get; set; }
    public string? Remark { get; set; }
}

public sealed class CloudDiskUserQuotaDto
{
    public Guid UserId { get; set; }
    public long TotalQuotaBytes { get; set; }
    public long UsedBytes { get; set; }
    public long RemainingBytes { get; set; }
    public bool IsOverride { get; set; }
    public string? Remark { get; set; }
}
