using System.Security.Claims;
using Hui.Core.EAM.Admin;
using Hui.Core.EAM.Admin.Controllers;
using Hui.Core.EAM.Entities;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_eam_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(SEmployee), typeof(EamEquipment), typeof(EamInspection), typeof(EamRepair));
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var keeperId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        Employee(orgId, keeperId, "设备员"),
        Employee(orgId, departedId, "离职"),
        Employee(otherOrgId, outsiderId, "外组织")
    }).ExecuteCommandAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == departedId).ExecuteCommandAsync();

    var service = new EamAdminService(db);
    var now = DateTime.UtcNow;

    // 设备台账：写校验
    await ExpectAsync(() => service.SaveEquipmentAsync(Guid.Empty, keeperId, Equip(Guid.NewGuid(), "EQ-001")), null, "空组织拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, Guid.Empty, Equip(Guid.NewGuid(), "EQ-001")), null, "空用户拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.Empty, "EQ-001")), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.NewGuid(), " ")), "编码不能为空", "空编码拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.NewGuid(), new string('码', 51))), "编码过长", "超长编码拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.NewGuid(), "EQ-001", name: " ")), "名称不能为空", "空名称拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.NewGuid(), "EQ-001", remark: new string('注', 501))), "备注过长", "超长备注拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, departedId, Equip(Guid.NewGuid(), "EQ-001")), "在职员工", "离职员工不能登记设备");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, new SaveEquipmentInput { CommandId = Guid.NewGuid(), ExpectedRevision = 3, Code = "EQ-001", Name = "一号空压机" }), "请刷新后重试", "新建带非零版本拒绝");
    Check(await db.Queryable<EamEquipment>().CountAsync() == 0, "拒绝后没有设备记录");

    var eqCommand = Guid.NewGuid();
    var created = await service.SaveEquipmentAsync(orgId, keeperId, Equip(eqCommand, "EQ-001", name: "  一号空压机  ", remark: "  A区  "));
    Check(!created.Replayed && created.Revision == 1, "新建设备返回乐观锁");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.NewGuid(), "EQ-001", name: "重复设备")), "设备编码已存在", "同组织编码唯一");
    var replay = await service.SaveEquipmentAsync(orgId, keeperId, Equip(eqCommand, "EQ-001", name: "一号空压机", remark: "A区"));
    Check(replay.Replayed && replay.Id == created.Id && replay.Revision == 1, "同命令同内容重放");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, Equip(eqCommand, "EQ-001", name: "另一台")), "同一命令不能用于不同内容", "重用命令拒绝");
    await ExpectAsync(() => service.SaveEquipmentAsync(orgId, keeperId, UpdateEquip(created.Id, Guid.NewGuid(), 0, "EQ-001")), "请刷新后重试", "设备旧版本拒绝");
    var updated = await service.SaveEquipmentAsync(orgId, keeperId, UpdateEquip(created.Id, Guid.NewGuid(), 1, "EQ-001", name: "一号空压机", enabled: false));
    Check(!updated.Replayed && updated.Revision == 2, "修改设备提升乐观锁");
    Check(await db.Queryable<EamEquipment>().CountAsync(x => x.Id == created.Id && !x.Enabled && x.Remark == null) == 1, "设备停用并清空备注");
    var secondEquip = await service.SaveEquipmentAsync(orgId, keeperId, Equip(Guid.NewGuid(), "EQ-002", name: "二号水泵"));
    Check((await service.GetEquipmentsAsync(orgId, new EamEquipmentQuery { Enabled = false })).Items.Select(x => x.Id).Single() == created.Id, "按启用筛选");
    Check((await service.GetEquipmentsAsync(orgId, new EamEquipmentQuery { Keyword = "水泵" })).Items.Select(x => x.Code).Single() == "EQ-002", "关键字命中名称");
    Check((await service.GetEquipmentsAsync(orgId, new EamEquipmentQuery { Keyword = "eq-001" })).TotalCount == 1, "关键字命中编码");
    Check((await service.GetEquipmentsAsync(orgId, new EamEquipmentQuery())).Items.First().CreatedByName == "设备员", "列表带创建人姓名");
    var foreignEquip = await service.SaveEquipmentAsync(otherOrgId, outsiderId, Equip(Guid.NewGuid(), "EQ-001", name: "外组织同编码"));
    Check(foreignEquip.Revision == 1, "不同组织可同编码");
    Check((await service.GetEquipmentsAsync(otherOrgId, new EamEquipmentQuery())).TotalCount == 1, "设备列表不跨组织");

    // 点检记录
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(Guid.NewGuid(), now)), "设备不存在", "外组织设备点检拒绝");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, default)), "点检时间不能为空", "空点检时间拒绝");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, now, result: "maybe")), "点检结果不正确", "未知点检结果拒绝");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, now, abnormalRemark: new string('异', 501))), "异常备注过长", "超长异常备注拒绝");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, departedId, Inspection(created.Id, now)), "在职员工", "离职员工不能点检");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, now, expectedRevision: 2)), "请刷新后重试", "点检新建带非零版本拒绝");

    var firstAt = new DateTime(2026, 10, 1, 8, 0, 0, DateTimeKind.Utc);
    var secondAt = new DateTime(2026, 10, 20, 8, 0, 0, DateTimeKind.Utc);
    var normalOne = await service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, firstAt));
    Check(normalOne.EquipmentCode == "EQ-001" && normalOne.EquipmentName == "一号空压机" && normalOne.Revision == 0
        && normalOne.CreatedByName == "设备员", "点检创建并快照设备编码名称");
    var abnormalOne = await service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, secondAt, EamInspectionResults.Abnormal, "  异响  "));
    Check(abnormalOne.AbnormalRemark == "异响", "异常点检登记备注");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(foreignEquip.Id, firstAt)), "设备不存在", "外组织设备引用拒绝");
    Check((await service.GetInspectionsAsync(orgId, new EamInspectionQuery { EquipmentId = created.Id })).TotalCount == 2, "按设备筛选点检");
    Check((await service.GetInspectionsAsync(orgId, new EamInspectionQuery { Result = EamInspectionResults.Abnormal })).Items.Select(x => x.Id).Single() == abnormalOne.Id, "按结果筛选点检");
    Check((await service.GetInspectionsAsync(orgId, new EamInspectionQuery
    {
        InspectedFrom = new DateTime(2026, 10, 15, 0, 0, 0, DateTimeKind.Utc),
        InspectedTo = new DateTime(2026, 10, 25, 0, 0, 0, DateTimeKind.Utc)
    })).Items.Select(x => x.Id).Single() == abnormalOne.Id, "按日期范围筛选点检");
    await ExpectAsync(() => service.GetInspectionsAsync(orgId, new EamInspectionQuery
    {
        InspectedFrom = secondAt, InspectedTo = firstAt
    }), "点检日期范围不正确", "点检日期倒挂拒绝");
    await ExpectAsync(() => service.GetInspectionsAsync(orgId, new EamInspectionQuery { Result = "soon" }), "点检结果不正确", "未知点检结果筛选拒绝");
    var inspectionUpdated = await service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, secondAt, EamInspectionResults.Normal, id: normalOne.Id, expectedRevision: 0));
    Check(inspectionUpdated.Revision == 1 && inspectionUpdated.Result == EamInspectionResults.Normal && inspectionUpdated.AbnormalRemark == null, "点检覆盖更新");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(created.Id, secondAt, id: normalOne.Id, expectedRevision: 0)), "请刷新后重试", "点检旧版本拒绝");
    await ExpectAsync(() => service.SaveInspectionAsync(orgId, keeperId, Inspection(secondEquip.Id, secondAt, id: normalOne.Id, expectedRevision: 1)), "设备不能修改", "点检不能换设备");
    Check(await service.GetInspectionAsync(otherOrgId, normalOne.Id) == null, "其他组织看不到点检");
    Check((await service.GetInspectionsAsync(otherOrgId, new EamInspectionQuery())).TotalCount == 0, "点检列表不跨组织");

    // 维修记录
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(Guid.NewGuid(), "轴承损坏")), "设备不存在", "外组织设备维修拒绝");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, " ")), "故障描述不能为空", "空故障描述拒绝");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, new string('故', 2001))), "故障描述过长", "超长故障描述拒绝");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, "轴承损坏", result: new string('果', 501))), "维修结果过长", "超长维修结果拒绝");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, departedId, Repair(created.Id, "轴承损坏")), "在职员工", "离职员工不能登记维修");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, "轴承损坏", expectedRevision: 1)), "请刷新后重试", "维修新建带非零版本拒绝");

    var openRepair = await service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, "  轴承磨损，异响。  "));
    Check(openRepair.Status == EamRepairStatuses.Open && openRepair.FaultDesc == "轴承磨损，异响。"
        && openRepair.EquipmentCode == "EQ-001" && openRepair.CreatedByName == "设备员", "维修登记为待修并快照设备");
    var doneRepair = await service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, "电机烧毁", secondAt, "  已换电机。  "));
    Check(doneRepair.Status == EamRepairStatuses.Repaired && doneRepair.Result == "已换电机。", "带修复时间的维修登记为已修复");
    Check((await service.GetRepairsAsync(orgId, new EamRepairQuery { Status = EamRepairStatuses.Open })).Items.Select(x => x.Id).Single() == openRepair.Id, "按待修筛选");
    Check((await service.GetRepairsAsync(orgId, new EamRepairQuery { Status = EamRepairStatuses.Repaired })).Items.Select(x => x.Id).Single() == doneRepair.Id, "按已修复筛选");
    Check((await service.GetRepairsAsync(orgId, new EamRepairQuery { EquipmentId = created.Id })).TotalCount == 2, "按设备筛选维修");
    await ExpectAsync(() => service.GetRepairsAsync(orgId, new EamRepairQuery { Status = "closed" }), "维修状态不正确", "未知维修状态拒绝");
    var repairClosed = await service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, "轴承磨损，异响。", firstAt, "已更换轴承", id: openRepair.Id, expectedRevision: 0));
    Check(repairClosed.Revision == 1 && repairClosed.Status == EamRepairStatuses.Repaired, "维修补记修复时间后状态流转");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(created.Id, "改", id: openRepair.Id, expectedRevision: 0)), "请刷新后重试", "维修旧版本拒绝");
    await ExpectAsync(() => service.SaveRepairAsync(orgId, keeperId, Repair(secondEquip.Id, "改", id: openRepair.Id, expectedRevision: 1)), "设备不能修改", "维修不能换设备");
    Check(await service.GetRepairAsync(otherOrgId, openRepair.Id) == null, "其他组织看不到维修");
    Check((await service.GetRepairsAsync(otherOrgId, new EamRepairQuery())).TotalCount == 0, "维修列表不跨组织");

    // 控制器
    var controller = new EamAdminController(service)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetEquipmentsAsync(new EamEquipmentQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("Uid", keeperId.ToString())], "fixture"));
    var equipmentPage = await controller.GetEquipmentsAsync(new EamEquipmentQuery());
    Check(equipmentPage.Success && equipmentPage.Data?.TotalCount == 2, "控制器读取OrgId与Uid");
    Check((await controller.GetInspectionsAsync(new EamInspectionQuery())).Data?.TotalCount == 2, "控制器返回点检分页");
    Check((await controller.GetRepairAsync(Guid.NewGuid())).Result is NotFoundResult, "不存在的维修返回404");
    Check((await controller.GetInspectionAsync(Guid.NewGuid())).Result is NotFoundResult, "不存在的点检返回404");

    Console.WriteLine($"PASS EAM SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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

async Task ExpectAsync(Func<Task> action, string? contains, string message)
{
    try { await action(); }
    catch (UnauthorizedAccessException) when (contains == null) { checks++; return; }
    catch (UserFriendlyException ex) when (contains != null && ex.Message.Contains(contains, StringComparison.Ordinal)) { checks++; return; }
    throw new InvalidOperationException(message);
}

static SaveEquipmentInput Equip(Guid commandId, string code, string name = "一号空压机", bool enabled = true, string? remark = null) => new()
{
    CommandId = commandId,
    ExpectedRevision = 0,
    Code = code,
    Name = name,
    Enabled = enabled,
    Remark = remark
};

static SaveEquipmentInput UpdateEquip(Guid id, Guid commandId, int expectedRevision, string code,
    string name = "一号空压机", bool enabled = true, string? remark = null) => new()
{
    Id = id,
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    Code = code,
    Name = name,
    Enabled = enabled,
    Remark = remark
};

static SaveInspectionInput Inspection(Guid equipmentId, DateTime inspectedAt, string result = EamInspectionResults.Normal,
    string? abnormalRemark = null, Guid? id = null, int expectedRevision = 0) => new()
{
    Id = id,
    ExpectedRevision = expectedRevision,
    EquipmentId = equipmentId,
    InspectedAt = inspectedAt,
    Result = result,
    AbnormalRemark = abnormalRemark
};

static SaveRepairInput Repair(Guid equipmentId, string faultDesc, DateTime? repairedAt = null, string? result = null,
    Guid? id = null, int expectedRevision = 0) => new()
{
    Id = id,
    ExpectedRevision = expectedRevision,
    EquipmentId = equipmentId,
    FaultDesc = faultDesc,
    RepairedAt = repairedAt,
    Result = result
};

static SEmployee Employee(Guid orgId, Guid userId, string name) => new()
{
    Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Name = name, EmployeeNo = name, State = 1, CreatedAt = DateTime.UtcNow
};
