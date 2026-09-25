using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_user_info")]
public class SUserInfo
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "name", IsNullable = true)]
    public string? Name { get; set; }

    [SugarColumn(ColumnName = "nickname", IsNullable = true)]
    public string? Nickname { get; set; }

    [SugarColumn(ColumnName = "name_en", IsNullable = true)]
    public string? NameEn { get; set; }

    [SugarColumn(ColumnName = "avatar", IsNullable = true)]
    public string? Avatar { get; set; }

    [SugarColumn(ColumnName = "gender", IsNullable = true)]
    public short? Gender { get; set; }

    [SugarColumn(ColumnName = "birthday", IsNullable = true)]
    public DateTime? Birthday { get; set; }

    [SugarColumn(ColumnName = "bio", IsNullable = true)]
    public string? Bio { get; set; }

    [SugarColumn(ColumnName = "language", IsNullable = true)]
    public string? Language { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_by", IsNullable = true)]
    public Guid? UpdatedBy { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

