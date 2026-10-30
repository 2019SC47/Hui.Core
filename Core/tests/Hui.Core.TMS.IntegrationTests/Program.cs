using System.Security.Claims;
using Hui.Core.ERP.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.TMS.Admin;
using Hui.Core.TMS.Admin.Controllers;
using Hui.Core.TMS.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_tms_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(ErpDelivery), typeof(FileStorage), typeof(SEmployee), typeof(TmsConsignment), typeof(TmsTrackEvent), typeof(TmsPod), typeof(TmsCommand));
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var clerkId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    var deliveryId = Guid.NewGuid();
    var otherDeliveryId = Guid.NewGuid();
    var foreignDeliveryId = Guid.NewGuid();
    var ownFileId = Guid.NewGuid();
    var privateFileId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        Employee(orgId, clerkId, "调度甲"),
        Employee(orgId, departedId, "离职"),
        Employee(otherOrgId, outsiderId, "外组织")
    }).ExecuteCommandAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == departedId).ExecuteCommandAsync();
    await db.Insertable(new List<ErpDelivery>
    {
        Delivery(deliveryId, orgId, "DN-100", "DRAFT"),
        Delivery(otherDeliveryId, orgId, "DN-200", "POSTED"),
        Delivery(foreignDeliveryId, otherOrgId, "DN-900", "DRAFT")
    }).ExecuteCommandAsync();
    await db.Insertable(new List<FileStorage>
    {
        StoredFile(ownFileId, clerkId, "回单.pdf", 900, false),
        StoredFile(privateFileId, outsiderId, "别人的回单.pdf", 20, false)
    }).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new TmsAdminService(db, work);
    var command = Guid.NewGuid();
    await ExpectAsync(() => service.SaveAsync(orgId, departedId, Create(command, deliveryId)), "在职员工", "离职不能建委托");
    await ExpectAsync(() => service.SaveAsync(orgId, outsiderId, Create(command, deliveryId)), "在职员工", "外组织不能建委托");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Create(Guid.Empty, deliveryId)), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Create(Guid.NewGuid(), foreignDeliveryId)), "发运单不存在", "外组织发运拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Create(Guid.NewGuid(), deliveryId, " ")), "委托号不能为空", "空委托号拒绝");

    await work.BeginAsync();
    await service.SaveAsync(orgId, clerkId, Create(Guid.NewGuid(), deliveryId, "TMS-ROLLBACK"));
    await work.RollbackAsync();
    Check(await db.Queryable<TmsConsignment>().CountAsync() == 0, "外层事务回滚不留委托");

    var created = await service.SaveAsync(orgId, clerkId, Create(command, deliveryId, " TMS-01 ", " 华东承运 ", " 首单 "));
    Check(!created.Replayed && created.Revision == 1 && created.Status == "draft", "新建委托草稿");
    var detail = await service.GetAsync(orgId, created.Id);
    Check(detail is { ConsignmentNo: "TMS-01", DeliveryNo: "DN-100", DeliveryStatus: "DRAFT", CarrierName: "华东承运", Note: "首单", TrackGuard: 0, TrackCount: 0, PodCount: 0 }, "快照发运且不改发运单");
    Check(await db.Queryable<ErpDelivery>().Where(x => x.Id == deliveryId).Select(x => x.Status).FirstAsync() == "DRAFT", "发运单状态未被改写");
    var replay = await service.SaveAsync(orgId, clerkId, Create(command, deliveryId, "TMS-01", "华东承运", "首单"));
    Check(replay.Replayed && replay.Id == created.Id && replay.Revision == 1, "同命令同内容重放");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Create(command, deliveryId, "TMS-01", "另一承运")), "同一命令不能用于不同内容", "重用命令拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Create(Guid.NewGuid(), deliveryId, "TMS-02")), "该发运单已有运输委托", "一单发运一张委托");
    var second = await service.SaveAsync(orgId, clerkId, Create(Guid.NewGuid(), otherDeliveryId, "TMS-02"));
    Check(second.Revision == 1, "另一张发运可以另建委托");
    Check(await service.GetAsync(otherOrgId, created.Id) == null, "其他组织看不到委托");
    Check((await service.GetListAsync(orgId, new TmsConsignmentQuery { Keyword = "DN-100" })).TotalCount == 1, "关键字命中发运单号");
    Check((await service.GetListAsync(otherOrgId, new TmsConsignmentQuery())).TotalCount == 0, "列表不跨组织");
    await ExpectAsync(() => service.GetListAsync(orgId, new TmsConsignmentQuery { Status = "signed" }), "状态不正确", "未知状态拒绝");

    var at = new DateTime(2026, 10, 24, 8, 0, 0, DateTimeKind.Utc);
    await ExpectAsync(() => service.AppendTrackAsync(orgId, clerkId, created.Id, Track(Guid.NewGuid(), 0, at, "上海", "fly")), "轨迹事件不正确", "未知事件拒绝");
    var tracked = await service.AppendTrackAsync(orgId, clerkId, created.Id, Track(Guid.NewGuid(), 0, at, " 上海仓 ", "DEPARTED", " 发出 "));
    Check(!tracked.Replayed && tracked.TrackGuard == 1, "追加轨迹");
    var afterTrack = await service.GetAsync(orgId, created.Id);
    Check(afterTrack is { Revision: 1, TrackGuard: 1, TrackCount: 1, Tracks.Count: 1 }
        && afterTrack.Tracks[0].EventCode == "departed" && afterTrack.Tracks[0].Place == "上海仓" && afterTrack.Tracks[0].CreatedByName == "调度甲", "轨迹不推进委托版本");
    var trackCommand = Guid.NewGuid();
    var same = await service.AppendTrackAsync(orgId, clerkId, created.Id, Track(trackCommand, 1, at.AddHours(1), "苏州", "note"));
    var sameReplay = await service.AppendTrackAsync(orgId, clerkId, created.Id, Track(trackCommand, 1, at.AddHours(1), "苏州", "note"));
    Check(same.TrackGuard == 2 && sameReplay.Replayed && sameReplay.EventId == same.EventId
        && await db.Queryable<TmsTrackEvent>().CountAsync(x => x.ConsignmentId == created.Id) == 2, "轨迹重放不新增");
    await ExpectAsync(() => service.AppendTrackAsync(orgId, clerkId, created.Id, Track(Guid.NewGuid(), 2, at.AddMinutes(30), "无锡", "arrived")), "不能早于已有事件", "乱序轨迹拒绝");
    await ExpectAsync(() => service.AppendTrackAsync(orgId, clerkId, created.Id, Track(Guid.NewGuid(), 2, at.AddHours(1), "苏州", "note")), "轨迹事件已存在", "重复事件不覆盖");
    await ExpectAsync(() => service.AppendTrackAsync(orgId, clerkId, created.Id, Track(Guid.NewGuid(), 9, at.AddHours(2), "南京", "arrived")), "请刷新后重试", "旧轨迹守卫拒绝");

    await ExpectAsync(() => service.SavePodsAsync(orgId, clerkId, created.Id, Pods(Guid.NewGuid(), 1, privateFileId)), "没有使用权限", "他人私有回单拒绝");
    var pod = await service.SavePodsAsync(orgId, clerkId, created.Id, Pods(Guid.NewGuid(), 1, ownFileId));
    Check(pod.Revision == 2 && !pod.Replayed, "登记回单提升委托版本");
    await db.Updateable<FileStorage>().SetColumns(x => x.OriginalName == "改名.pdf").Where(x => x.Id == ownFileId).ExecuteCommandAsync();
    var withPod = await service.GetAsync(orgId, created.Id);
    Check(withPod is { PodCount: 1, Revision: 2, TrackGuard: 2 } && withPod.Pods[0].FileName == "回单.pdf", "回单名称是登记快照");
    var cleared = await service.SavePodsAsync(orgId, clerkId, created.Id, new SaveTmsPodsInput { CommandId = Guid.NewGuid(), ExpectedRevision = 2, Pods = [] });
    Check(cleared.Revision == 3 && (await service.GetAsync(orgId, created.Id))!.PodCount == 0, "可以清空回单");

    var updated = await service.SaveAsync(orgId, clerkId, Update(created.Id, Guid.NewGuid(), 3, deliveryId, null, null));
    Check(updated.Revision == 4 && (await service.GetAsync(orgId, created.Id)) is { CarrierName: null, Note: null, DeliveryNo: "DN-100" }, "清空承运名称且保留发运快照");
    await db.Updateable<ErpDelivery>().SetColumns(x => x.Status == "POSTED").Where(x => x.Id == deliveryId).ExecuteCommandAsync();
    Check((await service.GetAsync(orgId, created.Id))!.DeliveryStatus == "DRAFT", "发运状态变化不回写快照");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Update(created.Id, Guid.NewGuid(), 4, otherDeliveryId)), "发运单不能修改", "不能改发运单");
    await ExpectAsync(() => service.SaveAsync(orgId, clerkId, Update(created.Id, Guid.NewGuid(), 4, deliveryId, orderNo: "TMS-09")), "委托号不能修改", "不能改委托号");

    var controller = new TmsAdminController(service)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetListAsync(new TmsConsignmentQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("sub", clerkId.ToString())], "fixture"));
    var page = await controller.GetListAsync(new TmsConsignmentQuery());
    Check(page.Success && page.Data?.TotalCount == 2, "控制器从sub和OrgId读取范围");
    var missing = await controller.GetAsync(Guid.NewGuid());
    Check(missing.Result is NotFoundResult, "不存在的委托返回404");

    Console.WriteLine($"PASS TMS SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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

static SaveTmsConsignmentInput Create(Guid commandId, Guid deliveryId, string no = "TMS-01", string? carrier = null, string? note = null) => new()
{
    CommandId = commandId, ExpectedRevision = 0, ConsignmentNo = no, DeliveryId = deliveryId, CarrierName = carrier, Note = note
};

static SaveTmsConsignmentInput Update(Guid id, Guid commandId, int expectedRevision, Guid deliveryId, string? carrier = "华东承运", string? note = "首单", string orderNo = "TMS-01") => new()
{
    Id = id, CommandId = commandId, ExpectedRevision = expectedRevision, ConsignmentNo = orderNo, DeliveryId = deliveryId, CarrierName = carrier, Note = note
};

static AppendTmsTrackInput Track(Guid commandId, int guard, DateTime occurredAt, string place, string code, string? note = null) => new()
{
    CommandId = commandId, ExpectedTrackGuard = guard, OccurredAt = occurredAt, Place = place, EventCode = code, Note = note
};

static SaveTmsPodsInput Pods(Guid commandId, int expectedRevision, Guid fileId) => new()
{
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    Pods = [new TmsPodInput { FileId = fileId, SortOrder = 0 }]
};

static SEmployee Employee(Guid orgId, Guid userId, string name) => new()
{
    Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Name = name, EmployeeNo = name, State = 1, CreatedAt = DateTime.UtcNow
};

static ErpDelivery Delivery(Guid id, Guid orgId, string no, string status) => new()
{
    Id = id, OrgId = orgId, DeliveryNo = no, SalesOrderId = Guid.NewGuid(), WarehouseId = Guid.NewGuid(),
    Status = status, Revision = 1, CreatedBy = Guid.NewGuid(), CreatedAt = DateTime.UtcNow
};

static FileStorage StoredFile(Guid id, Guid createdBy, string name, long size, bool isPublic) => new()
{
    Id = id, OriginalName = name, StoredName = id.ToString("N"), ContentType = "application/pdf", FileSize = size,
    FtpServerCode = "local", FtpPath = "/tms", IsPublic = isPublic, CreatedBy = createdBy, CreatedAt = DateTime.UtcNow
};
