using Hui.Core.Identifiers;
using Hui.Core.OA;
using Hui.Core.OA.Admin;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;

internal static class ExecutionNameChecks
{
    public static async Task RunAsync(SqlSugarClient db)
    {
        db.CodeFirst.InitTables(typeof(OaSeal), typeof(OaSealRequest), typeof(OaVisitorRequest));
        // CodeFirst不建立迁移083的部分唯一索引，测试必须保留正式约束。
        await db.Ado.ExecuteCommandAsync("create unique index uk_oa_seal_request_execute_command on oa_seal_request(org_id, execute_command_id) where execute_command_id is not null");
        var orgId = IdGenerator.New();
        var otherOrgId = IdGenerator.New();
        var employee = new SEmployee { Id = IdGenerator.New(), OrgId = orgId, Name = "接待员工", EmployeeNo = "EXEC-001" };
        await db.Insertable(employee).ExecuteCommandAsync();
        var users = Enumerable.Range(0, 4).Select(index => new SUser
        {
            Id = IdGenerator.New(), Account = "execution-account-" + index,
            LoginName = index == 3 ? " " : "execution-login-" + index,
            PasswordHash = "FIXTURE", State = (short)(index == 0 ? 0 : 1)
        }).ToArray();
        await db.Insertable(users).ExecuteCommandAsync();
        await db.Insertable(new[]
        {
            new SUserInfo { UserId = users[0].Id, Name = " 办理人姓名 ", Nickname = "昵称" },
            new SUserInfo { UserId = users[1].Id, Name = " ", Nickname = " 办理人昵称 " }
        }).ExecuteCommandAsync();
        var missingUser = IdGenerator.New();
        Guid?[] operatorIds = [users[0].Id, users[1].Id, users[2].Id, users[3].Id, missingUser, null];
        string?[] expectedNames = ["办理人姓名", "办理人昵称", users[2].LoginName, users[3].Account, null, null];
        var seal = new OaSeal { Id = IdGenerator.New(), OrgId = orgId, Code = "TEST", Name = "测试印章", KeeperEmployeeId = employee.Id };
        await db.Insertable(seal).ExecuteCommandAsync();
        var requests = operatorIds.Select((userId, index) => new OaSealRequest
        {
            Id = IdGenerator.New(), OrgId = orgId, EmployeeId = employee.Id, SealId = seal.Id,
            RequestNo = "SEAL-" + index, DocumentTitle = "测试用印", Copies = 2, UsedBy = userId,
            Status = OaRequestStatuses.Approved, CreatedAt = DateTime.UtcNow.AddMinutes(index)
        }).ToArray();
        var visitors = operatorIds.Select((userId, index) => new OaVisitorRequest
        {
            Id = IdGenerator.New(), OrgId = orgId, HostEmployeeId = employee.Id,
            RequestNo = "VISITOR-" + index, VisitorName = "访客", ArrivedByUserId = userId,
            LeftByUserId = operatorIds[(index + 1) % operatorIds.Length], CreatedAt = DateTime.UtcNow.AddMinutes(index)
        }).ToArray();
        await db.Insertable(requests).ExecuteCommandAsync();
        await db.Insertable(visitors).ExecuteCommandAsync();
        var service = new OaSealAdminService(db);
        var visitorService = new OaVisitorAdminService(db, null!);
        var checks = 0;
        void Check(bool passed, string label)
        {
            if (!passed) throw new InvalidOperationException(label);
            checks++;
        }
        var statements = new List<string>();
        db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
        try
        {
            var page = await service.GetRequestsAsync(orgId, new());
            Check(page.TotalCount == 6 && page.Items.Count == 6, "seal pagination");
            for (var index = 0; index < requests.Length; index++)
                Check(page.Items.Single(x => x.Id == requests[index].Id).UsedByName == expectedNames[index], "seal operator " + index);
            Check(statements.Count(sql => sql.Contains("sys_user")) == 1 && statements.Count == 3, "seal page uses one name batch");
            Check(!statements.Any(sql => sql.Contains("password_hash")), "seal projection excludes secrets");
            Check((await service.GetRequestAsync(orgId, requests[0].Id))?.UsedByName == expectedNames[0], "seal detail matches list");
            Check(await service.GetRequestAsync(otherOrgId, requests[0].Id) == null, "seal detail org isolation");
            Check((await service.GetRequestsAsync(otherOrgId, new())).TotalCount == 0, "seal list org isolation");
            statements.Clear();
            Check((await service.GetRequestsAsync(orgId, new() { PageIndex = 99 })).Items.Count == 0 &&
                  !statements.Any(sql => sql.Contains("sys_user")), "empty seal page skips names");
            statements.Clear();
            var visitorPage = await visitorService.GetListAsync(orgId, new());
            Check(visitorPage.TotalCount == 6 && visitorPage.Items.Count == 6, "visitor pagination");
            for (var index = 0; index < visitors.Length; index++)
            {
                var row = visitorPage.Items.Single(x => x.Id == visitors[index].Id);
                Check(row.ArrivedByUserId == operatorIds[index] && row.ArrivedByName == expectedNames[index] &&
                      row.LeftByUserId == operatorIds[(index + 1) % operatorIds.Length] &&
                      row.LeftByName == expectedNames[(index + 1) % expectedNames.Length], "visitor operators " + index);
            }
            Check(statements.Count(sql => sql.Contains("sys_user")) == 1 && statements.Count == 3, "visitor page combines operator names");
            Check(!statements.Any(sql => sql.Contains("password_hash")), "visitor projection excludes secrets");
            statements.Clear();
            Check((await visitorService.GetListAsync(orgId, new() { Keyword = "missing" })).Items.Count == 0 &&
                  !statements.Any(sql => sql.Contains("sys_user")), "empty visitor page skips names");
            Check((await visitorService.GetListAsync(otherOrgId, new())).TotalCount == 0, "visitor org isolation");
            Check((await service.GetRequestsAsync(orgId, new() { PageSize = 1 })).Items.Single().Id == requests[^1].Id,
                "seal order and page size preserved");
            Check((await visitorService.GetListAsync(orgId, new() { PageSize = 1 })).Items.Single().Id == visitors[^1].Id,
                "visitor order and page size preserved");

            var commandId = IdGenerator.New();
            await service.ExecuteAsync(orgId, users[0].Id, requests[0].Id, new() { CommandId = commandId, Copies = 1 });
            await service.ExecuteAsync(orgId, users[0].Id, requests[0].Id, new() { CommandId = commandId, Copies = 1, ExpectedRevision = 99 });
            var executed = await db.Queryable<OaSealRequest>().InSingleAsync(requests[0].Id);
            Check(executed.Revision == 1 && executed.ActualCopies == 1 && executed.ExecuteCommandId == commandId, "same request replay is idempotent");
            try
            {
                await service.ExecuteAsync(orgId, users[0].Id, requests[1].Id, new() { CommandId = commandId, Copies = 1 });
                Check(false, "cross request command rejected");
            }
            catch (UserFriendlyException error)
            {
                Check(error.Message == "执行命令ID已用于其他申请。", "cross request command uses business error");
            }
            Check((await db.Queryable<OaSealRequest>().InSingleAsync(requests[1].Id)).Revision == 0, "rejected command leaves request unchanged");
            var raceCommandId = IdGenerator.New();
            var injected = false;
            using var competitor = new SqlSugarClient(new ConnectionConfig
            {
                ConnectionString = db.CurrentConnectionConfig.ConnectionString,
                DbType = DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute
            });
            db.Aop.OnLogExecuting = (sql, _) =>
            {
                if (injected || !sql.TrimStart().StartsWith("UPDATE", StringComparison.OrdinalIgnoreCase)) return;
                injected = true;
                // 在前置检查与UPDATE之间让另一连接占用命令，稳定复现唯一索引竞争。
                competitor.Updateable<OaSealRequest>().SetColumns(x => x.ExecuteCommandId == raceCommandId)
                    .Where(x => x.Id == requests[2].Id).ExecuteCommand();
            };
            try
            {
                await service.ExecuteAsync(orgId, users[0].Id, requests[1].Id, new() { CommandId = raceCommandId, Copies = 1 });
                Check(false, "racing command rejected");
            }
            catch (UserFriendlyException error)
            {
                Check(injected && error.Message == "执行命令ID已用于其他申请。", "unique index race becomes business error");
            }
            db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
            Check((await db.Queryable<OaSealRequest>().InSingleAsync(requests[1].Id)).Revision == 0, "race failure leaves target unchanged");
            var otherRequest = new OaSealRequest { Id = IdGenerator.New(), OrgId = otherOrgId, SealId = IdGenerator.New(),
                Status = OaRequestStatuses.Approved, Copies = 1 };
            await db.Insertable(new OaSeal { Id = otherRequest.SealId, OrgId = otherOrgId, Code = "OTHER", Name = "其他组织印章" }).ExecuteCommandAsync();
            await db.Insertable(otherRequest).ExecuteCommandAsync();
            await service.ExecuteAsync(otherOrgId, users[0].Id, otherRequest.Id, new() { CommandId = commandId, Copies = 1 });
            Check((await db.Queryable<OaSealRequest>().InSingleAsync(otherRequest.Id)).Revision == 1, "command uniqueness scoped by org");
            Console.WriteLine($"PASS {checks} execution operator and command checks.");
        }
        finally
        {
            db.Aop.OnLogExecuting = null;
        }
    }
}
