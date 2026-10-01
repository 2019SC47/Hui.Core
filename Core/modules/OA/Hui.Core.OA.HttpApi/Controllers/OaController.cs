using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaController(OaService service, OaDashboardService dashboardService) : BaseApiController
{
    [HttpGet("dashboard")]
    public Task<ApiResponse<OaDashboardDto>> GetDashboardAsync() => SuccessAsync(dashboardService.GetAsync(GetUserId()));

    [HttpGet("notices")]
    public Task<ApiResponse<PageResult<OaNoticeDto>>> GetNoticesAsync([FromQuery] OaNoticeQuery input) => SuccessAsync(service.GetNoticesAsync(input, GetUserId()));

    [HttpGet("notices/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaNoticeDetailDto>>> GetNoticeAsync(Guid id)
    {
        var item = await service.GetNoticeAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpPost("notices/{id:guid}/read")]
    public Task<ApiResponse<object?>> MarkNoticeReadAsync(Guid id) => SuccessAsync(service.MarkNoticeReadAsync(id, GetUserId()));

    [HttpGet("schedules")]
    public Task<ApiResponse<List<OaScheduleDto>>> GetSchedulesAsync([FromQuery] OaScheduleQuery input) => SuccessAsync(service.GetSchedulesAsync(input, GetUserId()));

    [HttpPost("schedules/save")]
    public Task<ApiResponse<Guid>> SaveScheduleAsync(SaveOaScheduleInput input) => SuccessAsync(service.SaveScheduleAsync(input, GetUserId()));

    [HttpDelete("schedules/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteScheduleAsync(Guid id) => SuccessAsync(service.DeleteScheduleAsync(id, GetUserId()));

    [HttpGet("meeting-rooms")]
    public Task<ApiResponse<List<OaMeetingRoomDto>>> GetMeetingRoomsAsync() => SuccessAsync(service.GetMeetingRoomsAsync());

    [HttpGet("meeting-rooms/availability")]
    public Task<ApiResponse<List<OaMeetingRoomDto>>> GetAvailableMeetingRoomsAsync([FromQuery] OaMeetingAvailabilityQuery input) =>
        SuccessAsync(service.GetAvailableMeetingRoomsAsync(input));

    [HttpGet("meetings")]
    public Task<ApiResponse<PageResult<OaMeetingDto>>> GetMeetingsAsync([FromQuery] OaMeetingQuery input) => SuccessAsync(service.GetMeetingsAsync(input, GetUserId()));

    [HttpGet("meetings/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaMeetingDetailDto>>> GetMeetingAsync(Guid id)
    {
        var item = await service.GetMeetingAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpPost("meetings/save")]
    public Task<ApiResponse<Guid>> SaveMeetingAsync(SaveOaMeetingInput input) => SuccessAsync(service.SaveMeetingAsync(input, GetUserId()));

    [HttpPost("meetings/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelMeetingAsync(Guid id) => SuccessAsync(service.CancelMeetingAsync(id, GetUserId()));

    [HttpPost("meetings/{id:guid}/complete")]
    public Task<ApiResponse<object?>> CompleteMeetingAsync(Guid id) => SuccessAsync(service.CompleteMeetingAsync(id, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

