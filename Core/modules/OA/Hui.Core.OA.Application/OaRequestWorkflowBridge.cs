using Hui.Core.Workflow;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaRequestWorkflowBridge(
    IWorkflowService workflowService,
    IWorkflowRuntime workflowRuntime,
    OaRequestWorkflowV2Binding binding) : ITransientDependency
{
    public async Task<Guid> StartAsync(
        string bizType,
        Guid bizId,
        Guid userId,
        Guid? organizationId = null,
        Guid? commandId = null)
    {
        var context = new WorkflowBusinessContext
        {
            BizType = bizType,
            BizId = bizId.ToString(),
            UserId = userId,
            OrganizationId = organizationId
        };
        if (binding.CanHandle(bizType)) await binding.ValidateBeforeStartAsync(context);
        var result = await workflowRuntime.StartBusinessAsync(new StartWorkflowBusinessInput
        {
            BizType = bizType,
            BizId = bizId.ToString(),
            StarterId = userId,
            OrganizationId = organizationId,
            CommandId = commandId ?? Guid.NewGuid()
        });
        return result.InstanceId;
    }

    public Task CancelAsync(Guid workflowInstanceId, Guid userId) =>
        workflowService.CancelAsync(workflowInstanceId, userId);

}
