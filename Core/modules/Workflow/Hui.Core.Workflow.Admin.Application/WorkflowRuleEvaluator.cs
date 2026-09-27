using System.Text.Json;
using System.Text.Json.Nodes;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowRuleEvaluator : ITransientDependency
{
    public bool Evaluate(JsonNode rule, JsonElement context) => WorkflowRuleRuntimeEvaluator.Evaluate(rule, context);
}

