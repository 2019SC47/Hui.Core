using System.Text.Json;
using Npgsql;

const string defaultDatabaseName = "aster";
var sourceConfigPath = args.Length > 0
    ? Path.GetFullPath(args[0])
    : Path.GetFullPath(Path.Combine(Environment.CurrentDirectory,
        "..", "..", "Hui.Api.Core", "Hui.Core.Api.Integrate", "AppConfig", "dbconn.Development.json"));
var databaseName = args.Length > 1 ? args[1].Trim() : defaultDatabaseName;
var sqlDirectory = args.Length > 2
    ? Path.GetFullPath(args[2])
    : Path.GetFullPath(Path.Combine(Environment.CurrentDirectory, "sql"));
var configureHostSecrets = args.Any(x => string.Equals(x, "--configure-host", StringComparison.OrdinalIgnoreCase));
var onlyScript = args.FirstOrDefault(x => x.StartsWith("--only=", StringComparison.OrdinalIgnoreCase))?
    .Split('=', 2)[1]
    .Trim();

if (!File.Exists(sourceConfigPath))
{
    Console.Error.WriteLine($"Connection config not found: {sourceConfigPath}");
    return 1;
}
if (!Directory.Exists(sqlDirectory))
{
    Console.Error.WriteLine($"SQL directory not found: {sqlDirectory}");
    return 1;
}
if (string.IsNullOrWhiteSpace(databaseName) || databaseName.Any(c => !(char.IsLetterOrDigit(c) || c == '_')))
{
    Console.Error.WriteLine("Invalid database name.");
    return 1;
}

var sourceConnectionString = FindLocalPostgreSqlConnection(sourceConfigPath);
if (sourceConnectionString == null)
{
    Console.Error.WriteLine("No local PostgreSQL connection string found in source config.");
    return 1;
}

var adminBuilder = new NpgsqlConnectionStringBuilder(sourceConnectionString)
{
    Database = "postgres"
};

await using (var adminConnection = new NpgsqlConnection(adminBuilder.ConnectionString))
{
    await adminConnection.OpenAsync();
    await using var existsCommand = new NpgsqlCommand("select 1 from pg_database where datname = @name", adminConnection);
    existsCommand.Parameters.AddWithValue("name", databaseName);
    var exists = await existsCommand.ExecuteScalarAsync() != null;
    if (!exists)
    {
        await using var createCommand = new NpgsqlCommand($"create database \"{databaseName}\"", adminConnection);
        await createCommand.ExecuteNonQueryAsync();
        Console.WriteLine($"Created database: {databaseName}");
    }
    else
    {
        Console.WriteLine($"Database already exists: {databaseName}");
    }
}

var targetBuilder = new NpgsqlConnectionStringBuilder(sourceConnectionString)
{
    Database = databaseName
};

await using var targetConnection = new NpgsqlConnection(targetBuilder.ConnectionString);
await targetConnection.OpenAsync();

if (configureHostSecrets)
{
    WriteHostUserSecret(targetBuilder.ConnectionString);
}

int tableCount;
await using (var tableCountCommand = new NpgsqlCommand(
    "select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'",
    targetConnection))
{
    tableCount = Convert.ToInt32(await tableCountCommand.ExecuteScalarAsync());
}

var baseScripts = new[]
{
    "001_system_base.sql",
    "002_auth.sql",
    "004_blog.sql",
    "005_extjs_menu.sql",
    "006_forum.sql",
    "007_space.sql",
    "008_social.sql",
    "009_chat.sql",
    "010_job.sql",
    "011_internal_org_employee.sql",
    "012_i18n.sql",
    "013_storage.sql",
    "014_cloud_disk.sql",
    "015_system_config_blacklist.sql",
    "016_social_block.sql"
};

