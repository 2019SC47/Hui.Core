using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaController(OaService service, OaDashboardService dashboardService) : AbpControllerBase
{
    [HttpGet("dashboard")]
    public Task<OaDashboardDto> GetDashboardAsync() => dashboardService.GetAsync(GetUserId());

    [HttpGet("notices")]
    public Task<PageResult<OaNoticeDto>> GetNoticesAsync([FromQuery] OaNoticeQuery input) => service.GetNoticesAsync(input, GetUserId());

    [HttpGet("notices/{id:guid}")]
    public async Task<ActionResult<OaNoticeDetailDto>> GetNoticeAsync(Guid id)
    {
        var item = await service.GetNoticeAsync(id, GetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("notices/{id:guid}/read")]
    public async Task<IActionResult> MarkNoticeReadAsync(Guid id)
    {
        await service.MarkNoticeReadAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("schedules")]
    public Task<List<OaScheduleDto>> GetSchedulesAsync([FromQuery] OaScheduleQuery input) => service.GetSchedulesAsync(input, GetUserId());

    [HttpPost("schedules/save")]
    public Task<Guid> SaveScheduleAsync(SaveOaScheduleInput input) => service.SaveScheduleAsync(input, GetUserId());

    [HttpDelete("schedules/{id:guid}")]
    public async Task<IActionResult> DeleteScheduleAsync(Guid id)
    {
        await service.DeleteScheduleAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("meeting-rooms")]
    public Task<List<OaMeetingRoomDto>> GetMeetingRoomsAsync() => service.GetMeetingRoomsAsync();

    [HttpGet("meeting-rooms/availability")]
    public Task<List<OaMeetingRoomDto>> GetAvailableMeetingRoomsAsync([FromQuery] OaMeetingAvailabilityQuery input) =>
        service.GetAvailableMeetingRoomsAsync(input);

    [HttpGet("meetings")]
    public Task<PageResult<OaMeetingDto>> GetMeetingsAsync([FromQuery] OaMeetingQuery input) => service.GetMeetingsAsync(input, GetUserId());

    [HttpGet("meetings/{id:guid}")]
    public async Task<ActionResult<OaMeetingDetailDto>> GetMeetingAsync(Guid id)
    {
        var item = await service.GetMeetingAsync(id, GetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("meetings/save")]
    public Task<Guid> SaveMeetingAsync(SaveOaMeetingInput input) => service.SaveMeetingAsync(input, GetUserId());

    [HttpPost("meetings/{id:guid}/cancel")]
    public async Task<IActionResult> CancelMeetingAsync(Guid id)
    {
        await service.CancelMeetingAsync(id, GetUserId());
        return NoContent();
    }

    [HttpPost("meetings/{id:guid}/complete")]
    public async Task<IActionResult> CompleteMeetingAsync(Guid id)
    {
        await service.CompleteMeetingAsync(id, GetUserId());
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

