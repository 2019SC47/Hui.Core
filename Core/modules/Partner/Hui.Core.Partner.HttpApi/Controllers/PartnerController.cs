using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Users;

namespace Hui.Core.Partner.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/partner")]
public class PartnerController(IPartnerService partnerService) : BaseApiController
{
    [HttpGet("supplier/purchase-orders")]
    public Task<ApiResponse<PageResult<PartnerPurchaseOrderListDto>>> GetPurchaseOrdersAsync([FromQuery] PartnerPurchaseOrderQueryInput input) =>
        SuccessAsync(partnerService.GetPurchaseOrdersAsync(CurrentUser.GetId(), GetCompanyId(), input));

    [HttpGet("supplier/purchase-orders/{id:guid}")]
    public Task<ApiResponse<PartnerPurchaseOrderDetailDto>> GetPurchaseOrderDetailAsync(Guid id) =>
        SuccessAsync(partnerService.GetPurchaseOrderDetailAsync(CurrentUser.GetId(), GetCompanyId(), id));

    [HttpGet("me/companies")]
    public Task<ApiResponse<List<MyCompanyDto>>> GetMyCompaniesAsync() =>
        SuccessAsync(partnerService.GetMyCompaniesAsync(CurrentUser.GetId()));

    [HttpGet("context")]
    public Task<ApiResponse<PartnerContextDto>> GetContextAsync() =>
        SuccessAsync(partnerService.GetContextAsync(CurrentUser.GetId(), GetCompanyId()));

    [HttpGet("company")]
    public Task<ApiResponse<PartnerCompanyDto>> GetCompanyAsync() =>
        SuccessAsync(partnerService.GetCompanyAsync(CurrentUser.GetId(), GetCompanyId()));

    [HttpPut("company")]
    public async Task<ApiResponse<object?>> UpdateCompanyAsync([FromBody] UpdatePartnerCompanyInput input)
    {
        await partnerService.UpdateCompanyAsync(CurrentUser.GetId(), GetCompanyId(), input);
        return Success();
    }

    [HttpGet("members")]
    public Task<ApiResponse<List<PartnerMemberDto>>> GetMembersAsync() =>
        SuccessAsync(partnerService.GetMembersAsync(CurrentUser.GetId(), GetCompanyId()));

    [HttpPost("invitations")]
    public Task<ApiResponse<PartnerInvitationResultDto>> CreateInvitationAsync([FromBody] CreateMemberInvitationInput input) =>
        SuccessAsync(partnerService.CreateInvitationAsync(CurrentUser.GetId(), GetCompanyId(), input));

    [HttpPost("invitations/{id:guid}/revoke")]
    public async Task<ApiResponse<object?>> RevokeInvitationAsync(Guid id)
    {
        await partnerService.RevokeInvitationAsync(CurrentUser.GetId(), GetCompanyId(), id);
        return Success();
    }

    [HttpPost("invitations/{token}/accept")]
    public async Task<ApiResponse<object>> AcceptInvitationAsync(string token)
    {
        var companyId = await partnerService.AcceptInvitationAsync(CurrentUser.GetId(), token);
        return Success((object)new { companyId });
    }

    [HttpPut("members/{memberId:guid}/roles")]
    public async Task<ApiResponse<object?>> UpdateMemberRolesAsync(Guid memberId, [FromBody] UpdateMemberRolesInput input)
    {
        await partnerService.UpdateMemberRolesAsync(CurrentUser.GetId(), GetCompanyId(), memberId, input);
        return Success();
    }

    [HttpPost("members/{memberId:guid}/disable")]
    public async Task<ApiResponse<object?>> DisableMemberAsync(Guid memberId)
    {
        await partnerService.DisableMemberAsync(CurrentUser.GetId(), GetCompanyId(), memberId);
        return Success();
    }

    [HttpGet("supplier/rfqs")]
    public Task<ApiResponse<List<PartnerRfqListDto>>> GetRfqsAsync() =>
        SuccessAsync(partnerService.GetRfqsAsync(CurrentUser.GetId(), GetCompanyId()));

    [HttpGet("supplier/rfqs/{inquiryId:guid}")]
    public Task<ApiResponse<PartnerRfqDetailDto>> GetRfqDetailAsync(Guid inquiryId) =>
        SuccessAsync(partnerService.GetRfqDetailAsync(CurrentUser.GetId(), GetCompanyId(), inquiryId));

    [HttpPost("supplier/rfqs/{inquiryId:guid}/decline")]
    public async Task<ApiResponse<object?>> DeclineRfqAsync(Guid inquiryId, [FromBody] PartnerDeclineRfqInput input)
    {
        await partnerService.DeclineRfqAsync(CurrentUser.GetId(), GetCompanyId(), inquiryId, input);
        return Success();
    }

    [HttpPost("supplier/rfqs/{inquiryId:guid}/quotation/draft")]
    public Task<ApiResponse<PartnerQuotationDto>> SaveQuotationDraftAsync(Guid inquiryId, [FromBody] PartnerSaveQuotationInput input) =>
        SuccessAsync(partnerService.SaveQuotationDraftAsync(CurrentUser.GetId(), GetCompanyId(), inquiryId, input));

    [HttpPost("supplier/rfqs/{inquiryId:guid}/quotation/submit")]
    public Task<ApiResponse<PartnerQuotationDto>> SubmitQuotationAsync(Guid inquiryId, [FromBody] PartnerSubmitQuotationInput input) =>
        SuccessAsync(partnerService.SubmitQuotationAsync(CurrentUser.GetId(), GetCompanyId(), inquiryId, input));

    private Guid GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Partner-Company-Id", out var values) &&
            Guid.TryParse(values.FirstOrDefault(), out var companyId))
        {
            return companyId;
        }

        throw new UserFriendlyException("缺少必要的企业上下文请求头 X-Partner-Company-Id。");
    }
}
