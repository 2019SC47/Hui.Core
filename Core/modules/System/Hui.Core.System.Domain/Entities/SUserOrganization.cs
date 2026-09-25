using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_user_organization")]
public class SUserOrganization
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "organization_id", IsPrimaryKey = true)]
    public Guid OrganizationId { get; set; }

    [SugarColumn(ColumnName = "is_primary")]
    public bool IsPrimary { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

