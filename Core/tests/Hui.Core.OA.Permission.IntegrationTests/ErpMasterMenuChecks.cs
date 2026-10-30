using Hui.Core.Identifiers;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Hui.Core.System.Menus;
using SqlSugar;

internal static class ErpMasterMenuChecks
{
    public static async Task<int> RunAsync(SqlSugarClient db, Func<string, Task> execute)
    {
        var checks = 0;
        void Check(bool passed, string label)
        {
            if (!passed) throw new InvalidOperationException(label);
            checks++;
        }
        var sql = await File.ReadAllTextAsync("Core/sql/066_erp_master_data.sql");
        await execute(sql[sql.IndexOf("with menu_data", StringComparison.Ordinal)..]);
        await execute(await File.ReadAllTextAsync("Core/sql/seed/027_adminweb_erp_menu_cleanup.sql"));
        var before = await db.Queryable<SMenu>().Where(x => x.BusinessSystemCode == "erp").ToListAsync();
        var patch = await File.ReadAllTextAsync("Core/sql/seed/124_adminweb_erp_master_menu_enable.sql");
        await execute(patch);
        var after = await db.Queryable<SMenu>().Where(x => x.BusinessSystemCode == "erp").ToListAsync();
        var codes = new[] { "erp.master.project", "erp.master.uom", "erp.master.currency", "erp.master.material-category", "erp.master.material", "erp.master.warehouse" };
        foreach (var code in codes)
        {
            var row = after.Single(x => x.SystemCode == "admin" && x.Code == code);
            Check(row.Visible && row.Enabled, "menu enabled " + code);
            Check(File.Exists(Path.Combine("AdminWeb/src/views", row.Component + ".vue")), "component exists " + code);
        }
        Check(after.Count == before.Count && after.All(row => before.Any(old => old.Id == row.Id &&
            old.ParentId == row.ParentId && old.PermissionCode == row.PermissionCode && old.Component == row.Component &&
            old.Route == row.Route)), "menu identity and contracts preserved");
        Check(after.Where(x => x.SystemCode == "admin" && (x.Code == "erp.master.supplier" || x.Code == "erp.master.customer"))
            .All(x => !x.Enabled && !x.Visible), "supplier and customer stay hidden");
        Check(after.Where(x => x.SystemCode == "extjs").All(row => before.Any(old => old.Id == row.Id &&
            old.Enabled == row.Enabled && old.Visible == row.Visible)), "extjs unchanged");

        var userId = IdGenerator.New();
        var roleId = IdGenerator.New();
        await db.Insertable(new SRole { Id = roleId, Code = "ERP_MENU_FIXTURE", Name = "项目查看员", Enabled = true }).ExecuteCommandAsync();
        await db.Insertable(new SUserRole { UserId = userId, RoleId = roleId }).ExecuteCommandAsync();
        await db.Insertable(new SRolePerm { RoleId = roleId, PermCode = "erp.master.project" }).ExecuteCommandAsync();
        var permissions = new UserPermissionService(db);
        var service = new MenuService(db, permissions);
        var tree = await service.GetMyTreeAsync("admin", userId, "erp");
        Check(tree.Single().Children.Count == 1 && tree.Single().Children.Single().Code == "erp.master.project", "ordinary role only sees granted leaf");
        Check((await service.GetMyTreeAsync("admin", IdGenerator.New(), "erp")).Count == 0, "ungranted user sees no erp menus");
        Check(!await permissions.HasPermissionCodeAsync(userId, "erp.master.material"), "seed grants no extra permissions");
        await execute(patch);
        Check((await db.Queryable<SMenu>().Where(x => x.BusinessSystemCode == "erp").ToListAsync()).Count == before.Count,
            "seed replay creates no duplicates");
        Console.WriteLine($"PASS {checks} ERP master menu checks.");
        return checks;
    }
}
