using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/school/student/dormitory")]
public sealed class SchoolDormitoryAdminController(SchoolDormitoryAdminService service) : BaseApiController
{
    [HttpGet("buildings")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryBuildingDto>>> GetBuildingsAsync([FromQuery] SchoolDormitoryBuildingAdminQuery input) => SuccessAsync(service.GetBuildingsAsync(input));
    [HttpGet("buildings/options")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryBuildingOptionDto>>> GetBuildingOptionsAsync([FromQuery] SchoolDormitoryBuildingAdminQuery input) => SuccessAsync(service.GetBuildingOptionsAsync(input));
    [HttpPost("buildings/save")] public Task<ApiResponse<Guid>> SaveBuildingAsync(SaveSchoolDormitoryBuildingInput input) => SuccessAsync(service.SaveBuildingAsync(input));
    [HttpDelete("buildings/{id:guid}")] public Task<ApiResponse<object?>> DeleteBuildingAsync(Guid id) => SuccessAsync(service.DeleteBuildingAsync(id));

    [HttpGet("rooms")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryRoomDto>>> GetRoomsAsync([FromQuery] SchoolDormitoryRoomAdminQuery input) => SuccessAsync(service.GetRoomsAsync(input));
    [HttpGet("rooms/options")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryRoomOptionDto>>> GetRoomOptionsAsync([FromQuery] SchoolDormitoryRoomAdminQuery input) => SuccessAsync(service.GetRoomOptionsAsync(input));
    [HttpPost("rooms/save")] public Task<ApiResponse<Guid>> SaveRoomAsync(SaveSchoolDormitoryRoomInput input) => SuccessAsync(service.SaveRoomAsync(input));
    [HttpDelete("rooms/{id:guid}")] public Task<ApiResponse<object?>> DeleteRoomAsync(Guid id) => SuccessAsync(service.DeleteRoomAsync(id));

    [HttpGet("beds")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryBedDto>>> GetBedsAsync([FromQuery] SchoolDormitoryBedAdminQuery input) => SuccessAsync(service.GetBedsAsync(input));
    [HttpGet("beds/options")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryBedOptionDto>>> GetBedOptionsAsync([FromQuery] SchoolDormitoryBedAdminQuery input) => SuccessAsync(service.GetBedOptionsAsync(input));
    [HttpPost("beds/save")] public Task<ApiResponse<Guid>> SaveBedAsync(SaveSchoolDormitoryBedInput input) => SuccessAsync(service.SaveBedAsync(input));
    [HttpDelete("beds/{id:guid}")] public Task<ApiResponse<object?>> DeleteBedAsync(Guid id) => SuccessAsync(service.DeleteBedAsync(id));

    [HttpGet("assignments")] public Task<ApiResponse<Hui.Core.Paging.PageResult<SchoolDormitoryAssignmentDto>>> GetAssignmentsAsync([FromQuery] SchoolDormitoryAssignmentAdminQuery input) => SuccessAsync(service.GetAssignmentsAsync(input));
    [HttpPost("assignments/assign")] public Task<ApiResponse<Guid>> AssignAsync(AssignSchoolDormitoryInput input) => SuccessAsync(service.AssignAsync(input));
    [HttpPost("assignments/transfer")] public Task<ApiResponse<Guid>> TransferAsync(TransferSchoolDormitoryInput input) => SuccessAsync(service.TransferAsync(input));
    [HttpPost("assignments/checkout")] public Task<ApiResponse<object?>> CheckoutAsync(CheckoutSchoolDormitoryInput input) => SuccessAsync(service.CheckoutAsync(input));
}
