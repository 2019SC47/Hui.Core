using Hui.Core.Workflow;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaRequestWorkflowBridge(
    IWorkflowService workflowService,
    OaRequestWorkflowV2Binding binding) : ITransientDependency
{
    public async Task<Guid> StartAsync(string bizType, Guid bizId, Guid userId)
    {
        var context = new WorkflowBusinessContext
        {
            BizType = bizType,
            BizId = bizId.ToString(),
            UserId = userId
        };
        var start = await binding.GetStartContextAsync(context);

        // W2 Runtime 尚未开放前只在这里保留 V1 兼容入口；OA 业务服务不再直接依赖 ModelCode。
        return await workflowService.StartAsync(new StartWorkflowInput
        {
            ModelCode = ResolveLegacyModelCode(bizType),
            BizType = bizType,
            BizId = bizId.ToString(),
            Title = start.Title,
            Variables = start.Variables
        }, userId);
    }

    public Task CancelAsync(Guid workflowInstanceId, Guid userId) =>
        workflowService.CancelAsync(workflowInstanceId, userId);

    private static string ResolveLegacyModelCode(string bizType) => bizType switch
    {
        OaWorkflowBizTypes.Leave => OaWorkflowModelCodes.Leave,
        OaWorkflowBizTypes.Trip => OaWorkflowModelCodes.Trip,
        OaWorkflowBizTypes.Expense => OaWorkflowModelCodes.Expense,
        _ => throw new UserFriendlyException("OA Workflow 不支持该业务类型。")
    };
}
