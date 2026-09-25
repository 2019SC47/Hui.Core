namespace Hui.Core.Infrastructure.Data;

public sealed class DatabaseOptions
{
    public const string SectionName = "Database";

    public string ConnectionString { get; set; } = string.Empty;

    public bool EnableSqlLog { get; set; }

    public int SlowSqlMilliseconds { get; set; } = 1000;
}

