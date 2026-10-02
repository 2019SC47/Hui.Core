using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaVehicleAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class SaveOaVehicleInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(30)] public string PlateNo { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [Range(1, 100)] public int Capacity { get; set; }
    public bool Enabled { get; set; } = true;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaVehicleAdminDto
{
    public Guid Id { get; set; }
    public string PlateNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public bool Enabled { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class OaVehicleRequestAdminQuery : PageRequest
{
    public short? Status { get; set; }
    public string? Keyword { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public sealed class OaVehicleRequestAdminDto : Hui.Core.OA.OaVehicleRequestDto
{
    public Guid ApplicantUserId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
    public Guid? DispatchId { get; set; }
    public Guid? AssignedVehicleId { get; set; }
    public string? AssignedPlateNo { get; set; }
    public Guid? DriverEmployeeId { get; set; }
    public string? DriverName { get; set; }
    public string? DispatchStatus { get; set; }
    public DateTime? DepartedAt { get; set; }
    public DateTime? ReturnedAt { get; set; }
    public decimal? StartKm { get; set; }
    public decimal? EndKm { get; set; }
    public int? DispatchRevision { get; set; }
}

public sealed class DispatchOaVehicleInput
{
    public Guid CommandId { get; set; }
    public Guid VehicleId { get; set; }
    public Guid DriverEmployeeId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class DepartOaVehicleInput
{
    public Guid CommandId { get; set; }
    [Range(0, 999999999)] public decimal StartKm { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ReturnOaVehicleInput
{
    public Guid CommandId { get; set; }
    [Range(0, 999999999)] public decimal EndKm { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}
