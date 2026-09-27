using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa")]
public class OaAdminController(OaAdminService service) : AbpControllerBase
{
    [HttpGet("notices")]
    public Task<PageResult<OaNoticeAdminDto>> GetNoticesAsync([FromQuery] OaNoticeAdminQuery input) => service.GetNoticesAsync(input);

    [HttpGet("notices/{id:guid}")]
    public async Task<ActionResult<OaNoticeAdminDetailDto>> GetNoticeAsync(Guid id)
    {
        var item = await service.GetNoticeAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("notices/save")]
    public Task<Guid> SaveNoticeAsync(SaveOaNoticeInput input) => service.SaveNoticeAsync(input, GetUserId());

    [HttpPost("notices/{id:guid}/publish")]
    public async Task<IActionResult> PublishNoticeAsync(Guid id)
    {
        await service.PublishNoticeAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("leaves")]
    public Task<PageResult<OaLeaveAdminDto>> GetLeavesAsync([FromQuery] OaRequestAdminQuery input) =>
        service.GetLeavesAsync(input);

    [HttpGet("trips")]
    public Task<PageResult<OaTripAdminDto>> GetTripsAsync([FromQuery] OaRequestAdminQuery input) =>
        service.GetTripsAsync(input);

    [HttpGet("expenses")]
    public Task<PageResult<OaExpenseAdminDto>> GetExpensesAsync([FromQuery] OaRequestAdminQuery input) =>
        service.GetExpensesAsync(input);

    [HttpPost("notices/{id:guid}/offline")]
    public async Task<IActionResult> OfflineNoticeAsync(Guid id)
    {
        await service.OfflineNoticeAsync(id);
        return NoContent();
    }

    [HttpDelete("notices/{id:guid}")]
    public async Task<IActionResult> DeleteNoticeAsync(Guid id)
    {
        await service.DeleteNoticeAsync(id);
        return NoContent();
    }

    [HttpGet("meeting-rooms")]
    public Task<List<OaMeetingRoomAdminDto>> GetMeetingRoomsAsync() => service.GetMeetingRoomsAsync();

    [HttpPost("meeting-rooms/save")]
    public Task<Guid> SaveMeetingRoomAsync(SaveOaMeetingRoomInput input) => service.SaveMeetingRoomAsync(input);

    [HttpDelete("meeting-rooms/{id:guid}")]
    public async Task<IActionResult> DeleteMeetingRoomAsync(Guid id)
    {
        await service.DeleteMeetingRoomAsync(id);
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