var upgradeScripts = new[]
{
    "017_community_chat.sql",
    "018_operation_log.sql",
    "019_member.sql",
    "020_social_follow_member_growth.sql",
    "021_game.sql",
    "022_recommend.sql",
    "023_storage_upload.sql",
    "024_workflow.sql",
    "025_cloud_disk_share_recycle.sql",
    "026_storage_business_relation.sql",
    "027_notification_login_log.sql",
    "028_report.sql",
    "029_system_resource_config.sql",
    "030_admin_permission_security.sql"
};

var scripts = tableCount == 0
    ? baseScripts.Concat(upgradeScripts).ToArray()
    : upgradeScripts;

if (!string.IsNullOrWhiteSpace(onlyScript))
{
    if (!scripts.Contains(onlyScript, StringComparer.OrdinalIgnoreCase))
    {
        Console.Error.WriteLine($"Script is not registered: {onlyScript}");
        return 1;
    }

    scripts = [onlyScript];
    Console.WriteLine($"Only applying: {onlyScript}");
}

if (tableCount > 0)
{
    Console.WriteLine($"Database already contains {tableCount} public tables. Base initialization skipped; applying upgrade scripts.");
}

await using var transaction = await targetConnection.BeginTransactionAsync();
try
{
    foreach (var script in scripts)
    {
        var path = Path.Combine(sqlDirectory, script);
        if (!File.Exists(path))
        {
            throw new FileNotFoundException($"Required SQL script not found: {script}", path);
        }

        var sql = await File.ReadAllTextAsync(path);
        await using var command = new NpgsqlCommand(sql, targetConnection, transaction);
        command.CommandTimeout = 120;
        await command.ExecuteNonQueryAsync();
        Console.WriteLine($"Applied: {script}");
    }

    await transaction.CommitAsync();
}
catch
{
    await transaction.RollbackAsync();
    throw;
}

Console.WriteLine(tableCount == 0 ? "Database initialization completed." : "Database upgrade completed.");
return 0;

static string? FindLocalPostgreSqlConnection(string configPath)
{
    using var document = JsonDocument.Parse(
        File.ReadAllText(configPath),
        new JsonDocumentOptions
        {
            CommentHandling = JsonCommentHandling.Skip,
            AllowTrailingCommas = true
        });
    var values = new List<string>();
    CollectConnections(document.RootElement, values);
    return values.FirstOrDefault(x =>
        x.Contains("HOST=localhost", StringComparison.OrdinalIgnoreCase) ||
        x.Contains("HOST=127.0.0.1", StringComparison.OrdinalIgnoreCase));
}

static void CollectConnections(JsonElement element, List<string> values)
{
    switch (element.ValueKind)
    {
        case JsonValueKind.Object:
            foreach (var property in element.EnumerateObject())
            {
                if (property.NameEquals("Connection") && property.Value.ValueKind == JsonValueKind.String)
                {
                    var value = property.Value.GetString();
                    if (!string.IsNullOrWhiteSpace(value)) values.Add(value);
                }
                CollectConnections(property.Value, values);
            }
            break;
        case JsonValueKind.Array:
            foreach (var item in element.EnumerateArray()) CollectConnections(item, values);
            break;
    }
}

static void WriteHostUserSecret(string connectionString)
{
    const string userSecretsId = "aster-core-httpapi-host";
    var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
    var directory = Path.Combine(appData, "Microsoft", "UserSecrets", userSecretsId);
    Directory.CreateDirectory(directory);
    var filePath = Path.Combine(directory, "secrets.json");

    Dictionary<string, string?> secrets;
    if (File.Exists(filePath))
    {
        try
        {
            secrets = JsonSerializer.Deserialize<Dictionary<string, string?>>(File.ReadAllText(filePath)) ?? [];
        }
        catch
        {
            secrets = [];
        }
    }
    else
    {
        secrets = [];
    }

    secrets["Database:ConnectionString"] = connectionString;
    File.WriteAllText(filePath, JsonSerializer.Serialize(secrets, new JsonSerializerOptions { WriteIndented = true }));
    Console.WriteLine("Configured local Host database connection in .NET user secrets.");
}
