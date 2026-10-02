using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_qr_login")]
public class SQrLogin
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "token_hash")]
    public string TokenHash { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "state")]
    public short State { get; set; }

    [SugarColumn(ColumnName = "user_id", IsNullable = true)]
    public Guid? UserId { get; set; }

    [SugarColumn(ColumnName = "platform", IsNullable = true)]
    public string? Platform { get; set; }

    [SugarColumn(ColumnName = "browser", IsNullable = true)]
    public string? Browser { get; set; }

    [SugarColumn(ColumnName = "create_ip", IsNullable = true)]
    public string? CreateIp { get; set; }

    [SugarColumn(ColumnName = "scan_ip", IsNullable = true)]
    public string? ScanIp { get; set; }

    [SugarColumn(ColumnName = "expires_at")]
    public DateTime ExpiresAt { get; set; }

    [SugarColumn(ColumnName = "scanned_at", IsNullable = true)]
    public DateTime? ScannedAt { get; set; }

    [SugarColumn(ColumnName = "confirmed_at", IsNullable = true)]
    public DateTime? ConfirmedAt { get; set; }

    [SugarColumn(ColumnName = "consumed_at", IsNullable = true)]
    public DateTime? ConsumedAt { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
