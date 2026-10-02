using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/school/student/award-disciplines")]
public class SchoolAwardDisciplineAdminController(SchoolAwardDisciplineAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<SchoolAwardDisciplineDto>>> GetListAsync([FromQuery] SchoolAwardDisciplineQuery input) => SuccessAsync(service.GetListAsync(input));
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<SchoolAwardDisciplineDto>>> GetAsync(Guid id, [FromQuery] Guid schoolId) => SuccessOrNotFound(await service.GetAsync(schoolId, id));
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateSchoolAwardDisciplineInput input) => SuccessAsync(service.CreateAsync(GetUserId(), input));
    [HttpPut("{id:guid}")]
    public Task<ApiResponse<object?>> UpdateAsync(Guid id, UpdateSchoolAwardDisciplineInput input) => SuccessAsync(service.UpdateAsync(id, GetUserId(), input));
    [HttpPost("{id:guid}/publish")]
    public Task<ApiResponse<SchoolAwardDisciplineCommandResult>> PublishAsync(Guid id, SchoolAwardDisciplineCommandInput input) => SuccessAsync(service.PublishAsync(id, GetUserId(), input));
    [HttpPost("{id:guid}/revoke")]
    public Task<ApiResponse<SchoolAwardDisciplineCommandResult>> RevokeAsync(Guid id, SchoolAwardDisciplineCommandInput input) => SuccessAsync(service.RevokeAsync(id, GetUserId(), input));
    [HttpPost("{id:guid}/cancel")]
    public Task<ApiResponse<SchoolAwardDisciplineCommandResult>> CancelAsync(Guid id, SchoolAwardDisciplineCommandInput input) => SuccessAsync(service.CancelAsync(id, GetUserId(), input));
    [HttpGet("{id:guid}/actions")]
    public Task<ApiResponse<PageResult<SchoolAwardDisciplineActionDto>>> GetActionsAsync(Guid id, [FromQuery] Guid schoolId, [FromQuery] PageRequest input) => SuccessAsync(service.GetActionsAsync(schoolId, id, input));
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
