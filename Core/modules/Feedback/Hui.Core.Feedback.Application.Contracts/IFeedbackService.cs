using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.Feedback;

public interface IFeedbackService : IApplicationService
{
    Task<Guid> CreateAsync(Guid userId, CreateFeedbackInput input);
    Task<PageResult<FeedbackListDto>> GetMyListAsync(Guid userId, FeedbackQueryInput input);
    Task<PageResult<FeedbackBoardItemDto>> GetBoardAsync(FeedbackBoardQueryInput input, Guid? currentUserId);
    Task<FeedbackBoardDetailDto> GetBoardDetailAsync(Guid id, Guid? currentUserId);
    Task PublishAsync(Guid id, Guid userId);
    Task UnpublishAsync(Guid id, Guid userId);
    Task VoteAsync(Guid id, Guid userId);
    Task UnvoteAsync(Guid id, Guid userId);
    Task<FeedbackDetailDto> GetDetailAsync(Guid id, Guid userId);
    Task AddSupplementAsync(Guid id, Guid userId, SupplementFeedbackInput input);
    Task<bool> CanAccessAttachmentAsync(Guid fileId, Guid userId);
    Task<(Stream Stream, string ContentType, string FileName)> GetAttachmentStreamAsync(Guid feedbackId, Guid fileId, Guid userId);
}
