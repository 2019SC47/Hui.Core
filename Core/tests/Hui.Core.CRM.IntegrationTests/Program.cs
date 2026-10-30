using System.Security.Claims;
using Hui.Core.CRM.Admin;
using Hui.Core.CRM.Admin.Controllers;
using Hui.Core.CRM.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_crm_test_" + Guid.NewGuid().ToString("N") + ".db");
var checks = 0;
using var db = new SqlSugarClient(new ConnectionConfig
{
    ConnectionString = "Data Source=" + databasePath,
    DbType = SqlSugar.DbType.Sqlite,
    IsAutoCloseConnection = true,
    InitKeyType = InitKeyType.Attribute
});
try
{
    db.CodeFirst.InitTables(typeof(CrmLead), typeof(CrmActivity), typeof(SEmployee));
    var orgId = Guid.NewGuid();
    var foreignOrgId = Guid.NewGuid();
    var actorId = Guid.NewGuid();
    var otherOwnerId = Guid.NewGuid();
    var departedUserId = Guid.NewGuid();
    var foreignUserId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = actorId, Name = "销售甲", EmployeeNo = "A01", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = otherOwnerId, Name = "销售乙", EmployeeNo = "A02", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = departedUserId, Name = "离职员工", EmployeeNo = "A03", State = 0 },
        new() { Id = Guid.NewGuid(), OrgId = foreignOrgId, UserId = foreignUserId, Name = "外组织", EmployeeNo = "B01", State = 1 }
    }).ExecuteCommandAsync();
    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new CrmLeadAdminService(db, work);
    SaveCrmLeadInput Lead(string title, Guid owner) => new()
    {
        Title = title, CompanyName = "示例企业", OwnerUserId = owner,
        ContactName = "联系人", ContactPhone = "测试电话", Description = "待跟进"
    };
    var created = await service.SaveLeadAsync(orgId, actorId, Lead("  新线索  ", actorId));
    Check(created.Revision == 1 && created.Id != Guid.Empty, "新增返回ID及版本");
    var detail = await service.GetLeadAsync(orgId, created.Id);
    Check(detail is { Title: "新线索", OwnerName: "销售甲", Revision: 1 }, "详情持久化及负责人回显");
    var foreignLead = await service.SaveLeadAsync(foreignOrgId, foreignUserId, Lead("外组织线索", foreignUserId));
    Check(await service.GetLeadAsync(orgId, foreignLead.Id) == null, "跨组织详情不可见");

    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, Lead("越界", foreignUserId)), "负责人跨组织拒绝");
    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, Lead("离职", departedUserId)), "离职负责人拒绝");
    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, Lead(" ", actorId)), "空白标题拒绝");
    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, Lead(new string('x', 201), actorId)), "超长标题拒绝");

    var second = await service.SaveLeadAsync(orgId, actorId, Lead("第二条", otherOwnerId));
    var statements = new List<string>();
    db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
    var page = await service.GetLeadsAsync(orgId, new CrmLeadQuery { PageIndex = 1, PageSize = 1 });
    db.Aop.OnLogExecuting = null;
    Check(page.TotalCount == 2 && page.Items.Count == 1 && page.Items.All(x => x.Id != foreignLead.Id), "分页及组织隔离");
    Check(statements.Count <= 3, "分页姓名回填至多三次查询，无逐条查询");
    var ownerPage = await service.GetLeadsAsync(orgId, new CrmLeadQuery { OwnerUserId = otherOwnerId });
    Check(ownerPage.TotalCount == 1 && ownerPage.Items[0].Id == second.Id, "负责人筛选");
    var keywordPage = await service.GetLeadsAsync(orgId, new CrmLeadQuery { Keyword = "新线索" });
    Check(keywordPage.TotalCount == 1 && keywordPage.Items[0].Id == created.Id, "线索关键字过滤");
    var owners = await service.GetOwnersAsync(orgId, new CrmOwnerQuery());
    Check(owners.TotalCount == 2 && owners.Items.All(x => x.UserId != departedUserId && x.UserId != foreignUserId), "负责人选项只含本组织有效员工");

    var edit = Lead("编辑后", otherOwnerId);
    edit.Id = created.Id;
    edit.ExpectedRevision = 1;
    var saved = await service.SaveLeadAsync(orgId, actorId, edit);
    Check(saved.Revision == 2 && (await service.GetLeadAsync(orgId, created.Id))?.OwnerName == "销售乙", "条件编辑递增版本");
    edit.Title = "旧版覆盖";
    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, edit), "旧版本不能覆盖");
    Check((await service.GetLeadAsync(orgId, created.Id))?.Title == "编辑后", "冲突后保留已保存内容");
    edit.Id = foreignLead.Id;
    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, edit), "跨组织编辑拒绝");
    edit.Id = created.Id;
    edit.ExpectedRevision = null;
    await ExpectBusinessAsync(() => service.SaveLeadAsync(orgId, actorId, edit), "编辑必须传当前版本");

    var command = new AddCrmActivityInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 2, Content = "  电话跟进  ",
        OccurredAt = DateTimeOffset.UtcNow.AddMinutes(-5)
    };
    var activity = await service.AddActivityAsync(orgId, actorId, created.Id, command);
    Check(!activity.Replayed && activity.LeadRevision == 3, "跟进保存并原子推进线索版本");
    var activityPage = await service.GetActivitiesAsync(orgId, created.Id, new PageRequest());
    Check(activityPage.TotalCount == 1 && activityPage.Items[0].Content == "电话跟进"
        && activityPage.Items[0].CreatedByName == "销售甲", "跟进分页与操作者回显");
    var replay = await service.AddActivityAsync(orgId, actorId, created.Id, command);
    Check(replay.Replayed && replay.Id == activity.Id && replay.LeadRevision == 3, "同命令同内容顺序重放返回原结果");
    Check(await db.Queryable<CrmActivity>().CountAsync() == 1, "重放不重复新增跟进");
    command.Content = "修改命令内容";
    await ExpectBusinessAsync(() => service.AddActivityAsync(orgId, actorId, created.Id, command), "重用命令不同内容拒绝");
    command.Content = "电话跟进";
    await ExpectBusinessAsync(() => service.AddActivityAsync(orgId, otherOwnerId, created.Id, command), "重用命令不同操作者拒绝");
    command.ExpectedRevision = 3;
    await ExpectBusinessAsync(() => service.AddActivityAsync(orgId, actorId, created.Id, command), "重用命令不同原版本拒绝");
    await ExpectBusinessAsync(() => service.AddActivityAsync(foreignOrgId, foreignUserId, created.Id, command), "跨组织跟进拒绝");
    await ExpectBusinessAsync(() => service.GetActivitiesAsync(foreignOrgId, created.Id, new PageRequest()), "跨组织跟进列表拒绝");
    command.CommandId = Guid.NewGuid();
    command.ExpectedRevision = 2;
    await ExpectBusinessAsync(() => service.AddActivityAsync(orgId, actorId, created.Id, command), "不同命令旧版本拒绝");
    Check((await service.GetLeadAsync(orgId, created.Id))?.Revision == 3 && await db.Queryable<CrmActivity>().CountAsync() == 1,
        "跟进冲突不留下部分写入");

    await work.BeginAsync();
    command.ExpectedRevision = 3;
    command.CommandId = Guid.NewGuid();
    var nested = await service.AddActivityAsync(orgId, actorId, created.Id, command);
    Check(work.IsActive && nested.LeadRevision == 4, "沿用外层工作单元而不自行提交");
    await work.RollbackAsync();
    Check((await service.GetLeadAsync(orgId, created.Id))?.Revision == 3 && await db.Queryable<CrmActivity>().CountAsync() == 1,
        "外层回滚撤销版本及跟进");

    await db.Ado.ExecuteCommandAsync("create trigger crm_fixture_failure before insert on crm_activity when new.content = '强制失败' begin select raise(abort, 'fixture'); end;");
    command.CommandId = Guid.NewGuid();
    command.Content = "强制失败";
    try
    {
        await service.AddActivityAsync(orgId, actorId, created.Id, command);
        throw new InvalidOperationException("未触发插入失败");
    }
    catch (Exception ex) when (ex.Message.Contains("fixture", StringComparison.Ordinal))
    {
        checks++;
    }
    Check(!work.IsActive && (await service.GetLeadAsync(orgId, created.Id))?.Revision == 3
        && await db.Queryable<CrmActivity>().CountAsync() == 1, "插入失败自动回滚线索版本");

    var controller = new CrmLeadAdminController(service)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetLeadsAsync(new CrmLeadQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("Uid", actorId.ToString())], "fixture"));
    var response = await controller.GetLeadsAsync(new CrmLeadQuery());
    Check(response.Success && response.Data?.TotalCount == 2, "控制器从claim提组织并保持统一响应");
    Console.WriteLine($"PASS CRM SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
    return 0;
}
finally
{
    db.Dispose();
    Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
    if (File.Exists(databasePath)) File.Delete(databasePath);
}

void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
    checks++;
}

async Task ExpectBusinessAsync(Func<Task> action, string message)
{
    try { await action(); }
    catch (UserFriendlyException) { checks++; return; }
    throw new InvalidOperationException(message);
}

