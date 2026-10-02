using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_vehicle")]
public class OaVehicle
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "plate_no")] public string PlateNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "capacity")] public int Capacity { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_resource_booking")]
public class OaResourceBooking
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "resource_type")] public string ResourceType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "resource_id")] public Guid ResourceId { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id")] public Guid BizId { get; set; }
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = OaResourceBookingStatuses.Held;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_vehicle_request")]
public class OaVehicleRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "employee_id")] public Guid EmployeeId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "vehicle_id", IsNullable = true)] public Guid? VehicleId { get; set; }
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "destination")] public string Destination { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "passenger_count")] public int PassengerCount { get; set; }
    [SugarColumn(ColumnName = "purpose")] public string Purpose { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "booking_id", IsNullable = true)] public Guid? BookingId { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_vehicle_dispatch")]
public class OaVehicleDispatch
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "vehicle_id")] public Guid VehicleId { get; set; }
    [SugarColumn(ColumnName = "driver_employee_id")] public Guid DriverEmployeeId { get; set; }
    [SugarColumn(ColumnName = "booking_id")] public Guid BookingId { get; set; }
    [SugarColumn(ColumnName = "departed_at", IsNullable = true)] public DateTime? DepartedAt { get; set; }
    [SugarColumn(ColumnName = "returned_at", IsNullable = true)] public DateTime? ReturnedAt { get; set; }
    [SugarColumn(ColumnName = "start_km", IsNullable = true, DecimalDigits = 2)] public decimal? StartKm { get; set; }
    [SugarColumn(ColumnName = "end_km", IsNullable = true, DecimalDigits = 2)] public decimal? EndKm { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = OaVehicleDispatchStatuses.Assigned;
    [SugarColumn(ColumnName = "assign_command_id")] public Guid AssignCommandId { get; set; }
    [SugarColumn(ColumnName = "depart_command_id", IsNullable = true)] public Guid? DepartCommandId { get; set; }
    [SugarColumn(ColumnName = "return_command_id", IsNullable = true)] public Guid? ReturnCommandId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
