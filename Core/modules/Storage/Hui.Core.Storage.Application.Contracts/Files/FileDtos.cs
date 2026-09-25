namespace Hui.Core.Storage.Files;

public sealed class FileStorageDto
{
    public Guid Id { get; set; }
    public string OriginalName { get; set; } = string.Empty;
    public string StoredName { get; set; } = string.Empty;
    public string? Extension { get; set; }
    public string? ContentType { get; set; }
    public long FileSize { get; set; }
    public string? FileHash { get; set; }
    public string FtpServerCode { get; set; } = string.Empty;
    public string FtpPath { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
    public string ContentUrl { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class FileRelationDto
{
    public Guid Id { get; set; }
    public Guid FileId { get; set; }
    public string BizType { get; set; } = string.Empty;
    public Guid BizId { get; set; }
    public Guid? BizSubId { get; set; }
    public string? DisplayName { get; set; }
    public int Sort { get; set; }
    public FileStorageDto? File { get; set; }
}

public sealed class RegisterPhysicalFileInput
{
    public string OriginalName { get; set; } = string.Empty;
    public string StoredName { get; set; } = string.Empty;
    public string? Extension { get; set; }
    public string? ContentType { get; set; }
    public long FileSize { get; set; }
    public string? FileHash { get; set; }
    public string FtpServerCode { get; set; } = string.Empty;
    public string FtpPath { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
}

public sealed class AttachFileInput
{
    public Guid FileId { get; set; }
    public string BizType { get; set; } = string.Empty;
    public Guid BizId { get; set; }
    public Guid? BizSubId { get; set; }
    public string? DisplayName { get; set; }
    public int Sort { get; set; }
}
