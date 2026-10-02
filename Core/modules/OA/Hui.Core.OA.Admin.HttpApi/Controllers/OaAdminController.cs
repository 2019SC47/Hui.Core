using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa")]
public class OaAdminController(OaAdminService service) : BaseApiController
{
    [HttpGet("notices")]
    public Task<ApiResponse<PageResult<OaNoticeAdminDto>>> GetNoticesAsync([FromQuery] OaNoticeAdminQuery input) => SuccessAsync(service.GetNoticesAsync(input));

    [HttpGet("notices/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaNoticeAdminDetailDto>>> GetNoticeAsync(Guid id)
    {
        var item = await service.GetNoticeAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPost("notices/save")]
    public Task<ApiResponse<Guid>> SaveNoticeAsync(SaveOaNoticeInput input) => SuccessAsync(service.SaveNoticeAsync(input, GetUserId()));

    [HttpPost("notices/{id:guid}/publish")]
    public Task<ApiResponse<object?>> PublishNoticeAsync(Guid id) => SuccessAsync(service.PublishNoticeAsync(id, GetUserId()));

    [HttpGet("leaves")]
    public Task<ApiResponse<PageResult<OaLeaveAdminDto>>> GetLeavesAsync([FromQuery] OaRequestAdminQuery input) =>
        SuccessAsync(service.GetLeavesAsync(input));

    [HttpGet("trips")]
    public Task<ApiResponse<PageResult<OaTripAdminDto>>> GetTripsAsync([FromQuery] OaRequestAdminQuery input) =>
        SuccessAsync(service.GetTripsAsync(input));

    [HttpGet("overtimes")]
    public Task<ApiResponse<PageResult<OaOvertimeAdminDto>>> GetOvertimesAsync([FromQuery] OaRequestAdminQuery input) =>
        SuccessAsync(service.GetOvertimesAsync(input));

    [HttpGet("expenses")]
    public Task<ApiResponse<PageResult<OaExpenseAdminDto>>> GetExpensesAsync([FromQuery] OaRequestAdminQuery input) =>
        SuccessAsync(service.GetExpensesAsync(input));

    [HttpPost("notices/{id:guid}/offline")]
    public Task<ApiResponse<object?>> OfflineNoticeAsync(Guid id) => SuccessAsync(service.OfflineNoticeAsync(id));

    [HttpDelete("notices/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteNoticeAsync(Guid id) => SuccessAsync(service.DeleteNoticeAsync(id));

    [HttpGet("meeting-rooms")]
    public Task<ApiResponse<List<OaMeetingRoomAdminDto>>> GetMeetingRoomsAsync() => SuccessAsync(service.GetMeetingRoomsAsync());

    [HttpPost("meeting-rooms/save")]
    public Task<ApiResponse<Guid>> SaveMeetingRoomAsync(SaveOaMeetingRoomInput input) => SuccessAsync(service.SaveMeetingRoomAsync(input));

    [HttpDelete("meeting-rooms/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteMeetingRoomAsync(Guid id) => SuccessAsync(service.DeleteMeetingRoomAsync(id));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

