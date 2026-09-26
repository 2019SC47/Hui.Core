using System.Text.Json;
using Npgsql;

const string defaultDatabaseName = "aster";
var positionalArgs = args.Where(x => !x.StartsWith("--", StringComparison.Ordinal)).ToArray();
var sourceConfigPath = positionalArgs.Length > 0
    ? Path.GetFullPath(positionalArgs[0])
    : Path.GetFullPath(Path.Combine(Environment.CurrentDirectory,
        "..", "..", "Hui.Api.Core", "Hui.Core.Api.Integrate", "AppConfig", "dbconn.Development.json"));
var databaseName = positionalArgs.Length > 1 ? positionalArgs[1].Trim() : defaultDatabaseName;
var sqlDirectory = positionalArgs.Length > 2
    ? Path.GetFullPath(positionalArgs[2])
    : Path.GetFullPath(Path.Combine(Environment.CurrentDirectory, "sql"));
var configureHostSecrets = args.Any(x => string.Equals(x, "--configure-host", StringComparison.OrdinalIgnoreCase));
var runSeedScripts = args.Any(x => string.Equals(x, "--seed", StringComparison.OrdinalIgnoreCase));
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
    "025_cloud_disk_share_recycle.sql",
    "026_storage_business_relation.sql",
    "027_notification_login_log.sql",
    "028_report.sql",
    "029_system_resource_config.sql",
    "030_admin_permission_security.sql",
    "031_system_foundation_finish.sql",
    "032_grid_layout_full.sql",
    "033_forum_section_enhance.sql",
    "034_game_community.sql",
    "035_video.sql",
    "036_video_admin_governance.sql",
    "037_podcast.sql",
    "038_chat_session_settings.sql",
    "039_mall.sql",
    "040_forum_board_subscribe.sql",
    "041_member_account_mall_benefit.sql",
    "042_recommend_display_activity.sql",
    "043_favorite_folder_user_replies.sql",
    "044_blog_comment_like.sql",
    "045_cloud_disk_list_share_url.sql",
    "046_media_categories.sql",
    "047_mall_order_expire_job.sql",
    "048_extjs_content_menu.sql",
    "049_mall_preorder_final_window.sql",
    "050_search.sql",
    "051_extjs_content_menu_second.sql",
    "052_video_play_progress.sql"
};

var historyTableExists = false;
await using (var historyExistsCommand = new NpgsqlCommand(
    "select to_regclass('public.sys_schema_migration') is not null",
    targetConnection))
{
    historyTableExists = Convert.ToBoolean(await historyExistsCommand.ExecuteScalarAsync());
}

await using (var createHistoryCommand = new NpgsqlCommand(
    "create table if not exists sys_schema_migration (script_name varchar(255) primary key, applied_at timestamptz not null)",
    targetConnection))
{
    await createHistoryCommand.ExecuteNonQueryAsync();
}

if (tableCount > 0 && !historyTableExists)
{
    var baselineScripts = baseScripts
        .Concat(upgradeScripts.TakeWhile(x => !string.Equals(x, "031_system_foundation_finish.sql", StringComparison.OrdinalIgnoreCase)))
        .ToArray();
    foreach (var script in baselineScripts)
    {
        await using var baselineCommand = new NpgsqlCommand(
            "insert into sys_schema_migration (script_name, applied_at) values (@name, now()) on conflict do nothing",
            targetConnection);
        baselineCommand.Parameters.AddWithValue("name", script);
        await baselineCommand.ExecuteNonQueryAsync();
    }
    Console.WriteLine($"Migration history initialized with {baselineScripts.Length} baseline scripts.");
}

var appliedScripts = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
await using (var historyCommand = new NpgsqlCommand(
    "select script_name from sys_schema_migration",
    targetConnection))
await using (var reader = await historyCommand.ExecuteReaderAsync())
{
    while (await reader.ReadAsync())
    {
        appliedScripts.Add(reader.GetString(0));
    }
}

var registeredScripts = baseScripts.Concat(upgradeScripts).ToArray();
var scripts = tableCount == 0
    ? registeredScripts
    : upgradeScripts;

if (!string.IsNullOrWhiteSpace(onlyScript))
{
    if (!registeredScripts.Contains(onlyScript, StringComparer.OrdinalIgnoreCase))
    {
        Console.Error.WriteLine($"Script is not registered: {onlyScript}");
        return 1;
    }

    scripts = [onlyScript];
    Console.WriteLine($"Only applying: {onlyScript}");
}
else
{
    scripts = scripts.Where(x => !appliedScripts.Contains(x)).ToArray();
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

        await using var historyInsertCommand = new NpgsqlCommand(
            "insert into sys_schema_migration (script_name, applied_at) values (@name, now()) on conflict do nothing",
            targetConnection,
            transaction);
        historyInsertCommand.Parameters.AddWithValue("name", script);
        await historyInsertCommand.ExecuteNonQueryAsync();
        Console.WriteLine($"Applied: {script}");
    }

    await transaction.CommitAsync();
}
catch
{
    await transaction.RollbackAsync();
    throw;
}

if (scripts.Length == 0)
{
    Console.WriteLine("No pending database scripts.");
}

if (runSeedScripts)
{
    var seedDirectory = Path.Combine(sqlDirectory, "seed");
    if (!Directory.Exists(seedDirectory))
    {
        Console.Error.WriteLine($"Seed directory not found: {seedDirectory}");
        return 1;
    }

    var seedScripts = Directory.GetFiles(seedDirectory, "*.sql")
        .OrderBy(Path.GetFileName, StringComparer.OrdinalIgnoreCase)
        .ToArray();

    await using var seedTransaction = await targetConnection.BeginTransactionAsync();
    try
    {
        foreach (var path in seedScripts)
        {
            var sql = await File.ReadAllTextAsync(path);
            await using var command = new NpgsqlCommand(sql, targetConnection, seedTransaction);
            command.CommandTimeout = 120;
            await command.ExecuteNonQueryAsync();
            Console.WriteLine($"Seeded: {Path.GetFileName(path)}");
        }

        await seedTransaction.CommitAsync();
    }
    catch
    {
        await seedTransaction.RollbackAsync();
        throw;
    }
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
