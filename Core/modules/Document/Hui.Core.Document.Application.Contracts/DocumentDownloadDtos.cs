using Hui.Core.Paging;

namespace Hui.Core.Document;

public static class DocumentDownloadErrorCodes
{
    public const string SourceForbidden = "source_forbidden";
    public const string SourceNotFile = "source_not_file";
    public const string SourceUnsupported = "source_unsupported";
    public const string SourceUnavailable = "source_unavailable";
    public const string RetryNotAllowed = "retry_not_allowed";
    public const string CancelNotAllowed = "cancel_not_allowed";
    public const string TicketExpired = "ticket_expired";
    public const string TicketInvalid = "ticket_invalid";
    public const string TaskNotFound = "task_not_found";
    public const string StatusInvalid = "status_invalid";
    public const string NameInvalid = "name_invalid";
}

public sealed class DocumentDownloadException : Exception
{
    public DocumentDownloadException(string message, string errorCode, bool retryable) : base(message)
    {
        ErrorCode = errorCode;
        Retryable = retryable;
    }

    public string ErrorCode { get; }
    public bool Retryable { get; }
}

public sealed class DocumentDownloadErrorData
{
    public string ErrorCode { get; set; } = string.Empty;
    public bool Retryable { get; set; }
}

public sealed class CreateDocumentDownloadInput
{
    public string? SourceType { get; set; }
    public Guid SourceId { get; set; }
    public string? DisplayName { get; set; }
}

public sealed class DocumentDownloadQuery : PageRequest
{
    public string? Status { get; set; }
}

public sealed class DocumentDownloadTaskDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Mode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ItemCount { get; set; }
    public long TotalSize { get; set; }
    public long PreparedSize { get; set; }
    public string? ErrorCode { get; set; }
    public string? ErrorMessage { get; set; }
    public bool Retryable { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class DocumentDownloadItemDto
{
    public string DisplayName { get; set; } = string.Empty;
    public long Size { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ErrorCode { get; set; }
    public string? ErrorMessage { get; set; }
    public bool Retryable { get; set; }
}

public sealed class DocumentDownloadEventDto
{
    public string EventType { get; set; } = string.Empty;
    public string? Message { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class DocumentDownloadTaskDetailDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Mode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ItemCount { get; set; }
    public long TotalSize { get; set; }
    public long PreparedSize { get; set; }
    public string? ErrorCode { get; set; }
    public string? ErrorMessage { get; set; }
    public bool Retryable { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<DocumentDownloadItemDto> Items { get; set; } = [];
    public List<DocumentDownloadEventDto> Events { get; set; } = [];
}

public sealed class DocumentDownloadCommandResult
{
    public DocumentDownloadTaskDto Task { get; set; } = new();
    public bool Replayed { get; set; }
}

public sealed class DocumentDownloadTicketDto
{
    public string Ticket { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
}

public sealed class DocumentDownloadContentGrant
{
    public Guid SourceId { get; set; }
    public Guid TicketId { get; set; }
}
