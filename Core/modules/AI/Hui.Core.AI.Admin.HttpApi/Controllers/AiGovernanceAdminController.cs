using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.AI.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v2/admin/ai")]
public sealed class AiGovernanceAdminController(
    AiGovernanceService service, AiAssistantGrantAdminService grants, AiAssistantPreviewService preview) : BaseApiController
{
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
        ? id : throw new Volo.Abp.UserFriendlyException("请重新登录。");

    [HttpGet("providers"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiProviderDto>>> GetProvidersAsync() => SuccessAsync(service.GetProvidersAsync());

    [HttpPost("providers"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiProviderDto>> CreateProviderAsync(SaveAiProviderInput input) => SuccessAsync(service.CreateProviderAsync(input));

    [HttpPut("providers/{id:guid}"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiProviderDto>> UpdateProviderAsync(Guid id, SaveAiProviderInput input) => SuccessAsync(service.UpdateProviderAsync(id, input));

    [HttpPost("providers/{id:guid}:test"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiProviderTestResultDto>> TestProviderAsync(Guid id, CancellationToken cancellationToken) =>
        SuccessAsync(service.TestProviderAsync(id, cancellationToken));


    [HttpGet("models"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiModelAdminDto>>> GetModelsAsync() => SuccessAsync(service.GetModelsAsync());

    [HttpPost("models"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiModelAdminDto>> CreateModelAsync(SaveAiModelInput input) => SuccessAsync(service.CreateModelAsync(input));

    [HttpPut("models/{id:guid}"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiModelAdminDto>> UpdateModelAsync(Guid id, SaveAiModelInput input) => SuccessAsync(service.UpdateModelAsync(id, input));

    [HttpGet("model-routes"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiModelRouteDto>>> GetRoutesAsync() => SuccessAsync(service.GetRoutesAsync());

    [HttpPost("model-routes"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiModelRouteDto>> CreateRouteAsync(SaveAiModelRouteInput input) => SuccessAsync(service.CreateRouteAsync(input));

    [HttpPut("model-routes/{id:guid}"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiModelRouteDto>> UpdateRouteAsync(Guid id, SaveAiModelRouteInput input) => SuccessAsync(service.UpdateRouteAsync(id, input));

    [HttpGet("prompts"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiPromptDto>>> GetPromptsAsync() => SuccessAsync(service.GetPromptsAsync());

    [HttpPost("prompts"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiPromptDto>> CreatePromptAsync(SaveAiPromptInput input) => SuccessAsync(service.CreatePromptAsync(input));

    [HttpPut("prompts/{id:guid}"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiPromptDto>> UpdatePromptAsync(Guid id, SaveAiPromptInput input) => SuccessAsync(service.UpdatePromptAsync(id, input));

    [HttpGet("prompts/{promptId:guid}/versions"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiPromptVersionDto>>> GetPromptVersionsAsync(Guid promptId) => SuccessAsync(service.GetPromptVersionsAsync(promptId));

    [HttpPost("prompts/{promptId:guid}/versions"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiPromptVersionDto>> CreatePromptVersionAsync(Guid promptId, CreateAiPromptVersionInput input) =>
        SuccessAsync(service.CreatePromptVersionAsync(promptId, input, GetUserId()));

    [HttpPost("prompts/{promptId:guid}/versions/{versionId:guid}:publish"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiPromptVersionDto>> PublishPromptVersionAsync(Guid promptId, Guid versionId) =>
        SuccessAsync(service.PublishPromptVersionAsync(promptId, versionId, GetUserId()));

    [HttpGet("assistants"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiAssistantDto>>> GetAssistantsAsync() => SuccessAsync(service.GetAssistantsAsync());

    [HttpPost("assistants"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiAssistantDto>> CreateAssistantAsync(SaveAiAssistantInput input) => SuccessAsync(service.CreateAssistantAsync(input));

    [HttpPut("assistants/{id:guid}"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiAssistantDto>> UpdateAssistantAsync(Guid id, SaveAiAssistantInput input) => SuccessAsync(service.UpdateAssistantAsync(id, input));

    [HttpGet("assistants/{id:guid}/grants"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<List<AiAssistantGrantDto>>> GetAssistantGrantsAsync(Guid id) => SuccessAsync(grants.GetAsync(id));

    [HttpGet("assistant-grant-options"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiAssistantGrantOptionsDto>> GetAssistantGrantOptionsAsync() =>
        SuccessAsync(grants.GetOptionsAsync());

    [HttpPut("assistants/{id:guid}/grants"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<object?>> SaveAssistantGrantsAsync(Guid id, SaveAiAssistantGrantsInput input) =>
        SuccessAsync(grants.SaveAsync(id, input));

    [HttpPost("assistants/{id:guid}:preview"), AlternativePermission(AiGovernanceConstants.ManagePermission)]
    public Task<ApiResponse<AiChatResultDto>> PreviewAssistantAsync(Guid id, PreviewAiAssistantInput input, CancellationToken cancellationToken) =>
        SuccessAsync(preview.PreviewAsync(id, GetUserId(), GetOrgId(), input, cancellationToken));

    [HttpGet("usage"), AlternativePermission(AiGovernanceConstants.UsagePermission)]
    public Task<ApiResponse<PageResult<AiUsageDto>>> GetUsageAsync([FromQuery] AiUsageQuery input) => SuccessAsync(service.GetUsageAsync(input));

    [HttpGet("audit"), AlternativePermission(AiGovernanceConstants.UsagePermission)]
    public Task<ApiResponse<PageResult<AiAuditDto>>> GetAuditAsync([FromQuery] AiAuditQuery input) => SuccessAsync(service.GetAuditAsync(input));

    private Guid? GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) ? id : null;
}
