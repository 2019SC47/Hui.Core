using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.WMS;

public sealed class WmsMobilePutawayQuery : PageRequest
{
    public Guid? WarehouseId { get; set; }
    [StringLength(200)] public string? Keyword { get; set; }
}

public class WmsMobilePutawayTaskDto
{
    public Guid Id { get; set; }
    public Guid ReceiptId { get; set; }
    public string ReceiptNo { get; set; } = "";
    public DateTime ReceiptDate { get; set; }
    public Guid WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = "";
    public string WarehouseName { get; set; } = "";
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = "";
    public string MaterialName { get; set; } = "";
    public string? MaterialSpecification { get; set; }
    public decimal AcceptedQty { get; set; }
    public decimal StockedQty { get; set; }
    public decimal PendingQty { get; set; }
    public string Status { get; set; } = "";
    public bool HasDraft { get; set; }
    public decimal? DraftQuantity { get; set; }
}

public sealed class WmsMobilePutawayTaskDetailDto : WmsMobilePutawayTaskDto
{
    public List<WmsMobileLocationOptionDto> SuggestedLocations { get; set; } = [];
    public WmsMobilePutawayDraftDto? Draft { get; set; }
}

public sealed class WmsMobileLocationOptionDto
{
    public Guid Id { get; set; }
    public string ZoneCode { get; set; } = "";
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public decimal? Capacity { get; set; }
}

public sealed class WmsMobilePutawayDraftDto
{
    public Guid Id { get; set; }
    public Guid TargetLocationId { get; set; }
    public string TargetLocationCode { get; set; } = "";
    public string TargetLocationName { get; set; } = "";
    public decimal Quantity { get; set; }
    public string? Note { get; set; }
    public int Revision { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveWmsPutawayDraftInput : IValidatableObject
{
    [Required] public Guid TargetLocationId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
    [StringLength(500)] public string? Note { get; set; }
    [Required] public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (TargetLocationId == Guid.Empty) yield return new("必须选择目标库位。", [nameof(TargetLocationId)]);
        if (CommandId == Guid.Empty) yield return new("命令ID不能为空。", [nameof(CommandId)]);
    }
}

public sealed class WmsPutawayDraftSavedDto
{
    public Guid Id { get; set; }
    public Guid SourceItemId { get; set; }
    public Guid TargetLocationId { get; set; }
    public decimal Quantity { get; set; }
    public int Revision { get; set; }
    public bool Replayed { get; set; }
}

public interface IWmsMobilePutawayService
{
    Task<PageResult<WmsMobilePutawayTaskDto>> GetTasksAsync(Guid orgId, WmsMobilePutawayQuery input);
    Task<WmsMobilePutawayTaskDetailDto?> GetTaskAsync(Guid orgId, Guid id);
    Task<WmsPutawayDraftSavedDto> SaveDraftAsync(Guid orgId, Guid userId, Guid id, SaveWmsPutawayDraftInput input);
}
