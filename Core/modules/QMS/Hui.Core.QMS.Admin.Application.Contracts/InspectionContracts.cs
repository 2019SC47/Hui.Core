using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.QMS.Admin;

public sealed class InspectionQuery : PageRequest
{
    [StringLength(200)]
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class SaveInspectionItemInput : IValidatableObject
{
    public Guid? Id { get; set; }
    [Range(0, int.MaxValue)]
    public int? ExpectedRevision { get; set; }
    [Required, StringLength(50)]
    public string Code { get; set; } = "";
    [Required, StringLength(200)]
    public string Name { get; set; } = "";
    [Required, StringLength(20)]
    public string MeasurementType { get; set; } = "qualitative";
    [StringLength(30)]
    public string? Unit { get; set; }
    public bool Enabled { get; set; } = true;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Id == Guid.Empty) yield return new("项目ID无效。", [nameof(Id)]);
        if (Id.HasValue && !ExpectedRevision.HasValue) yield return new("编辑项目必须携带修订号。", [nameof(ExpectedRevision)]);
        if (MeasurementType != "qualitative" && MeasurementType != "quantitative")
            yield return new("检验类型只能是qualitative或quantitative。", [nameof(MeasurementType)]);
        if (MeasurementType == "quantitative" && string.IsNullOrWhiteSpace(Unit))
            yield return new("定量检验项目必须填写单位。", [nameof(Unit)]);
    }
}

public sealed class SaveInspectionPlanInput : IValidatableObject
{
    public Guid? Id { get; set; }
    [Range(0, int.MaxValue)]
    public int? ExpectedRevision { get; set; }
    [Required, StringLength(50)]
    public string Code { get; set; } = "";
    [Required, StringLength(200)]
    public string Name { get; set; } = "";
    public bool Enabled { get; set; } = true;
    [Required, MinLength(1), MaxLength(500)]
    public List<SaveInspectionPlanLineInput> Lines { get; set; } = [];

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Id == Guid.Empty) yield return new("方案ID无效。", [nameof(Id)]);
        if (Id.HasValue && !ExpectedRevision.HasValue) yield return new("编辑方案必须携带修订号。", [nameof(ExpectedRevision)]);
        if (Lines == null) yield break;
        if (Lines.Any(x => x == null || x.InspectionItemId == Guid.Empty))
            yield return new("方案行必须选择检验项目。", [nameof(Lines)]);
        if (Lines.Where(x => x != null).Select(x => x.InspectionItemId).Distinct().Count() != Lines.Count)
            yield return new("方案不能重复使用同一检验项目。", [nameof(Lines)]);
        if (Lines.Any(x => x != null && (string.IsNullOrWhiteSpace(x.AcceptanceCriteria) || x.AcceptanceCriteria.Length > 1000)))
            yield return new("方案行验收标准必填且不能超过1000字。", [nameof(Lines)]);
    }
}

public sealed class SaveInspectionPlanLineInput
{
    public Guid InspectionItemId { get; set; }
    public string AcceptanceCriteria { get; set; } = "";
    public bool IsRequired { get; set; } = true;
}

public sealed class InspectionItemDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string MeasurementType { get; set; } = "";
    public string? Unit { get; set; }
    public bool Enabled { get; set; }
    public int Revision { get; set; }
}

public class InspectionPlanDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public bool Enabled { get; set; }
    public int Revision { get; set; }
}

public sealed class InspectionPlanDetailDto : InspectionPlanDto
{
    public List<InspectionPlanLineDto> Lines { get; set; } = [];
}

public sealed class InspectionPlanLineDto
{
    public int LineNo { get; set; }
    public Guid InspectionItemId { get; set; }
    public string ItemCode { get; set; } = "";
    public string ItemName { get; set; } = "";
    public string MeasurementType { get; set; } = "";
    public string? Unit { get; set; }
    public bool ItemEnabled { get; set; }
    public string AcceptanceCriteria { get; set; } = "";
    public bool IsRequired { get; set; }
}

public interface IInspectionAdminService
{
    Task<PageResult<InspectionItemDto>> GetItemsAsync(Guid orgId, InspectionQuery input);
    Task<InspectionItemDto?> GetItemAsync(Guid orgId, Guid id);
    Task<InspectionItemDto> SaveItemAsync(Guid orgId, Guid userId, SaveInspectionItemInput input);
    Task<PageResult<InspectionPlanDto>> GetPlansAsync(Guid orgId, InspectionQuery input);
    Task<InspectionPlanDetailDto?> GetPlanAsync(Guid orgId, Guid id);
    Task<InspectionPlanDetailDto> SavePlanAsync(Guid orgId, Guid userId, SaveInspectionPlanInput input);
}
