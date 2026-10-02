using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaVehicleRequestQuery : PageRequest
{
    public short? Status { get; set; }
}

public sealed class OaVehicleOptionDto
{
    public Guid Id { get; set; }
    public string PlateNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
}

public sealed class SaveOaVehicleRequestInput
{
    public Guid? Id { get; set; }
    public Guid? VehicleId { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    [Required, StringLength(300)] public string Destination { get; set; } = string.Empty;
    [Range(1, 100)] public int PassengerCount { get; set; }
    [Required, StringLength(1000)] public string Purpose { get; set; } = string.Empty;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SubmitOaVehicleRequestInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public class OaVehicleRequestDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public Guid? VehicleId { get; set; }
    public string? VehiclePlateNo { get; set; }
    public string? VehicleName { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public string Destination { get; set; } = string.Empty;
    public int PassengerCount { get; set; }
    public string Purpose { get; set; } = string.Empty;
    public Guid? BookingId { get; set; }
    public short Status { get; set; }
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}
