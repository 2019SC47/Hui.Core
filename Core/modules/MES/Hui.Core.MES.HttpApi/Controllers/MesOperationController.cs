using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.MES.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/mes/mobile/operation-tasks")]
public class MesOperationController(IMesOperationService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<MesOperationTaskDto>>> GetListAsync([FromQuery] MesOperationQuery input) =>
        SuccessAsync(service.GetMyTasksAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<MesOperationTaskDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetMyTaskAsync(GetOrgId(), GetUserId(), id));

    [HttpPut("{id:guid}/report-draft")]
    public Task<ApiResponse<MesReportResult>> SaveReportAsync(Guid id, SaveMesReportInput input) =>
        SuccessAsync(service.SaveReportAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
