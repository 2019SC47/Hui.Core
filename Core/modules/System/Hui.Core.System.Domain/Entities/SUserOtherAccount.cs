using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_user_other_account")]
public class SUserOtherAccount
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "account_type")]
    public string AccountType { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "source", IsNullable = true)]
    public string? Source { get; set; }

    [SugarColumn(ColumnName = "account")]
    public string Account { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "verified")]
    public bool Verified { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_by", IsNullable = true)]
    public Guid? UpdatedBy { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

