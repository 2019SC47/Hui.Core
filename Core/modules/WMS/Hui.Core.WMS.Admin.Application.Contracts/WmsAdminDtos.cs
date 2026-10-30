using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.WMS.Admin;

public class WmsLocationQuery : PageRequest
{
    public Guid? WarehouseId { get; set; }
    [StringLength(30)] public string? ZoneCode { get; set; }
    [StringLength(200)] public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class WmsAvailableLocationQuery : PageRequest
{
    [Required] public Guid WarehouseId { get; set; }
    [StringLength(30)] public string? ZoneCode { get; set; }
    [StringLength(200)] public string? Keyword { get; set; }
}

public sealed class WmsLocationDto
{
    public Guid Id { get; set; }
    public Guid WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = "";
    public string WarehouseName { get; set; } = "";
    public string ZoneCode { get; set; } = "";
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public decimal? Capacity { get; set; }
    public bool Enabled { get; set; }
    public int Revision { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveWmsLocationInput : IValidatableObject
{
    public Guid? Id { get; set; }
    [Range(0, int.MaxValue)] public int? ExpectedRevision { get; set; }
    [Required] public Guid WarehouseId { get; set; }
    [Required, StringLength(30)] public string ZoneCode { get; set; } = "";
    [Required, StringLength(50)] public string Code { get; set; } = "";
    [Required, StringLength(100)] public string Name { get; set; } = "";
    [Range(typeof(decimal), "0", "99999999999999.9999")] public decimal? Capacity { get; set; }
    public bool Enabled { get; set; } = true;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Id == Guid.Empty) yield return new("库位ID无效。", [nameof(Id)]);
        if (Id.HasValue && !ExpectedRevision.HasValue) yield return new("编辑库位必须携带修订号。", [nameof(ExpectedRevision)]);
        if (WarehouseId == Guid.Empty) yield return new("必须选择仓库。", [nameof(WarehouseId)]);
        if (string.IsNullOrWhiteSpace(ZoneCode)) yield return new("库区不能为空。", [nameof(ZoneCode)]);
        if (string.IsNullOrWhiteSpace(Code)) yield return new("库位编码不能为空。", [nameof(Code)]);
        if (string.IsNullOrWhiteSpace(Name)) yield return new("库位名称不能为空。", [nameof(Name)]);
    }
}

public sealed class WmsPutawayTaskQuery : PageRequest
{
    public Guid? WarehouseId { get; set; }
    [StringLength(20)] public string? Status { get; set; }
    [StringLength(200)] public string? Keyword { get; set; }
}

public class WmsPutawayTaskDto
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
}

public sealed class WmsPutawayTaskDetailDto : WmsPutawayTaskDto
{
    public List<WmsLocationOptionDto> SuggestedLocations { get; set; } = [];
    public WmsPutawayDraftDto? Draft { get; set; }
}

public sealed class WmsLocationOptionDto
{
    public Guid Id { get; set; }
    public string ZoneCode { get; set; } = "";
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public decimal? Capacity { get; set; }
}

public sealed class WmsPutawayDraftDto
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

public sealed class WmsWarehouseOptionQuery
{
    [StringLength(200)] public string? Keyword { get; set; }
}

public sealed class WmsLocationZoneQuery
{
    public Guid WarehouseId { get; set; }
}

public sealed class WmsLocationZoneDto
{
    public string ZoneCode { get; set; } = "";
    public int LocationCount { get; set; }
}

public sealed class WmsWarehouseOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public bool Enabled { get; set; }
}

public interface IWmsAdminService
{
    Task<List<WmsWarehouseOptionDto>> GetWarehouseOptionsAsync(Guid orgId, WmsWarehouseOptionQuery input);
    Task<List<WmsLocationZoneDto>> GetLocationZonesAsync(Guid orgId, WmsLocationZoneQuery input);
    Task<PageResult<WmsLocationDto>> GetLocationsAsync(Guid orgId, WmsLocationQuery input);
    Task<WmsLocationDto?> GetLocationAsync(Guid orgId, Guid id);
    Task<WmsLocationDto> SaveLocationAsync(Guid orgId, Guid userId, SaveWmsLocationInput input);
    Task<PageResult<WmsLocationDto>> GetAvailableLocationsAsync(Guid orgId, WmsAvailableLocationQuery input);
    Task<PageResult<WmsPutawayTaskDto>> GetPutawayTasksAsync(Guid orgId, WmsPutawayTaskQuery input);
    Task<WmsPutawayTaskDetailDto?> GetPutawayTaskAsync(Guid orgId, Guid id);
}
