using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowDesignerMetadataService(
    IEnumerable<IWorkflowBusinessContractProvider> businessContractProviders,
    IEnumerable<IWorkflowDataSourceProvider> dataSourceProviders) : ITransientDependency
{
    private readonly IReadOnlyList<IWorkflowBusinessContractProvider> _businessContractProviders = businessContractProviders.ToList();
    private readonly IReadOnlyList<IWorkflowDataSourceProvider> _dataSourceProviders = dataSourceProviders.ToList();

    public WorkflowDesignerMetadataDto GetMetadata()
    {
        var dataSources = _dataSourceProviders
            .SelectMany(x => x.GetDefinitions())
            .GroupBy(x => x.Code, StringComparer.OrdinalIgnoreCase)
            .Select(x => x.First())
            .OrderBy(x => x.Code, StringComparer.OrdinalIgnoreCase)
            .ToList();

        return new WorkflowDesignerMetadataDto
        {
            DataTypes = WorkflowDataTypes.All,
            Controls = WorkflowFormControlTypes.All,
            UiLayoutTypes = WorkflowUiLayoutTypes.All.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            RuleOperators = WorkflowRuleOperators.All.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            RuleReferencePrefixes = WorkflowRuleReferencePrefixes.All,
            RuleActionTypes = WorkflowFormRuleActionTypes.All.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            ValueExpressionTypes =
            [
                WorkflowValueExpressionTypes.Literal,
                WorkflowValueExpressionTypes.Ref,
                WorkflowValueExpressionTypes.Binary,
                WorkflowValueExpressionTypes.Function
            ],
            ValueBinaryOperators = WorkflowValueBinaryOperators.All.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            ValueFunctions = WorkflowValueFunctions.All.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            DataSources = dataSources
        };
    }

    public WorkflowBusinessContract GetBusinessContract(string bizType)
    {
        var normalized = bizType.Trim().ToLowerInvariant();
        var provider = _businessContractProviders.FirstOrDefault(x => x.CanHandle(normalized));
        if (provider == null) throw new UserFriendlyException($"业务类型 {normalized} 尚未注册 Workflow Business Contract。");
        var contract = provider.GetContract(normalized);
        ValidateBusinessContract(contract, normalized);
        return contract;
    }

    public async Task<IReadOnlyList<WorkflowDataSourceItem>> QueryDataSourceAsync(
        string code,
        WorkflowDataSourceQuery input,
        WorkflowDataSourceContext context,
        CancellationToken cancellationToken = default)
    {
        var normalized = code.Trim().ToLowerInvariant();
        var provider = _dataSourceProviders.FirstOrDefault(x => x.CanHandle(normalized));
        if (provider == null) throw new UserFriendlyException($"数据源 {normalized} 未注册。");
        input.PageIndex = Math.Max(1, input.PageIndex);
        input.PageSize = Math.Clamp(input.PageSize, 1, 200);
        return await provider.QueryAsync(normalized, input, context, cancellationToken);
    }

    private static void ValidateBusinessContract(WorkflowBusinessContract contract, string expectedBizType)
    {
        if (!contract.BizType.Equals(expectedBizType, StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException("Workflow Business Contract 返回了错误的 bizType。");
        if (string.IsNullOrWhiteSpace(contract.ContractVersion))
            throw new UserFriendlyException("Workflow Business Contract 缺少 contractVersion。");

        EnsureUnique(contract.Fields.Select(x => x.Key), "业务字段 key");
        EnsureUnique(contract.Variables.Select(x => x.Key), "业务变量 key");
        EnsureUnique(contract.Actions.Select(x => x.Code), "业务动作 code");
        EnsureUnique(contract.SummaryFields.Select(x => x.Key), "摘要字段 key");
    }

    private static void EnsureUnique(IEnumerable<string> values, string name)
    {
        var list = values.Select(x => x?.Trim()).Where(x => !string.IsNullOrWhiteSpace(x)).ToList();
        if (list.Count != list.Distinct(StringComparer.OrdinalIgnoreCase).Count())
            throw new UserFriendlyException($"{name} 存在重复值。");
    }
}

