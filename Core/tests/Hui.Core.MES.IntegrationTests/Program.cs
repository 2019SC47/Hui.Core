using System.Security.Claims;
using Hui.Core.ERP.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.MES;
using Hui.Core.MES.Admin;
using Hui.Core.MES.Admin.Controllers;
using Hui.Core.MES.Controllers;
using Hui.Core.MES.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_mes_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(ErpMaterial), typeof(SEmployee), typeof(MesWorkOrder), typeof(MesOperationTask), typeof(MesReportDraft), typeof(MesCommand));
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var plannerId = Guid.NewGuid();
    var workerId = Guid.NewGuid();
    var otherWorkerId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    var uomId = Guid.NewGuid();
    var materialId = Guid.NewGuid();
    var disabledMaterialId = Guid.NewGuid();
    var foreignMaterialId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        Employee(orgId, plannerId, "计划甲"),
        Employee(orgId, workerId, "操作乙"),
        Employee(orgId, otherWorkerId, "操作丙"),
        Employee(orgId, departedId, "离职"),
        Employee(otherOrgId, outsiderId, "外组织")
    }).ExecuteCommandAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == departedId).ExecuteCommandAsync();
    await db.Insertable(new List<ErpMaterial>
    {
        Material(materialId, orgId, uomId, "M-100", "壳体", "A1", true),
        Material(disabledMaterialId, orgId, uomId, "M-200", "停用件", null, false),
        Material(foreignMaterialId, otherOrgId, uomId, "M-900", "外组织物料", null, true)
    }).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var admin = new MesWorkOrderAdminService(db, work);
    var mobile = new MesOperationService(db, work);
    var command = Guid.NewGuid();
    await ExpectAsync(() => admin.SaveAsync(orgId, departedId, Create(command, materialId, workerId)), "在职员工", "离职员工不能建单");
    await ExpectAsync(() => admin.SaveAsync(orgId, outsiderId, Create(command, materialId, workerId)), "在职员工", "外组织员工不能建单");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.Empty, materialId, workerId)), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), foreignMaterialId, workerId)), "物料不存在", "外组织物料拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, workerId, " ")), "工单号不能为空", "空工单号拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, workerId, new string('单', 51))), "工单号过长", "超长工单号拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, workerId, plannedQty: 0)), "计划数量必须大于0", "计划数量拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, departedId)), "负责人不是", "离职负责人拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, workerId, plannedQty: 1.23456m)), "小数位过多", "计划数量精度拒绝");

    await work.BeginAsync();
    await admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, workerId, "WO-ROLLBACK"));
    await work.RollbackAsync();
    Check(await db.Queryable<MesWorkOrder>().CountAsync() == 0, "外层事务回滚不留工单");

    var created = await admin.SaveAsync(orgId, plannerId, Create(command, materialId, workerId, " WO-01 ", " OP-10 ", " 组装 ", 2.5m, " 首单 "));
    Check(!created.Replayed && created.Revision == 1 && created.Status == "draft", "新建草稿工单");
    var detail = await admin.GetAsync(orgId, created.Id);
    Check(detail is { OrderNo: "WO-01", MaterialCode: "M-100", MaterialName: "壳体", Specification: "A1", PlannedQty: 2.5m, Sequence: 10, OperationNo: "OP-10", OperationName: "组装", Note: "首单", AssigneeName: "操作乙", ReportRevision: 0, GoodQty: null }
        && detail.BaseUomId == uomId && detail.TaskId == created.TaskId, "快照工序与空报工");
    var replay = await admin.SaveAsync(orgId, plannerId, Create(command, materialId, workerId, "WO-01", "OP-10", "组装", 2.5m, "首单"));
    Check(replay.Replayed && replay.Id == created.Id && replay.TaskId == created.TaskId, "同命令同内容重放");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(command, materialId, workerId, "WO-01", "OP-10", "组装", 3m)), "同一命令不能用于不同内容", "重用命令拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), materialId, workerId, "WO-01")), "工单号已存在", "工单号唯一");
    Check(await admin.GetAsync(otherOrgId, created.Id) == null, "其他组织看不到工单");

    var disabled = await admin.SaveAsync(orgId, plannerId, Create(Guid.NewGuid(), disabledMaterialId, workerId, "WO-OFF", plannedQty: 1m));
    Check(disabled.Revision == 1, "停用物料仍可建草稿");
    var list = await admin.GetListAsync(orgId, new MesWorkOrderQuery { Keyword = "壳体" });
    Check(list.TotalCount == 1 && list.Items[0].Id == created.Id, "关键字命中物料名称");
    Check((await admin.GetListAsync(orgId, new MesWorkOrderQuery { MaterialId = disabledMaterialId })).TotalCount == 1, "可按物料筛选");
    Check((await admin.GetListAsync(otherOrgId, new MesWorkOrderQuery())).TotalCount == 0, "列表不跨组织");
    await ExpectAsync(() => admin.GetListAsync(orgId, new MesWorkOrderQuery { Status = "released" }), "状态不正确", "未知状态拒绝");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Update(created.Id, Guid.NewGuid(), 2, materialId, workerId)), "请刷新后重试", "旧版本拒绝");

    var updated = await admin.SaveAsync(orgId, plannerId, Update(created.Id, Guid.NewGuid(), 1, materialId, otherWorkerId, "WO-01", "OP-10", "组装", 4m, null));
    Check(!updated.Replayed && updated.Revision == 2 && updated.TaskId == created.TaskId, "修改草稿提升乐观锁");
    var updatedDetail = await admin.GetAsync(orgId, created.Id);
    Check(updatedDetail is { PlannedQty: 4m, Note: null, AssigneeUserId: var assignee, AssigneeName: "操作丙", ReportRevision: 0 } && assignee == otherWorkerId, "修改负责人和清空备注");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Update(created.Id, Guid.NewGuid(), 2, foreignMaterialId, otherWorkerId)), "物料不能修改", "不能改物料");
    await ExpectAsync(() => admin.SaveAsync(orgId, plannerId, Update(created.Id, Guid.NewGuid(), 2, materialId, otherWorkerId, "WO-02")), "工单号不能修改", "不能改工单号");
    await db.Updateable<ErpMaterial>().SetColumns(x => x.Name == "壳体-改名").Where(x => x.Id == materialId).ExecuteCommandAsync();
    Check((await admin.GetAsync(orgId, created.Id))!.MaterialName == "壳体", "物料改名不回写快照");

    await admin.SaveAsync(orgId, plannerId, Update(created.Id, Guid.NewGuid(), 2, materialId, workerId, "WO-01", "OP-10", "组装", 4m));
    var mine = await mobile.GetMyTasksAsync(orgId, workerId, new MesOperationQuery { Keyword = "WO-01" });
    Check(mine.TotalCount == 1 && mine.Items[0].Id == created.TaskId && mine.Items[0].AssigneeName == "操作乙" && mine.Items[0].GoodQty == null, "负责人看到自己的任务");
    Check((await mobile.GetMyTasksAsync(orgId, otherWorkerId, new MesOperationQuery())).TotalCount == 0, "其他操作工看不到该任务");
    Check(await mobile.GetMyTaskAsync(orgId, otherWorkerId, created.TaskId) == null, "非负责人详情为空");
    await ExpectAsync(() => mobile.SaveReportAsync(orgId, otherWorkerId, created.TaskId, Report(Guid.NewGuid(), 0, 1, 0, 0)), "不是你的工序任务", "非负责人不能报工");
    await ExpectAsync(() => mobile.SaveReportAsync(orgId, departedId, created.TaskId, Report(Guid.NewGuid(), 0, 1, 0, 0)), "在职员工", "离职不能报工");
    await ExpectAsync(() => mobile.SaveReportAsync(orgId, workerId, created.TaskId, Report(Guid.NewGuid(), 0, -1, 0, 0)), "合格数量不能为负", "负数报工拒绝");

    var reportCommand = Guid.NewGuid();
    var reported = await mobile.SaveReportAsync(orgId, workerId, created.TaskId, Report(reportCommand, 0, 3.5m, 0.25m, 0, " 首报 "));
    Check(!reported.Replayed && reported.Revision == 1 && reported.Status == "draft", "保存报工草稿");
    var task = await mobile.GetMyTaskAsync(orgId, workerId, created.TaskId);
    var orderAfterReport = await admin.GetAsync(orgId, created.Id);
    Check(task is { GoodQty: 3.5m, ScrapQty: 0.25m, ReworkQty: 0, ReportNote: "首报", ReportRevision: 1, OrderRevision: 3, Status: "draft" }
        && orderAfterReport is { Revision: 3, Status: "draft", GoodQty: 3.5m }, "报工不推进工单版本");
    var reportReplay = await mobile.SaveReportAsync(orgId, workerId, created.TaskId, Report(reportCommand, 0, 3.5m, 0.25m, 0, "首报"));
    Check(reportReplay.Replayed && reportReplay.Revision == 1 && await db.Queryable<MesReportDraft>().CountAsync(x => x.TaskId == created.TaskId) == 1, "报工重放不新增草稿");
    await ExpectAsync(() => mobile.SaveReportAsync(orgId, workerId, created.TaskId, Report(reportCommand, 1, 1, 0, 0)), "同一命令不能用于不同内容", "报工命令不能换内容");
    await ExpectAsync(() => mobile.SaveReportAsync(orgId, workerId, created.TaskId, Report(Guid.NewGuid(), 9, 1, 0, 0)), "请刷新后重试", "旧报工版本拒绝");
    var cleared = await mobile.SaveReportAsync(orgId, workerId, created.TaskId, Report(Guid.NewGuid(), 1, 3.5m, 0.25m, 1m, null));
    Check(cleared.Revision == 2 && (await mobile.GetMyTaskAsync(orgId, workerId, created.TaskId)) is { ReportNote: null, ReworkQty: 1m, OrderRevision: 3 }, "清空报工备注且工单仍不升版");

    await admin.SaveAsync(orgId, plannerId, Update(created.Id, Guid.NewGuid(), 3, materialId, otherWorkerId, "WO-01", "OP-20", "检验", 4m));
    Check(await mobile.GetMyTaskAsync(orgId, workerId, created.TaskId) == null, "改派后原负责人不可见");
    var moved = await mobile.GetMyTaskAsync(orgId, otherWorkerId, created.TaskId);
    Check(moved is { OperationNo: "OP-20", OperationName: "检验", GoodQty: 3.5m, ReworkQty: 1m, ReportRevision: 2 }, "改派保留报工草稿");
    Check((await admin.GetAsync(orgId, created.Id))!.Revision == 4, "改派提升工单版本");

    var controller = new MesWorkOrderAdminController(admin)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetListAsync(new MesWorkOrderQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("sub", plannerId.ToString())], "fixture"));
    var page = await controller.GetListAsync(new MesWorkOrderQuery());
    Check(page.Success && page.Data?.TotalCount == 2, "控制器从sub和OrgId读取范围");
    var missing = await controller.GetAsync(Guid.NewGuid());
    Check(missing.Result is NotFoundResult, "不存在的工单返回404");

    var mobileController = new MesOperationController(mobile)
    {
        ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(
                    [new Claim("OrgId", orgId.ToString()), new Claim("Uid", otherWorkerId.ToString())], "fixture"))
            }
        }
    };
    var mobilePage = await mobileController.GetListAsync(new MesOperationQuery());
    Check(mobilePage.Success && mobilePage.Data?.TotalCount == 1, "工作端控制器只返回当前用户任务");

    Console.WriteLine($"PASS MES SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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

async Task ExpectAsync(Func<Task> action, string contains, string message)
{
    try
    {
        await action();
        throw new InvalidOperationException(message);
    }
    catch (UserFriendlyException ex) when (ex.Message.Contains(contains, StringComparison.Ordinal))
    {
        checks++;
    }
}

static SaveMesWorkOrderInput Create(Guid commandId, Guid materialId, Guid assigneeId, string orderNo = "WO-01", string operationNo = "OP-10", string operationName = "组装", decimal plannedQty = 1m, string? note = null) => new()
{
    CommandId = commandId,
    ExpectedRevision = 0,
    OrderNo = orderNo,
    MaterialId = materialId,
    PlannedQty = plannedQty,
    OperationNo = operationNo,
    OperationName = operationName,
    AssigneeUserId = assigneeId,
    Note = note
};

static SaveMesWorkOrderInput Update(Guid id, Guid commandId, int expectedRevision, Guid materialId, Guid assigneeId, string orderNo = "WO-01", string operationNo = "OP-10", string operationName = "组装", decimal plannedQty = 4m, string? note = "首单") => new()
{
    Id = id,
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    OrderNo = orderNo,
    MaterialId = materialId,
    PlannedQty = plannedQty,
    OperationNo = operationNo,
    OperationName = operationName,
    AssigneeUserId = assigneeId,
    Note = note
};

static SaveMesReportInput Report(Guid commandId, int expectedRevision, decimal goodQty, decimal scrapQty, decimal reworkQty, string? note = null) => new()
{
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    GoodQty = goodQty,
    ScrapQty = scrapQty,
    ReworkQty = reworkQty,
    Note = note
};

static SEmployee Employee(Guid orgId, Guid userId, string name) => new()
{
    Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Name = name, EmployeeNo = name, State = 1, CreatedAt = DateTime.UtcNow
};

static ErpMaterial Material(Guid id, Guid orgId, Guid uomId, string code, string name, string? specification, bool enabled) => new()
{
    Id = id, OrgId = orgId, Code = code, Name = name, Specification = specification, BaseUomId = uomId,
    StockManaged = true, SafetyStock = 0, Enabled = enabled, CreatedBy = Guid.NewGuid(), CreatedAt = DateTime.UtcNow
};
