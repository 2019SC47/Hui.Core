using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.Feedback.Admin;

public interface IFeedbackAdminService : IApplicationService
{
    Task<PageResult<FeedbackAdminListDto>> GetListAsync(FeedbackAdminQueryInput input);
    Task<FeedbackAdminDetailDto> GetDetailAsync(Guid id);
    Task AssignAsync(Guid id, Guid currentAdminUserId, AssignFeedbackInput input);
    Task ProcessAsync(Guid id, Guid currentAdminUserId, ProcessFeedbackInput input);
    Task UnpublishAsync(Guid id, Guid currentAdminUserId);
    Task<(Stream Stream, string ContentType, string FileName)> GetAttachmentStreamAsync(Guid feedbackId, Guid fileId);
}
