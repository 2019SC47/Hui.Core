using Hui.Core.Paging;

namespace Hui.Core.MES.Admin;

public sealed class SaveMesWorkOrderInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public string? OrderNo { get; set; }
    public Guid MaterialId { get; set; }
    public decimal PlannedQty { get; set; }
    public string? OperationNo { get; set; }
    public string? OperationName { get; set; }
    public Guid AssigneeUserId { get; set; }
    public string? Note { get; set; }
}

public sealed class MesWorkOrderQuery : PageRequest
{
    public Guid? MaterialId { get; set; }
    public string? Keyword { get; set; }
    public string? Status { get; set; }
}

public class MesWorkOrderDto
{
    public Guid Id { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid BaseUomId { get; set; }
    public decimal PlannedQty { get; set; }
    public int Revision { get; set; }
    public string Status { get; set; } = "draft";
    public string? Note { get; set; }
    public Guid TaskId { get; set; }
    public string OperationNo { get; set; } = string.Empty;
    public string OperationName { get; set; } = string.Empty;
    public int Sequence { get; set; }
    public Guid AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public int ReportRevision { get; set; }
    public decimal? GoodQty { get; set; }
    public decimal? ScrapQty { get; set; }
    public decimal? ReworkQty { get; set; }
    public string? ReportNote { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class MesWorkOrderResult
{
    public Guid Id { get; set; }
    public Guid TaskId { get; set; }
    public int Revision { get; set; }
    public string Status { get; set; } = "draft";
    public bool Replayed { get; set; }
}
