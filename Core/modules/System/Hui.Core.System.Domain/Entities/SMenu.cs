using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_menu")]
public class SMenu
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "parent_id", IsNullable = true)]
    public Guid? ParentId { get; set; }

    [SugarColumn(ColumnName = "system_code")]
    public string SystemCode { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "business_system_code")]
    public string BusinessSystemCode { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "code")]
    public string Code { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "permission_code", IsNullable = true)]
    public string? PermissionCode { get; set; }

    [SugarColumn(ColumnName = "name")]
    public string Name { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "route", IsNullable = true)]
    public string? Route { get; set; }

    [SugarColumn(ColumnName = "component", IsNullable = true)]
    public string? Component { get; set; }

    [SugarColumn(ColumnName = "icon", IsNullable = true)]
    public string? Icon { get; set; }

    [SugarColumn(ColumnName = "sort")]
    public int Sort { get; set; }

    [SugarColumn(ColumnName = "visible")]
    public bool Visible { get; set; } = true;

    [SugarColumn(ColumnName = "enabled")]
    public bool Enabled { get; set; } = true;

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_by", IsNullable = true)]
    public Guid? UpdatedBy { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

