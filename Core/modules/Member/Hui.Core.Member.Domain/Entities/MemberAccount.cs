using SqlSugar;

namespace Hui.Core.Member.Entities;

[SugarTable("member_account")]
public class MemberAccount
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "balance")] public decimal Balance { get; set; }
    [SugarColumn(ColumnName = "points")] public long Points { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("member_account_flow")]
public class MemberAccountFlow
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "asset_type")] public string AssetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "change_amount")] public decimal ChangeAmount { get; set; }
    [SugarColumn(ColumnName = "balance_after")] public decimal BalanceAfter { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id", IsNullable = true)] public Guid? BizId { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
