using Volo.Abp.Application.Services;
using Hui.Core.Paging;

namespace Hui.Core.Partner;

public interface IPartnerService : IApplicationService
{
    Task<PageResult<PartnerPurchaseOrderListDto>> GetPurchaseOrdersAsync(Guid userId, Guid companyId, PartnerPurchaseOrderQueryInput input);

    Task<PartnerPurchaseOrderDetailDto> GetPurchaseOrderDetailAsync(Guid userId, Guid companyId, Guid orderId);

    Task<List<MyCompanyDto>> GetMyCompaniesAsync(Guid userId);

    Task<PartnerContextDto> GetContextAsync(Guid userId, Guid companyId);

    Task<PartnerCompanyDto> GetCompanyAsync(Guid userId, Guid companyId);

    Task UpdateCompanyAsync(Guid userId, Guid companyId, UpdatePartnerCompanyInput input);

    Task<List<PartnerMemberDto>> GetMembersAsync(Guid userId, Guid companyId);

    Task<PartnerInvitationResultDto> CreateInvitationAsync(Guid userId, Guid companyId, CreateMemberInvitationInput input);

    Task RevokeInvitationAsync(Guid userId, Guid companyId, Guid invitationId);

    Task<Guid> AcceptInvitationAsync(Guid userId, string token);

    Task UpdateMemberRolesAsync(Guid userId, Guid companyId, Guid memberId, UpdateMemberRolesInput input);

    Task DisableMemberAsync(Guid userId, Guid companyId, Guid memberId);

    // RFQ / 询价与报价 (SIDE-PP04)
    Task<List<PartnerRfqListDto>> GetRfqsAsync(Guid userId, Guid companyId);

    Task<PartnerRfqDetailDto> GetRfqDetailAsync(Guid userId, Guid companyId, Guid inquiryId);

    Task DeclineRfqAsync(Guid userId, Guid companyId, Guid inquiryId, PartnerDeclineRfqInput input);

    Task<PartnerQuotationDto> SaveQuotationDraftAsync(Guid userId, Guid companyId, Guid inquiryId, PartnerSaveQuotationInput input);

    Task<PartnerQuotationDto> SubmitQuotationAsync(Guid userId, Guid companyId, Guid inquiryId, PartnerSubmitQuotationInput input);
}
