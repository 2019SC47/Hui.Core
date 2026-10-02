using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class WorkflowApiClient(HttpClient http)
{
    /// <summary>我的待办。</summary>
    public async Task<PagedResult<WorkflowTaskDto>> GetMyPendingAsync(int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync(
            $"api/v1/workflow/tasks/my-pending?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<WorkflowTaskDto>>(response, cancellationToken);
    }

    /// <summary>流程实例概况。</summary>
    public async Task<WorkflowInstanceViewDto> GetInstanceAsync(Guid instanceId, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/workflow/instances/{instanceId}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<WorkflowInstanceViewDto>(response, cancellationToken);
    }

    /// <summary>流程流转记录。</summary>
    public async Task<List<WorkflowTimelineItemDto>> GetTimelineAsync(Guid instanceId, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/workflow/instances/{instanceId}/timeline", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<WorkflowTimelineItemDto>>(response, cancellationToken);
    }

    /// <summary>通过待办。</summary>
    public async Task ApproveAsync(Guid taskId, string? comment, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync(
            $"api/v1/workflow/tasks/{taskId}/approve", new { comment }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    /// <summary>驳回待办。</summary>
    public async Task RejectAsync(Guid taskId, string? comment, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync(
            $"api/v1/workflow/tasks/{taskId}/reject", new { comment }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}
