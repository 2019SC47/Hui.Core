using Hui.Core.Paging;

namespace Hui.Core.Document;

public interface IDocumentDownloadService
{
    Task<DocumentDownloadCommandResult> CreateAsync(Guid userId, CreateDocumentDownloadInput input);
    Task<PageResult<DocumentDownloadTaskDto>> GetListAsync(Guid userId, DocumentDownloadQuery input);
    Task<DocumentDownloadTaskDetailDto?> GetAsync(Guid userId, Guid id);
    Task<DocumentDownloadCommandResult> CancelAsync(Guid userId, Guid id);
    Task<DocumentDownloadCommandResult> RetryAsync(Guid userId, Guid id);
    Task<DocumentDownloadTicketDto> IssueTicketAsync(Guid userId, Guid id);
    Task<DocumentDownloadContentGrant> AuthorizeContentAsync(Guid userId, Guid id, string? ticket);
    Task MarkDownloadStartedAsync(Guid userId, Guid id, Guid ticketId);
    Task FailReadAsync(Guid userId, Guid id, string errorCode, string message, bool retryable);
}
