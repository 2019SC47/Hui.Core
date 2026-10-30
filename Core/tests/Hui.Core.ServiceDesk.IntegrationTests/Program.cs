using System.Security.Claims;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.ServiceDesk;
using Hui.Core.ServiceDesk.Admin;
using Hui.Core.ServiceDesk.Admin.Controllers;
using Hui.Core.ServiceDesk.Controllers;
using Hui.Core.ServiceDesk.Entities;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_sd_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(ServiceDeskRequest), typeof(ServiceDeskNote), typeof(SEmployee));
    var orgId = Guid.NewGuid();
    var foreignOrgId = Guid.NewGuid();
    var requesterId = Guid.NewGuid();
    var handlerId = Guid.NewGuid();
    var otherHandlerId = Guid.NewGuid();
    var managerId = Guid.NewGuid();
    var strangerId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var foreignUserId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = requesterId, Name = "员工甲", EmployeeNo = "A01", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = handlerId, Name = "员工乙", EmployeeNo = "A02", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = otherHandlerId, Name = "员工丙", EmployeeNo = "A03", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = managerId, Name = "管理员", EmployeeNo = "A04", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = strangerId, Name = "旁观者", EmployeeNo = "A05", State = 1 },
        new() { Id = Guid.NewGuid(), OrgId = orgId, UserId = departedId, Name = "离职员工", EmployeeNo = "A09", State = 0 },
        new() { Id = Guid.NewGuid(), OrgId = foreignOrgId, UserId = foreignUserId, Name = "外组织", EmployeeNo = "B01", State = 1 }
    }).ExecuteCommandAsync();
    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var user = new ServiceDeskRequestService(db, work);
    var admin = new ServiceDeskAdminService(db, work);

    var createCommand = Guid.NewGuid();
    var created = await user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = createCommand, Title = "  打印机无法连接  ", Description = "  三楼  "
    });
    Check(!created.Replayed && created.Revision == 1 && created.Id != Guid.Empty, "申请返回编号和版本");
    var detail = await user.GetMineAsync(orgId, requesterId, created.Id);
    Check(detail is { Title: "打印机无法连接", Description: "三楼", Status: "OPEN", RequesterName: "员工甲", AssigneeUserId: null, Revision: 1 },
        "申请详情持久化并回填提单人");
    var replay = await user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = createCommand, Title = "打印机无法连接", Description = "三楼"
    });
    Check(replay.Replayed && replay.Id == created.Id && replay.Revision == 1, "同命令同内容重放返回原申请");
    Check(await db.Queryable<ServiceDeskRequest>().CountAsync(x => x.Id == created.Id) == 1, "重放不重复新增申请");
    await ExpectMessageAsync(() => user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = createCommand, Title = "另一标题", Description = "三楼"
    }), "同一命令不能用于不同内容", "重用申请命令不同内容拒绝");
    await ExpectBusinessAsync(() => user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = " ", Description = "空"
    }), "空白标题拒绝");
    await ExpectBusinessAsync(() => user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = new string('题', 201)
    }), "超长标题拒绝");
    await ExpectMessageAsync(() => user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.Empty, Title = "无命令"
    }), "命令不能为空", "空命令拒绝");
    await ExpectMessageAsync(() => user.CreateAsync(orgId, departedId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = "离职申请"
    }), "在职员工", "离职员工不能申请");
    await ExpectMessageAsync(() => user.CreateAsync(orgId, foreignUserId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = "跨组织申请"
    }), "在职员工", "外组织员工不能在本组织申请");
    await ExpectMessageAsync(() => user.CreateAsync(orgId, outsiderId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = "非员工"
    }), "在职员工", "非员工不能申请");
    Check(!work.IsActive, "申请失败后工作单元已回滚");

    var other = await user.CreateAsync(orgId, strangerId, new CreateServiceDeskRequestInput
    {
        CommandId = createCommand, Title = "旁观者的申请"
    });
    Check(other.Id != created.Id, "不同提单人可以复用命令号");
    var foreign = await user.CreateAsync(foreignOrgId, foreignUserId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = "外组织申请"
    });
    var mine = await user.GetMineAsync(orgId, requesterId, new ServiceDeskRequestQuery());
    Check(mine.TotalCount == 1 && mine.Items.All(x => x.Id == created.Id), "用户只看见自己提交或被指派的申请");
    Check(await user.GetMineAsync(orgId, requesterId, other.Id) == null, "他人申请详情不可见");
    await ExpectMessageAsync(() => user.GetNotesAsync(orgId, requesterId, other.Id, new PageRequest()), "工单不存在", "他人处理记录不可读");
    var statements = new List<string>();
    db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
    var named = await user.GetMineAsync(orgId, requesterId, new ServiceDeskRequestQuery { PageIndex = 1, PageSize = 20 });
    db.Aop.OnLogExecuting = null;
    Check(named.Items.Count == 1 && named.Items[0].RequesterName == "员工甲" && statements.Count <= 3, "列表姓名一次回填");
    await ExpectMessageAsync(() => user.GetMineAsync(orgId, requesterId, new ServiceDeskRequestQuery { Status = "CLOSED" }),
        "状态不正确", "未知状态拒绝");

    var handlers = await admin.GetHandlersAsync(orgId, new ServiceDeskHandlerQuery());
    Check(handlers.TotalCount == 5 && handlers.Items.All(x => x.UserId != departedId && x.UserId != foreignUserId), "处理人选项只含本组织在职员工");
    var handlerKeyword = await admin.GetHandlersAsync(orgId, new ServiceDeskHandlerQuery { Keyword = "员工乙" });
    Check(handlerKeyword.TotalCount == 1 && handlerKeyword.Items[0].UserId == handlerId, "处理人关键字过滤");
    var adminPage = await admin.GetRequestsAsync(orgId, new ServiceDeskRequestQuery());
    Check(adminPage.TotalCount == 2 && adminPage.Items.All(x => x.Id != foreign.Id), "管理端看见本组织全部申请");
    Check(await admin.GetRequestAsync(orgId, foreign.Id) == null, "管理端跨组织详情不可见");
    var keywordPage = await admin.GetRequestsAsync(orgId, new ServiceDeskRequestQuery { Keyword = "打印机" });
    Check(keywordPage.TotalCount == 1 && keywordPage.Items[0].Id == created.Id, "管理端标题关键字过滤");

    await ExpectMessageAsync(() => admin.AddNoteAsync(orgId, managerId, created.Id, new AddServiceDeskNoteInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 1, Content = "还没人"
    }), "请先指派处理人", "未指派不能登记处理");
    Check((await user.GetMineAsync(orgId, requesterId, created.Id))?.Revision == 1, "拒绝处理不推进版本");

    var assignCommand = Guid.NewGuid();
    var assigned = await admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = assignCommand, ExpectedRevision = 1, AssigneeUserId = handlerId, Content = "  转给网络  "
    });
    Check(!assigned.Replayed && assigned.Revision == 2 && assigned.Status == "ASSIGNED", "首次指派进入已指派");
    detail = await user.GetMineAsync(orgId, requesterId, created.Id);
    Check(detail is { Status: "ASSIGNED", AssigneeName: "员工乙", Revision: 2 }, "指派后提单人可见处理人");
    Check((await user.GetMineAsync(orgId, handlerId, created.Id))?.Id == created.Id, "处理人可见被指派申请");
    Check(await user.GetMineAsync(orgId, strangerId, created.Id) == null, "无关员工仍不可见");
    var assignReplay = await admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = assignCommand, ExpectedRevision = 1, AssigneeUserId = handlerId, Content = "转给网络"
    });
    Check(assignReplay.Replayed && assignReplay.Revision == 2 && assignReplay.Status == "ASSIGNED", "同指派命令重放");
    Check(await db.Queryable<ServiceDeskNote>().CountAsync(x => x.RequestId == created.Id) == 1, "指派重放不重复写记录");
    await ExpectMessageAsync(() => admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = assignCommand, ExpectedRevision = 1, AssigneeUserId = otherHandlerId, Content = "转给网络"
    }), "同一命令不能用于不同内容", "重用指派命令更换处理人拒绝");
    await ExpectMessageAsync(() => admin.AssignAsync(orgId, handlerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = assignCommand, ExpectedRevision = 1, AssigneeUserId = handlerId, Content = "转给网络"
    }), "同一命令不能用于不同内容", "重用指派命令更换操作者拒绝");
    await ExpectMessageAsync(() => admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 1, AssigneeUserId = otherHandlerId, Content = "旧版本"
    }), "请刷新后重试", "旧版本不能指派");
    await ExpectMessageAsync(() => admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 2, AssigneeUserId = departedId, Content = "离职"
    }), "已离职", "不能指派离职员工");
    await ExpectMessageAsync(() => admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 2, AssigneeUserId = foreignUserId, Content = "外组织"
    }), "当前组织", "不能指派外组织员工");
    await ExpectMessageAsync(() => admin.AssignAsync(orgId, managerId, foreign.Id, new AssignServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 1, AssigneeUserId = handlerId, Content = "越界"
    }), "工单不存在", "不能指派其他组织的申请");
    Check((await admin.GetRequestAsync(orgId, created.Id)) is { Revision: 2, AssigneeUserId: var assignee } && assignee == handlerId
        && await db.Queryable<ServiceDeskNote>().CountAsync(x => x.RequestId == created.Id) == 1, "指派冲突不留下部分写入");

    var reassigned = await admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 2, AssigneeUserId = otherHandlerId, Content = "改派"
    });
    Check(!reassigned.Replayed && reassigned.Status == "ASSIGNED" && reassigned.Revision == 3, "已指派再次指派仍是已指派");

    var handleCommand = Guid.NewGuid();
    var handled = await admin.AddNoteAsync(orgId, managerId, created.Id, new AddServiceDeskNoteInput
    {
        CommandId = handleCommand, ExpectedRevision = 3, Content = "  已远程检查  "
    });
    Check(!handled.Replayed && handled.Status == "PROCESSING" && handled.Revision == 4, "首次处理进入处理中");
    var handleReplay = await admin.AddNoteAsync(orgId, managerId, created.Id, new AddServiceDeskNoteInput
    {
        CommandId = handleCommand, ExpectedRevision = 3, Content = "已远程检查"
    });
    Check(handleReplay.Replayed && handleReplay.Revision == 4 && handleReplay.Status == "PROCESSING", "同处理命令重放");
    await ExpectMessageAsync(() => admin.AddNoteAsync(orgId, managerId, created.Id, new AddServiceDeskNoteInput
    {
        CommandId = handleCommand, ExpectedRevision = 3, Content = "换成别的说明"
    }), "同一命令不能用于不同内容", "重用处理命令更换说明拒绝");
    var again = await admin.AddNoteAsync(orgId, managerId, created.Id, new AddServiceDeskNoteInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 4, Content = "等待配件"
    });
    Check(again.Status == "PROCESSING" && again.Revision == 5, "处理中继续登记仍是处理中");
    var during = await admin.AssignAsync(orgId, managerId, created.Id, new AssignServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), ExpectedRevision = 5, AssigneeUserId = handlerId, Content = "处理中改派"
    });
    Check(during.Status == "PROCESSING" && during.Revision == 6, "处理中改派不退回已指派");
    detail = await user.GetMineAsync(orgId, handlerId, created.Id);
    Check(detail is { Status: "PROCESSING", AssigneeUserId: var currentAssignee } && currentAssignee == handlerId, "改派后新处理人可见");
    var notes = await user.GetNotesAsync(orgId, requesterId, created.Id, new PageRequest());
    Check(notes.TotalCount == 5 && notes.Items.All(x => x.CreatedByName == "管理员"), "处理记录分页并回填操作者");
    Check(notes.Items.Any(x => x.Kind == "assign" && x.Content == "转给网络" && x.AssigneeUserId == handlerId && x.RequestRevision == 2),
        "指派记录保留处理人和版本");
    Check(notes.Items.Any(x => x.Kind == "handle" && x.Content == "已远程检查" && x.AssigneeUserId == null), "处理记录不改写处理人");
    await ExpectMessageAsync(() => user.GetNotesAsync(foreignOrgId, foreignUserId, created.Id, new PageRequest()), "工单不存在", "跨组织不能读处理记录");
    await ExpectMessageAsync(() => admin.GetNotesAsync(foreignOrgId, created.Id, new PageRequest()), "工单不存在", "管理端跨组织处理记录拒绝");
    var createAgain = await user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = createCommand, Title = "打印机无法连接", Description = "三楼"
    });
    Check(createAgain.Replayed && createAgain.Revision == 6, "申请命令重放返回当前版本");

    await work.BeginAsync();
    var nested = await user.CreateAsync(orgId, requesterId, new CreateServiceDeskRequestInput
    {
        CommandId = Guid.NewGuid(), Title = "外层事务中的申请"
    });
    Check(work.IsActive && !nested.Replayed, "沿用外层工作单元而不自行提交");
    await work.RollbackAsync();
    Check(!work.IsActive && await user.GetMineAsync(orgId, requesterId, nested.Id) == null, "外层回滚撤销申请");

    var beforeFail = await admin.GetRequestAsync(orgId, created.Id);
    await db.Ado.ExecuteCommandAsync("create trigger sd_fixture_failure before insert on sd_note when new.content = '强制失败' begin select raise(abort, 'fixture'); end;");
    try
    {
        await admin.AddNoteAsync(orgId, managerId, created.Id, new AddServiceDeskNoteInput
        {
            CommandId = Guid.NewGuid(), ExpectedRevision = beforeFail!.Revision, Content = "强制失败"
        });
        throw new InvalidOperationException("未触发插入失败");
    }
    catch (Exception ex) when (ContainsFixture(ex))
    {
        checks++;
    }
    var afterFail = await admin.GetRequestAsync(orgId, created.Id);
    Check(!work.IsActive && afterFail?.Revision == beforeFail!.Revision
        && await db.Queryable<ServiceDeskNote>().CountAsync(x => x.RequestId == created.Id) == 5, "插入失败自动回滚版本和处理记录");

    var userController = new ServiceDeskRequestController(user)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await userController.GetRequestsAsync(new ServiceDeskRequestQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    userController.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("sub", requesterId.ToString())], "fixture"));
    var userResponse = await userController.GetRequestsAsync(new ServiceDeskRequestQuery());
    Check(userResponse.Success && userResponse.Data?.TotalCount == 1, "用户端从sub提取操作者");
    var missing = await userController.GetRequestAsync(Guid.NewGuid());
    Check(missing.Result is NotFoundResult, "用户端不存在返回404");

    var adminController = new ServiceDeskAdminController(admin)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await adminController.GetRequestsAsync(new ServiceDeskRequestQuery()); throw new InvalidOperationException("管理端缺claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    adminController.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("Uid", managerId.ToString())], "fixture"));
    var adminResponse = await adminController.GetRequestsAsync(new ServiceDeskRequestQuery());
    Check(adminResponse.Success && adminResponse.Data?.TotalCount == 2, "管理端从claim提取组织");

    Console.WriteLine($"PASS ServiceDesk SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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

async Task ExpectMessageAsync(Func<Task> action, string contains, string message)
{
    try { await action(); }
    catch (UserFriendlyException ex) when (ex.Message.Contains(contains, StringComparison.Ordinal)) { checks++; return; }
    throw new InvalidOperationException(message);
}

static bool ContainsFixture(Exception ex)
{
    for (var current = ex; current != null; current = current.InnerException)
    {
        if (current.Message.Contains("fixture", StringComparison.Ordinal)) return true;
    }
    return false;
}
