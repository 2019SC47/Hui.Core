using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.School.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/school/student/dormitory")]
public sealed class SchoolDormitoryAdminController(SchoolDormitoryAdminService service) : ControllerBase
{
    [HttpGet("buildings")] public Task<Hui.Core.Paging.PageResult<SchoolDormitoryBuildingDto>> GetBuildingsAsync([FromQuery] SchoolDormitoryBuildingAdminQuery input) => service.GetBuildingsAsync(input);
    [HttpPost("buildings/save")] public Task<Guid> SaveBuildingAsync(SaveSchoolDormitoryBuildingInput input) => service.SaveBuildingAsync(input);
    [HttpDelete("buildings/{id:guid}")] public Task DeleteBuildingAsync(Guid id) => service.DeleteBuildingAsync(id);

    [HttpGet("rooms")] public Task<Hui.Core.Paging.PageResult<SchoolDormitoryRoomDto>> GetRoomsAsync([FromQuery] SchoolDormitoryRoomAdminQuery input) => service.GetRoomsAsync(input);
    [HttpPost("rooms/save")] public Task<Guid> SaveRoomAsync(SaveSchoolDormitoryRoomInput input) => service.SaveRoomAsync(input);
    [HttpDelete("rooms/{id:guid}")] public Task DeleteRoomAsync(Guid id) => service.DeleteRoomAsync(id);

    [HttpGet("beds")] public Task<Hui.Core.Paging.PageResult<SchoolDormitoryBedDto>> GetBedsAsync([FromQuery] SchoolDormitoryBedAdminQuery input) => service.GetBedsAsync(input);
    [HttpPost("beds/save")] public Task<Guid> SaveBedAsync(SaveSchoolDormitoryBedInput input) => service.SaveBedAsync(input);
    [HttpDelete("beds/{id:guid}")] public Task DeleteBedAsync(Guid id) => service.DeleteBedAsync(id);

    [HttpGet("assignments")] public Task<Hui.Core.Paging.PageResult<SchoolDormitoryAssignmentDto>> GetAssignmentsAsync([FromQuery] SchoolDormitoryAssignmentAdminQuery input) => service.GetAssignmentsAsync(input);
    [HttpPost("assignments/assign")] public Task<Guid> AssignAsync(AssignSchoolDormitoryInput input) => service.AssignAsync(input);
    [HttpPost("assignments/transfer")] public Task<Guid> TransferAsync(TransferSchoolDormitoryInput input) => service.TransferAsync(input);
    [HttpPost("assignments/checkout")] public Task CheckoutAsync(CheckoutSchoolDormitoryInput input) => service.CheckoutAsync(input);
}
