using System.Text.Json;
using Npgsql;

var stage = "configuration";
try
{
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
    var settings = new NpgsqlConnectionStringBuilder(secrets.RootElement.GetProperty("Database:ConnectionString").GetString());
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    await using var connection = new NpgsqlConnection(settings.ConnectionString);
    await connection.OpenAsync();
    var checks = 0;
    var root = Path.GetFullPath("Core/sql/seed");
    var fixedSql = (await File.ReadAllTextAsync(Path.Combine(root, "055_extjs_erp_stock_oa_meeting_menu.sql"))).Replace("\r\n", "\n");
    var migrationStart = fixedSql.IndexOf("-- 取消会议从过渡菜单迁到正式菜单", StringComparison.Ordinal);
    var migrationEnd = fixedSql.IndexOf("with button_data", migrationStart, StringComparison.Ordinal);
    var originalSql = fixedSql.Remove(migrationStart, migrationEnd - migrationStart)
        .Replace("coalesce(current_button.id, md5('aster.button.extjs.' || button.menu_code || '.' || button.code)::uuid)", "md5('aster.button.extjs.' || button.code)::uuid")
        .Replace("  left join sys_menu_button current_button on current_button.menu_id = menu.id and current_button.code = button.code\n", "");
    foreach (var scenario in new[] { "old-only", "new-only", "both", "neither" })
    {
        stage = scenario;
        await using var transaction = await connection.BeginTransactionAsync();
        var schema = "seed_test_" + Guid.NewGuid().ToString("N");
        async Task ExecuteAsync(string sql)
        {
            await using var command = new NpgsqlCommand(sql, connection, transaction);
            await command.ExecuteNonQueryAsync();
        }
        async Task<object?> ScalarAsync(string sql)
        {
            await using var command = new NpgsqlCommand(sql, connection, transaction);
            return await command.ExecuteScalarAsync();
        }
        void Check(bool condition, string label)
        {
            if (!condition) throw new InvalidOperationException(label);
            checks++;
            Console.WriteLine("PASS " + scenario + " " + label);
        }
        await ExecuteAsync($"create schema {schema}; set local search_path to {schema};");
        foreach (var table in new[] { "sys_menu", "sys_menu_button", "sys_function_action", "sys_role", "sys_role_permission", "sys_api_action" })
            await ExecuteAsync($"create table {table} (like public.{table} including all); insert into {table} select * from public.{table};");
        await ExecuteAsync(await File.ReadAllTextAsync(Path.Combine(root, "036_extjs_erp_oa_school_permissions.sql")));
        await ExecuteAsync("delete from sys_menu_button where code='oa.meeting.cancel';");
        var oldId = Guid.NewGuid();
        var newId = Guid.NewGuid();
        var oldApi = Guid.NewGuid();
        var newApi = Guid.NewGuid();
        if (scenario is "old-only" or "both")
            await ExecuteAsync($"insert into sys_menu_button(id,menu_id,code,name,api_action_id,created_at) select '{oldId}',id,'oa.meeting.cancel','old','{oldApi}',now() from sys_menu where system_code='extjs' and code='oa.meeting.view';");
        await ExecuteAsync("insert into sys_menu(id,system_code,business_system_code,code,name,sort,visible,enabled,created_at) values (md5('aster.menu.extjs.oa.meeting')::uuid,'extjs','oa','oa.meeting','meeting',1,true,true,now()) on conflict(system_code,code) do nothing;");
        if (scenario is "new-only" or "both")
            await ExecuteAsync($"insert into sys_menu_button(id,menu_id,code,name,api_action_id,created_at) select '{newId}',id,'oa.meeting.cancel','new','{newApi}',now() from sys_menu where system_code='extjs' and code='oa.meeting';");
        var permissionsBefore = Convert.ToInt64(await ScalarAsync("select count(*) from sys_role_permission where permission_code='oa.meeting.cancel'"));
        await ExecuteAsync(fixedSql);
        var query = "select b.id from sys_menu_button b join sys_menu m on m.id=b.menu_id where m.system_code='extjs' and m.code='oa.meeting' and b.code='oa.meeting.cancel' and b.enabled";
        var expectedId = scenario is "new-only" or "both" ? newId : scenario == "old-only" ? oldId : (Guid)(await ScalarAsync(query))!;
        Check(Equals(await ScalarAsync(query), expectedId), "canonical ID preserved");
        if (scenario != "neither")
            Check(Equals(await ScalarAsync("select api_action_id from sys_menu_button where id='" + expectedId + "'"), scenario is "new-only" or "both" ? newApi : oldApi), "API binding preserved");
        Check(Convert.ToInt64(await ScalarAsync("select count(*) from sys_menu_button b join sys_menu m on m.id=b.menu_id where m.system_code='extjs' and m.code='oa.meeting.view' and b.code='oa.meeting.cancel' and b.enabled")) == 0, "no enabled transitional button");
        Check(Convert.ToInt64(await ScalarAsync("select count(*) from sys_role_permission where permission_code='oa.meeting.cancel'")) == permissionsBefore, "role permissions unchanged");
        await ExecuteAsync(fixedSql);
        Check(Equals(await ScalarAsync(query), expectedId), "repeat preserves canonical ID");
        await ExecuteAsync(await File.ReadAllTextAsync(Path.Combine(root, "036_extjs_erp_oa_school_permissions.sql")));
        await ExecuteAsync(fixedSql);
        Check(Equals(await ScalarAsync(query), expectedId), "036 replay after migration preserves canonical ID");
        await ExecuteAsync("insert into sys_menu(id,system_code,business_system_code,code,name,icon,created_at) values " +
            "(md5('fixture.icon.extjs.app')::uuid,'extjs','platform','workflow.applications','app','x-fa fa-diagram-project',now())," +
            "(md5('fixture.icon.extjs.instance')::uuid,'extjs','platform','workflow.instances','instance','x-fa fa-list-check',now())," +
            "(md5('fixture.icon.admin.instance')::uuid,'admin','platform','workflow.instances','instance','x-fa fa-list-check',now()) " +
            "on conflict(system_code,code) do update set icon=excluded.icon;");
        await ExecuteAsync("update sys_menu set icon='x-fa fa-arrows-rotate' where system_code='extjs' and code='school.student.academic-change';");
        var iconsSql = await File.ReadAllTextAsync(Path.Combine(root, "103_extjs_menu_icon_fa5.sql"));
        await ExecuteAsync(iconsSql);
        await ExecuteAsync(iconsSql);
        Check(Convert.ToInt64(await ScalarAsync("select count(*) from sys_menu where system_code='extjs' and " +
            "((code='workflow.applications' and icon='x-fa fa-project-diagram') or " +
            "(code='workflow.instances' and icon='x-fa fa-tasks') or " +
            "(code='school.student.academic-change' and icon='x-fa fa-sync-alt'))")) == 3,
            "FA5 icon patch and repeat");
        Check(Equals(await ScalarAsync("select icon from sys_menu where system_code='admin' and code='workflow.instances'"), "x-fa fa-list-check"),
            "icon patch does not change other clients");
        await ExecuteAsync("update sys_menu set icon='x-fa fa-star' where system_code='extjs' and code='workflow.instances';");
        await ExecuteAsync(iconsSql);
        Check(Equals(await ScalarAsync("select icon from sys_menu where system_code='extjs' and code='workflow.instances'"), "x-fa fa-star"),
            "icon patch preserves custom icon");
        if (scenario == "neither")
        {
            await ExecuteAsync("delete from sys_menu_button where code='oa.meeting.cancel';");
            await ExecuteAsync(await File.ReadAllTextAsync(Path.Combine(root, "036_extjs_erp_oa_school_permissions.sql")));
            await ExecuteAsync("insert into sys_menu_button(id,menu_id,code,name,created_at) select md5('aster.button.extjs.oa.meeting.cancel')::uuid,id,'oa.meeting.cancel','original 036 fixture',now() from sys_menu where system_code='extjs' and code='oa.meeting.view';");
            await ExecuteAsync("savepoint original_script;");
            var reproduced = false;
            try { await ExecuteAsync(originalSql); }
            catch (PostgresException error) when (error.SqlState == "23505" && error.ConstraintName == "sys_menu_button_pkey") { reproduced = true; }
            await ExecuteAsync("rollback to savepoint original_script;");
            Check(reproduced, "original 036 -> 055 primary key conflict reproduced");
            await ExecuteAsync(fixedSql);
            foreach (var file in new[] { "037_extjs_game_menu.sql", "047_extjs_erp_sales_stock_menu.sql", "062_adminweb_erp_stock_finance_menu.sql", "064_adminweb_erp_sales_contract_menu.sql", "073_adminweb_school_teaching_menu.sql", "074_adminweb_school_teaching_operation_menu.sql", "077_school_teaching_operation_permission_alignment.sql", "079_adminweb_oa_admin_resources_menu.sql" })
            {
                await ExecuteAsync(await File.ReadAllTextAsync(Path.Combine(root, file)));
                Check(true, "related seed " + file);
            }
        }
        await transaction.RollbackAsync();
    }
    Console.WriteLine($"PASS {checks} checks; isolated transactions rolled back; public unchanged.");
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}");
    if (error is PostgresException postgres)
        Console.Error.WriteLine($"SQLSTATE={postgres.SqlState}; constraint={postgres.ConstraintName}; {postgres.MessageText}");
    return 1;
}
