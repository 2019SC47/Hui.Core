using Hui.Core.Paging;

namespace Hui.Core.SRM.Admin;

public interface ISrmAdminService
{
    Task<PageResult<SrmQualificationDto>> GetQualificationsAsync(Guid orgId, SrmQualificationQuery input);
    Task<SrmQualificationDetailDto?> GetQualificationAsync(Guid orgId, Guid id);
    Task<SrmQualificationCommandResult> SaveQualificationAsync(Guid orgId, Guid userId, SaveQualificationInput input);
    Task<PageResult<SrmReviewDraftDto>> GetReviewDraftsAsync(Guid orgId, SrmReviewDraftQuery input);
    Task<SrmReviewDraftDto?> GetReviewDraftAsync(Guid orgId, Guid id);
    Task<SrmReviewDraftDto> SaveReviewDraftAsync(Guid orgId, Guid userId, SaveReviewDraftInput input);
    Task<List<SrmSupplierOptionDto>> GetSupplierOptionsAsync(Guid orgId, string? keyword);
}
