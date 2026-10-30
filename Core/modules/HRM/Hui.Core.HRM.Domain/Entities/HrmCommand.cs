using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.HRM.Entities;

[SugarTable("hrm_command")]
public class HrmCommand : Entity<Guid>
{
    public HrmCommand() { }
    public HrmCommand(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "target_type", Length = 20)] public string TargetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_id")] public Guid TargetId { get; set; }
    [SugarColumn(ColumnName = "action", Length = 20)] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
