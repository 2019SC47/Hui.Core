using Hui.Core.Paging;

namespace Hui.Core.EAM.Admin;

public sealed class SaveEquipmentInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public bool Enabled { get; set; } = true;
    public string? Remark { get; set; }
}

public sealed class EamEquipmentQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class EamEquipmentDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public bool Enabled { get; set; }
    public string? Remark { get; set; }
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveInspectionInput
{
    public Guid? Id { get; set; }
    public int ExpectedRevision { get; set; }
    public Guid EquipmentId { get; set; }
    public DateTime InspectedAt { get; set; }
    public string Result { get; set; } = "";
    public string? AbnormalRemark { get; set; }
}

public sealed class EamInspectionQuery : PageRequest
{
    public Guid? EquipmentId { get; set; }
    public string? Result { get; set; }
    public DateTime? InspectedFrom { get; set; }
    public DateTime? InspectedTo { get; set; }
}

public sealed class EamInspectionDto
{
    public Guid Id { get; set; }
    public Guid EquipmentId { get; set; }
    public string EquipmentCode { get; set; } = "";
    public string EquipmentName { get; set; } = "";
    public DateTime InspectedAt { get; set; }
    public string Result { get; set; } = "";
    public string? AbnormalRemark { get; set; }
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveRepairInput
{
    public Guid? Id { get; set; }
    public int ExpectedRevision { get; set; }
    public Guid EquipmentId { get; set; }
    public string FaultDesc { get; set; } = "";
    public DateTime? RepairedAt { get; set; }
    public string? Result { get; set; }
}

public sealed class EamRepairQuery : PageRequest
{
    public Guid? EquipmentId { get; set; }
    public string? Status { get; set; }
}

public sealed class EamRepairDto
{
    public Guid Id { get; set; }
    public Guid EquipmentId { get; set; }
    public string EquipmentCode { get; set; } = "";
    public string EquipmentName { get; set; } = "";
    public string Status { get; set; } = "";
    public string FaultDesc { get; set; } = "";
    public DateTime? RepairedAt { get; set; }
    public string? Result { get; set; }
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class EamCommandResult
{
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public bool Replayed { get; set; }
}
