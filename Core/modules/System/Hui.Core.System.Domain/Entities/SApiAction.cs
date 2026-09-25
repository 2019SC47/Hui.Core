using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_api_action")]
public class SApiAction
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "name")]
    public string Name { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "controller")]
    public string Controller { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "action")]
    public string Action { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "http_method")]
    public string HttpMethod { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "url")]
    public string Url { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "auth_type")]
    public string AuthType { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "role_code", IsNullable = true)]
    public string? RoleCode { get; set; }

    [SugarColumn(ColumnName = "permission_code", IsNullable = true)]
    public string? PermissionCode { get; set; }

    [SugarColumn(ColumnName = "enabled")]
    public bool Enabled { get; set; } = true;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

