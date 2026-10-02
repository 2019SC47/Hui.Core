using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa/projects")]
public class OaCollaborationController(OaCollaborationService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaProjectDto>>> GetProjectsAsync([FromQuery] OaProjectQuery input) =>
        SuccessAsync(service.GetProjectsAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaProjectDto>>> GetProjectAsync(Guid id)
    {
        var item = await service.GetProjectAsync(GetOrgId(), GetUserId(), id);
        return SuccessOrNotFound(item);
    }

    [HttpPost]
    public Task<ApiResponse<Guid>> CreateProjectAsync(CreateOaProjectInput input) =>
        SuccessAsync(service.CreateProjectAsync(GetOrgId(), GetUserId(), input));

    [HttpPut("{id:guid}/members")]
    public Task<ApiResponse<object?>> UpdateProjectMembersAsync(Guid id, UpdateOaProjectMembersInput input) =>
        SuccessAsync(service.UpdateProjectMembersAsync(GetOrgId(), GetUserId(), id, input));

    [HttpGet("{projectId:guid}/tasks")]
    public Task<ApiResponse<PageResult<OaTaskDto>>> GetTasksAsync(Guid projectId, [FromQuery] OaTaskQuery input) =>
        SuccessAsync(service.GetTasksAsync(GetOrgId(), GetUserId(), projectId, input));

    [HttpPost("{projectId:guid}/tasks")]
    public Task<ApiResponse<Guid>> CreateTaskAsync(Guid projectId, CreateOaTaskInput input) =>
        SuccessAsync(service.CreateTaskAsync(GetOrgId(), GetUserId(), projectId, input));

    [HttpPut("{projectId:guid}/tasks/{id:guid}")]
    public Task<ApiResponse<object?>> UpdateTaskAsync(Guid projectId, Guid id, UpdateOaTaskInput input) =>
        SuccessAsync(service.UpdateTaskAsync(GetOrgId(), GetUserId(), projectId, id, input));

    [HttpPost("{projectId:guid}/tasks/{id:guid}/complete")]
    public Task<ApiResponse<object?>> CompleteTaskAsync(Guid projectId, Guid id, CompleteOaTaskInput input) =>
        SuccessAsync(service.CompleteTaskAsync(GetOrgId(), GetUserId(), projectId, id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }

    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
        ? id
        : throw new UnauthorizedAccessException();
}
