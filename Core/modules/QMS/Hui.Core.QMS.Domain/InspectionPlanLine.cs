using SqlSugar;

namespace Hui.Core.QMS.Entities;

[SugarTable("qms_inspection_plan_line")]
public class InspectionPlanLine
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")]
    public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "plan_id")]
    public Guid PlanId { get; set; }
    [SugarColumn(ColumnName = "line_no")]
    public int LineNo { get; set; }
    [SugarColumn(ColumnName = "inspection_item_id")]
    public Guid InspectionItemId { get; set; }
    [SugarColumn(ColumnName = "acceptance_criteria", Length = 1000)]
    public string AcceptanceCriteria { get; set; } = "";
    [SugarColumn(ColumnName = "is_required")]
    public bool IsRequired { get; set; } = true;
}
