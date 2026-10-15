using System.Text.Json;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

public sealed class AiToolRuntime(IEnumerable<IAiTool> tools, IAiToolAuditRecorder? audit = null)
    : IAiToolRuntime, ITransientDependency
{
    private const int MaxArgumentsCharacters = 8_000;
    private const int MaxResultCharacters = 24_000;
    private static readonly TimeSpan ToolTimeout = TimeSpan.FromSeconds(15);
    private readonly IReadOnlyDictionary<string, IAiTool> toolMap = BuildMap(tools);

    public IReadOnlyList<AiToolDescriptor> GetDescriptors() =>
        toolMap.Values.Select(x => x.Descriptor).OrderBy(x => x.Code, StringComparer.Ordinal).ToList();

    public async Task<AiToolResult> ExecuteAsync(
        string toolCode,
        AiToolContext context,
        string argumentsJson,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (string.IsNullOrWhiteSpace(toolCode) || toolCode.Length > 128)
            throw new UserFriendlyException("AI Tool 编码无效。");
        if (!toolMap.TryGetValue(toolCode, out var tool))
            throw new UserFriendlyException("AI Tool 未注册或不可用。");

        var descriptor = tool.Descriptor;
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(ToolTimeout);
        try
        {
            ValidateInvocation(descriptor, context, argumentsJson);
            var result = await tool.ExecuteAsync(context, argumentsJson, timeout.Token).WaitAsync(timeout.Token);
            timeout.Token.ThrowIfCancellationRequested();
            ValidateResult(descriptor, context, result);
            if (audit != null)
                await audit.RecordAsync(context, descriptor, "tool.execute", result, true, null);
            return result;
        }
        catch (OperationCanceledException) when (timeout.IsCancellationRequested && !cancellationToken.IsCancellationRequested)
        {
            if (audit != null)
                await audit.RecordAsync(context, descriptor, "tool.execute", null, false, "timeout");
            throw new UserFriendlyException("AI Tool 执行超时，请重试。");
        }
        catch (OperationCanceledException)
        {
            if (audit != null)
                await audit.RecordAsync(context, descriptor, "tool.execute", null, false, "canceled");
            throw;
        }
        catch
        {
            if (audit != null)
                await audit.RecordAsync(context, descriptor, "tool.execute", null, false, "tool_failed");
            throw;
        }
    }

    public async Task<bool> IsResultCurrentAsync(
        string toolCode,
        AiToolContext context,
        string argumentsJson,
        AiToolResult previousResult,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!toolMap.TryGetValue(toolCode, out var tool))
            throw new UserFriendlyException("AI Tool 未注册或不可用。");

        var descriptor = tool.Descriptor;
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(ToolTimeout);
        try
        {
            ValidateInvocation(descriptor, context, argumentsJson);
            if (!string.Equals(previousResult.SourceId, toolCode, StringComparison.Ordinal))
                throw new UserFriendlyException("AI Tool 复验来源无效。");

            var current = await tool.IsResultCurrentAsync(
                context, argumentsJson, previousResult, timeout.Token).WaitAsync(timeout.Token);
            timeout.Token.ThrowIfCancellationRequested();
            if (audit != null)
                await audit.RecordAsync(
                    context, descriptor, "tool.revalidate", previousResult,
                    current, current ? null : "stale_source");
            return current;
        }
        catch (OperationCanceledException) when (timeout.IsCancellationRequested && !cancellationToken.IsCancellationRequested)
        {
            if (audit != null)
                await audit.RecordAsync(
                    context, descriptor, "tool.revalidate", previousResult, false, "timeout");
            throw new UserFriendlyException("AI Tool 复验超时，请重试。");
        }
        catch (OperationCanceledException)
        {
            if (audit != null)
                await audit.RecordAsync(
                    context, descriptor, "tool.revalidate", previousResult, false, "canceled");
            throw;
        }
        catch
        {
            if (audit != null)
                await audit.RecordAsync(
                    context, descriptor, "tool.revalidate", previousResult, false, "tool_revalidate_failed");
            throw;
        }
    }

    private static void ValidateInvocation(
        AiToolDescriptor descriptor,
        AiToolContext context,
        string argumentsJson)
    {
        ValidateDescriptor(descriptor);
        if (string.IsNullOrWhiteSpace(argumentsJson) || argumentsJson.Length > MaxArgumentsCharacters)
            throw new UserFriendlyException("AI Tool 参数为空或超出限制。");
        try
        {
            using var document = JsonDocument.Parse(argumentsJson);
            if (document.RootElement.ValueKind != JsonValueKind.Object)
                throw new UserFriendlyException("AI Tool 参数必须是 JSON 对象。");
        }
        catch (JsonException)
        {
            throw new UserFriendlyException("AI Tool 参数不是有效的 JSON。");
        }
        if (!AiGovernanceConstants.IsDataLevel(context.MaxDataLevel))
            throw new UserFriendlyException("AI Tool 执行上下文的数据等级无效。");
        if (!descriptor.IsReadOnly)
            throw new UserFriendlyException("当前阶段只允许只读 AI Tool。");
        if (Rank(descriptor.DataLevel) > Rank(context.MaxDataLevel))
            throw new UserFriendlyException("当前 Assistant 不允许执行该数据等级的 Tool。");
    }

    private static void ValidateResult(
        AiToolDescriptor descriptor,
        AiToolContext context,
        AiToolResult result)
    {
        if (string.IsNullOrWhiteSpace(result.PayloadJson) || result.PayloadJson.Length > MaxResultCharacters)
            throw new UserFriendlyException("AI Tool 返回结果为空或超出上下文限制。");
        if (!AiGovernanceConstants.IsDataLevel(result.DataLevel)
            || Rank(result.DataLevel) > Rank(context.MaxDataLevel))
            throw new UserFriendlyException("AI Tool 返回的数据等级超出当前 Assistant 允许范围。");
        if (!string.Equals(result.SourceId, descriptor.Code, StringComparison.Ordinal))
            throw new UserFriendlyException("AI Tool 返回来源标识无效。");
    }

    private static IReadOnlyDictionary<string, IAiTool> BuildMap(IEnumerable<IAiTool> tools)
    {
        var result = new Dictionary<string, IAiTool>(StringComparer.Ordinal);
        foreach (var tool in tools)
        {
            ValidateDescriptor(tool.Descriptor);
            if (!result.TryAdd(tool.Descriptor.Code, tool))
                throw new InvalidOperationException($"Duplicate AI Tool code: {tool.Descriptor.Code}");
        }
        return result;
    }

    private static void ValidateDescriptor(AiToolDescriptor descriptor)
    {
        if (string.IsNullOrWhiteSpace(descriptor.Code)
            || string.IsNullOrWhiteSpace(descriptor.Name)
            || string.IsNullOrWhiteSpace(descriptor.Description)
            || string.IsNullOrWhiteSpace(descriptor.JsonSchema)
            || !AiGovernanceConstants.IsDataLevel(descriptor.DataLevel))
            throw new InvalidOperationException("Invalid AI Tool descriptor.");
    }

    private static int Rank(string value) => value switch
    {
        "PUBLIC" => 0,
        "INTERNAL" => 1,
        "CONFIDENTIAL" => 2,
        "RESTRICTED" => 3,
        _ => int.MaxValue
    };
}
