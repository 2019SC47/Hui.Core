using System.Buffers.Binary;
using System.Security.Cryptography;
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
    "052_video_play_progress.sql",
    "053_chat_voice_recall.sql",
    "054_mall_checkout_aftersale.sql",
    "055_mall_base_data.sql",
    "056_oa_phase1.sql",
    "056_seed_history.sql",
    "057_school_phase1.sql",
    "058_business_system_context.sql",
    "060_school_business_menu.sql",
    "061_school_teaching.sql",
    "062_workflow_v2_definition.sql",
    "063_school_dormitory.sql",
    "064_school_attendance_exam_grade.sql",
    "065_school_account_binding.sql",
    "066_erp_master_data.sql",
    "067_workflow_v2_form_record.sql",
    "068_erp_purchase_draft.sql",
    "069_cloud_disk_admin_governance.sql",
    "069_workflow_v2_runtime.sql",
    "070_erp_goods_stock_receipt.sql",
    "071_oa_meeting_governance.sql",
    "072_school_academic_change.sql",
    "073_erp_sales_delivery.sql",
    "074_cloud_disk_share_page_url.sql",
    "075_erp_stock_transfer.sql",
    "076_oa_collaboration.sql",
    "077_oa_knowledge.sql",
    "078_chat_message_sequence.sql",
    "079_chat_message_change_sequence.sql",
    "080_school_award_discipline.sql",
    "081_oa_official_document.sql",
    "082_erp_contract.sql",
    "083_oa_seal.sql",
    "084_school_aid.sql",
    "085_erp_finance_payment_request.sql",
    "086_erp_payment.sql",
    "087_school_graduation.sql",
    "088_oa_supply.sql",
    "089_qr_login.sql",
    "090_oa_overtime.sql",
    "091_oa_certificate_loan.sql",
    "092_oa_asset_loan.sql",
    "093_oa_vehicle_dispatch.sql",
    "094_oa_visitor.sql",
    "095_capacity_and_erp_relation_query.sql",
    "096_erp_conversion_source_model.sql",
    "097_storage_relation_idempotency.sql",
    "098_search_document.sql",
    "099_poll.sql",
    "100_notification_broadcast.sql",
    "101_poll_scalability.sql",
    "102_poll_governance.sql",
    "103_drop_legacy_erp_document_relation.sql",
    "104_circle.sql",
    "105_circle_owner_transfer.sql",
    "106_circle_cursor_indexes.sql",
    "107_topic.sql",
    "108_topic_content_cursor.sql",
    "109_feed_following_cursor.sql",
    "110_content_mention.sql",
    "111_erp_budget.sql",
    "112_erp_rfq_supplier_quote_version.sql",
    "113_erp_rfq_award.sql",
    "114_erp_rfq_generate_po.sql",
    "115_work_item_projection.sql",
    "116_work_item_reconcile_and_purchaser.sql",
    "117_work_item_claim.sql",
    "118_work_item_action_semantics.sql",
    "119_operation_log_seek.sql",
    "120_login_log_seek.sql",
    "121_workflow_application_draft_backfill.sql",
    "122_chat_ai_roles.sql",
    "123_ai_platform_governance.sql",
    "124_job_sync_status.sql",
    "125_ai_assistant_workbench.sql",
    "126_feedback.sql",
    "127_literature.sql",
    "128_creative_asset.sql",
    "129_game_mod.sql",
    "130_literature_comments.sql",
    "131_partner_foundation.sql",
    "132_feedback_board.sql",
    "133_school_attendance_change_log.sql",
    "134_circle_governance_audit.sql",
    "135_topic_governance_audit.sql",
    "136_crm.sql",
    "137_qms.sql",
    "138_service_desk.sql",
    "139_document_download.sql",
    "140_drawing.sql",
    "141_wms_location.sql",
    "142_mes_execution.sql",
    "143_srm.sql",
    "144_hrm.sql",
    "145_tms.sql"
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

        Console.WriteLine($"Applying: {script}");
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

    var appliedSeedScripts = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    await using (var seedHistoryCommand = new NpgsqlCommand(
        "select script_name from sys_seed_migration",
        targetConnection))
    await using (var reader = await seedHistoryCommand.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            appliedSeedScripts.Add(reader.GetString(0));
        }
    }

    var pendingSeedScripts = seedScripts
        .Where(path => !appliedSeedScripts.Contains(Path.GetFileName(path)))
        .ToArray();

    // 本地管理员属于开发环境基础数据，不应依赖“是否还有新的 seed SQL”。
    // 即使所有 seed 都已执行，也允许通过显式环境变量补齐/重置 hui 的本地登录身份。
    await using (var administratorTransaction = await targetConnection.BeginTransactionAsync())
    {
        try
        {
            await EnsureLocalSeedAdministratorAsync(targetConnection, administratorTransaction);
            await administratorTransaction.CommitAsync();
        }
        catch
        {
            await administratorTransaction.RollbackAsync();
            throw;
        }
    }

    if (pendingSeedScripts.Length == 0)
    {
        Console.WriteLine("No pending seed scripts.");
    }
    else
    {
        Console.WriteLine($"Pending seed scripts: {pendingSeedScripts.Length}/{seedScripts.Length}");

        await using var seedTransaction = await targetConnection.BeginTransactionAsync();
        try
        {
            foreach (var path in pendingSeedScripts)
            {
                var seedFileName = Path.GetFileName(path);
                try
                {
                    var sql = await File.ReadAllTextAsync(path);
                    await using var command = new NpgsqlCommand(sql, targetConnection, seedTransaction);
                    command.CommandTimeout = 120;
                    await command.ExecuteNonQueryAsync();

                    await using var seedHistoryInsertCommand = new NpgsqlCommand(
                        "insert into sys_seed_migration (script_name, applied_at) values (@name, now()) on conflict do nothing",
                        targetConnection,
                        seedTransaction);
                    seedHistoryInsertCommand.Parameters.AddWithValue("name", seedFileName);
                    await seedHistoryInsertCommand.ExecuteNonQueryAsync();

                    Console.WriteLine($"Seeded: {seedFileName}");
                }
                catch (PostgresException ex)
                {
                    Console.Error.WriteLine($"Seed failed: {seedFileName} [{ex.SqlState}] {ex.MessageText}");
                    throw;
                }
            }

            await seedTransaction.CommitAsync();
        }
        catch
        {
            await seedTransaction.RollbackAsync();
            throw;
        }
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

static async Task EnsureLocalSeedAdministratorAsync(NpgsqlConnection connection, NpgsqlTransaction transaction)
{
    const string administratorExistsSql = """
        select exists (
            select 1
              from sys_user u
              join sys_user_role ur on ur.user_id = u.id
              join sys_role r on r.id = ur.role_id and r.enabled
              join sys_role_fixed_role rf on rf.role_id = r.id
              join sys_fixed_role fr on fr.id = rf.fixed_role_id and fr.code = 'ADMINISTRATOR'
             where u.state = 1
        )
        """;
    bool administratorExists;
    await using (var existsCommand = new NpgsqlCommand(administratorExistsSql, connection, transaction))
    {
        administratorExists = Convert.ToBoolean(await existsCommand.ExecuteScalarAsync());
    }

    var password = Environment.GetEnvironmentVariable("ASTER_SEED_ADMIN_PASSWORD");
    if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
    {
        // 已有管理员时保持原有安全口径：不碰现有账号，也不要求每次 --seed 都提供密码。
        if (administratorExists)
        {
            return;
        }

        throw new InvalidOperationException(
            "No ADMINISTRATOR user exists. Set ASTER_SEED_ADMIN_PASSWORD (at least 8 characters) before running --seed.");
    }

    var now = DateTimeOffset.UtcNow;
    var passwordHash = HashIdentityV3Password(password);
    var userId = await FindGuidAsync(connection, transaction,
        "select id from sys_user where account = 'hui' or login_name = 'hui' order by case when account = 'hui' then 0 else 1 end limit 1");

    if (userId == null)
    {
        userId = Guid.Parse("71000000-0000-0000-0000-000000000001");
        const string insertUserSql = """
            insert into sys_user
                (id, account, login_name, password_hash, state, remark, created_at)
            values
                (@id, 'hui', 'hui', @passwordHash, 1, 'DbInit --seed 本地开发管理员', @now)
            """;
        await using var insertUserCommand = new NpgsqlCommand(insertUserSql, connection, transaction);
        insertUserCommand.Parameters.AddWithValue("id", userId.Value);
        insertUserCommand.Parameters.AddWithValue("passwordHash", passwordHash);
        insertUserCommand.Parameters.AddWithValue("now", now);
        await insertUserCommand.ExecuteNonQueryAsync();
    }
    else
    {
        const string updateUserSql = """
            update sys_user
               set password_hash = @passwordHash,
                   state = 1,
                   remark = 'DbInit --seed 本地开发管理员',
                   updated_at = @now
             where id = @id
            """;
        await using var updateUserCommand = new NpgsqlCommand(updateUserSql, connection, transaction);
        updateUserCommand.Parameters.AddWithValue("id", userId.Value);
        updateUserCommand.Parameters.AddWithValue("passwordHash", passwordHash);
        updateUserCommand.Parameters.AddWithValue("now", now);
        await updateUserCommand.ExecuteNonQueryAsync();
    }

    const string upsertUserInfoSql = """
        insert into sys_user_info
            (user_id, name, nickname, name_en, avatar, gender, bio, language, created_at, updated_at)
        values
            (@userId, '本地管理员', 'hui', 'hui', '/api/v1/seed-assets/users/hui-avatar.png', 1, 'PEMS 本地开发管理员。', 'zh-CN', @now, @now)
        on conflict (user_id) do update
        set name = excluded.name,
            nickname = excluded.nickname,
            avatar = excluded.avatar,
            updated_at = excluded.updated_at
        """;
    await using (var command = new NpgsqlCommand(upsertUserInfoSql, connection, transaction))
    {
        command.Parameters.AddWithValue("userId", userId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    var orgId = await FindGuidAsync(connection, transaction,
        "select id from sys_organization where code = 'LOCAL' limit 1");
    if (orgId == null)
    {
        orgId = Guid.Parse("71000000-0000-0000-0000-000000000002");
        const string insertOrgSql = """
            insert into sys_organization
                (id, code, name, type, sort, enabled, remark, created_at)
            values
                (@id, 'LOCAL', '本地开发组织', 'company', 0, true, 'DbInit --seed', @now)
            """;
        await using var command = new NpgsqlCommand(insertOrgSql, connection, transaction);
        command.Parameters.AddWithValue("id", orgId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    var deptId = await FindGuidAsync(connection, transaction,
        "select id from sys_department where org_id = @orgId and code = 'DEV' limit 1",
        new NpgsqlParameter("orgId", orgId.Value));
    if (deptId == null)
    {
        deptId = Guid.Parse("71000000-0000-0000-0000-000000000003");
        const string insertDeptSql = """
            insert into sys_department
                (id, org_id, parent_id, code, name, sort, enabled, remark, created_at)
            values
                (@id, @orgId, null, 'DEV', '开发部', 0, true, 'DbInit --seed', @now)
            """;
        await using var command = new NpgsqlCommand(insertDeptSql, connection, transaction);
        command.Parameters.AddWithValue("id", deptId.Value);
        command.Parameters.AddWithValue("orgId", orgId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    const string userOrgSql = """
        insert into sys_user_organization(user_id, organization_id, is_primary, created_at)
        values (@userId, @orgId, true, @now)
        on conflict (user_id, organization_id) do update set is_primary = true
        """;
    await using (var command = new NpgsqlCommand(userOrgSql, connection, transaction))
    {
        command.Parameters.AddWithValue("userId", userId.Value);
        command.Parameters.AddWithValue("orgId", orgId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    const string employeeSql = """
        insert into sys_employee
            (id, user_id, org_id, top_dept_id, dept_id, employee_no, name, job_title, state, joined_at, created_at, updated_at)
        values
            (@id, @userId, @orgId, @deptId, @deptId, 'LOCAL-ADMIN', '本地管理员', '开发管理员', 1, @now, @now, @now)
        on conflict (org_id, user_id) do update
        set top_dept_id = excluded.top_dept_id,
            dept_id = excluded.dept_id,
            employee_no = excluded.employee_no,
            name = excluded.name,
            job_title = excluded.job_title,
            state = 1,
            updated_at = excluded.updated_at
        """;
    await using (var command = new NpgsqlCommand(employeeSql, connection, transaction))
    {
        command.Parameters.AddWithValue("id", Guid.Parse("71000000-0000-0000-0000-000000000004"));
        command.Parameters.AddWithValue("userId", userId.Value);
        command.Parameters.AddWithValue("orgId", orgId.Value);
        command.Parameters.AddWithValue("deptId", deptId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    var fixedRoleId = await FindGuidAsync(connection, transaction,
        "select id from sys_fixed_role where code = 'ADMINISTRATOR' limit 1");
    if (fixedRoleId == null)
    {
        throw new InvalidOperationException("Fixed role ADMINISTRATOR is missing. Apply database migrations before --seed.");
    }

    var roleId = await FindGuidAsync(connection, transaction,
        "select id from sys_role where code = 'LOCAL_ADMIN' limit 1");
    if (roleId == null)
    {
        roleId = Guid.Parse("71000000-0000-0000-0000-000000000005");
        const string insertRoleSql = """
            insert into sys_role(id, code, name, description, enabled, created_at)
            values (@id, 'LOCAL_ADMIN', '本地管理员', 'DbInit --seed 本地开发角色', true, @now)
            """;
        await using var command = new NpgsqlCommand(insertRoleSql, connection, transaction);
        command.Parameters.AddWithValue("id", roleId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    const string roleMappingSql = """
        insert into sys_role_fixed_role(role_id, fixed_role_id, created_at)
        values (@roleId, @fixedRoleId, @now)
        on conflict do nothing;

        insert into sys_user_role(user_id, role_id, created_at)
        values (@userId, @roleId, @now)
        on conflict do nothing;
        """;
    await using (var command = new NpgsqlCommand(roleMappingSql, connection, transaction))
    {
        command.Parameters.AddWithValue("roleId", roleId.Value);
        command.Parameters.AddWithValue("fixedRoleId", fixedRoleId.Value);
        command.Parameters.AddWithValue("userId", userId.Value);
        command.Parameters.AddWithValue("now", now);
        await command.ExecuteNonQueryAsync();
    }

    Console.WriteLine("Seeded local administrator: hui (password from ASTER_SEED_ADMIN_PASSWORD).");
}

static async Task<Guid?> FindGuidAsync(
    NpgsqlConnection connection,
    NpgsqlTransaction transaction,
    string sql,
    params NpgsqlParameter[] parameters)
{
    await using var command = new NpgsqlCommand(sql, connection, transaction);
    if (parameters.Length > 0)
    {
        command.Parameters.AddRange(parameters);
    }
    var value = await command.ExecuteScalarAsync();
    return value == null || value == DBNull.Value ? null : (Guid)value;
}

static string HashIdentityV3Password(string password)
{
    const int saltSize = 16;
    const int subkeySize = 32;
    const int iterationCount = 100_000;
    const uint prfHmacSha512 = 2;

    var salt = RandomNumberGenerator.GetBytes(saltSize);
    var subkey = Rfc2898DeriveBytes.Pbkdf2(
        password,
        salt,
        iterationCount,
        HashAlgorithmName.SHA512,
        subkeySize);

    var output = new byte[13 + salt.Length + subkey.Length];
    output[0] = 0x01;
    BinaryPrimitives.WriteUInt32BigEndian(output.AsSpan(1, 4), prfHmacSha512);
    BinaryPrimitives.WriteUInt32BigEndian(output.AsSpan(5, 4), (uint)iterationCount);
    BinaryPrimitives.WriteUInt32BigEndian(output.AsSpan(9, 4), (uint)saltSize);
    salt.CopyTo(output.AsSpan(13, salt.Length));
    subkey.CopyTo(output.AsSpan(13 + salt.Length, subkey.Length));
    return Convert.ToBase64String(output);
}
