using System.Security.Claims;
using Hui.Core.Drawing.Admin;
using Hui.Core.Drawing.Admin.Controllers;
using Hui.Core.Drawing.Entities;
using Hui.Core.ERP.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_draw_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(ErpMaterial), typeof(FileStorage), typeof(SEmployee), typeof(DrawingSheet), typeof(DrawingRevision), typeof(DrawingAttachment), typeof(DrawingCommand));
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var designerId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var materialId = Guid.NewGuid();
    var disabledMaterialId = Guid.NewGuid();
    var foreignMaterialId = Guid.NewGuid();
    var ownFileId = Guid.NewGuid();
    var publicFileId = Guid.NewGuid();
    var privateFileId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        Employee(orgId, designerId, "设计甲"),
        Employee(orgId, departedId, "离职"),
        Employee(otherOrgId, outsiderId, "外组织")
    }).ExecuteCommandAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == departedId).ExecuteCommandAsync();
    await db.Insertable(new List<ErpMaterial>
    {
        Material(materialId, orgId, "M-100", "壳体", "A1", true),
        Material(disabledMaterialId, orgId, "M-200", "停用件", null, false),
        Material(foreignMaterialId, otherOrgId, "M-900", "外组织物料", null, true)
    }).ExecuteCommandAsync();
    await db.Insertable(new List<FileStorage>
    {
        StoredFile(ownFileId, designerId, "壳体图.pdf", 1200, false),
        StoredFile(publicFileId, outsiderId, "公开附图.pdf", 300, true),
        StoredFile(privateFileId, outsiderId, "别人的私有图.pdf", 80, false)
    }).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new DrawingAdminService(db, work);
    var command = Guid.NewGuid();
    await ExpectAsync(() => service.SaveAsync(orgId, departedId, Create(command, materialId)), "在职员工", "离职员工不能登记");
    await ExpectAsync(() => service.SaveAsync(orgId, outsiderId, Create(command, materialId)), "在职员工", "外组织员工不能登记");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(Guid.Empty, materialId)), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), foreignMaterialId)), "物料不存在", "外组织物料拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), materialId, " ")), "图号不能为空", "空图号拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), materialId, new string('图', 51))), "图号过长", "超长图号拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), materialId, attachments: [new DrawingAttachmentInput { FileId = privateFileId }])),
        "没有使用权限", "他人私有附件拒绝");
    Check(await db.Queryable<DrawingSheet>().CountAsync() == 0, "拒绝后没有图纸");

    await work.BeginAsync();
    var rolled = await service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), materialId, "DWG-ROLLBACK"));
    await work.RollbackAsync();
    Check(rolled.RevisionNo == 1 && await db.Queryable<DrawingSheet>().CountAsync() == 0, "外层回滚撤销未提交图纸");

    var created = await service.SaveAsync(orgId, designerId, Create(command, materialId, " DWG-01 ", "  首版  ",
        [new DrawingAttachmentInput { FileId = ownFileId, SortOrder = 1 }, new DrawingAttachmentInput { FileId = publicFileId, SortOrder = 0 }]));
    Check(!created.Replayed && created.Revision == 1 && created.RevisionNo == 1 && created.Status == "draft", "新建草稿返回版次和乐观锁");
    var detail = await service.GetAsync(orgId, created.Id);
    Check(detail is { DrawingNo: "DWG-01", MaterialCode: "M-100", MaterialName: "壳体", Specification: "A1", Note: "首版", CreatedByName: "设计甲", AttachmentCount: 2 }
        && detail.Revisions.Count == 1 && detail.Revisions[0].Attachments[0].FileId == publicFileId
        && detail.Revisions[0].Attachments[0].FileName == "公开附图.pdf" && detail.Revisions[0].Attachments[1].FileSize == 1200,
        "详情保存物料快照并按排序展示附件");
    await db.Updateable<FileStorage>().SetColumns(x => x.OriginalName == "被改名.pdf").Where(x => x.Id == ownFileId).ExecuteCommandAsync();
    Check((await service.GetAsync(orgId, created.Id))!.Revisions[0].Attachments[1].FileName == "壳体图.pdf", "附件名称是登记快照");
    var replay = await service.SaveAsync(orgId, designerId, Create(command, materialId, "DWG-01", "首版",
        [new DrawingAttachmentInput { FileId = publicFileId, SortOrder = 0 }, new DrawingAttachmentInput { FileId = ownFileId, SortOrder = 1 }]));
    Check(replay.Replayed && replay.Id == created.Id && replay.Revision == 1, "同命令同内容重放");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(command, materialId, "DWG-01", "另一说明")), "同一命令不能用于不同内容", "重用命令拒绝");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), materialId, "DWG-01")), "已存在此图号", "同物料图号唯一");
    Check(await service.GetAsync(otherOrgId, created.Id) == null, "其他组织看不到图纸");

    var disabled = await service.SaveAsync(orgId, designerId, Create(Guid.NewGuid(), disabledMaterialId, "DWG-OFF"));
    Check(disabled.RevisionNo == 1, "停用物料仍可登记草稿");
    var list = await service.GetListAsync(orgId, new DrawingQuery { Keyword = "壳体" });
    Check(list.TotalCount == 1 && list.Items[0].Id == created.Id && list.Items[0].CreatedByName == "设计甲", "关键字命中物料名称");
    Check((await service.GetListAsync(orgId, new DrawingQuery { MaterialId = disabledMaterialId })).TotalCount == 1, "可按物料筛选");
    Check((await service.GetListAsync(otherOrgId, new DrawingQuery())).TotalCount == 0, "列表不跨组织");
    await ExpectAsync(() => service.GetListAsync(orgId, new DrawingQuery { Status = "approved" }), "状态不正确", "未知状态拒绝");

    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Update(created.Id, Guid.NewGuid(), 2, materialId)), "请刷新后重试", "旧版本拒绝");
    var updated = await service.SaveAsync(orgId, designerId, Update(created.Id, Guid.NewGuid(), 1, materialId, note: null,
        attachments: [new DrawingAttachmentInput { FileId = ownFileId, SortOrder = 0 }]));
    Check(!updated.Replayed && updated.Revision == 2 && updated.RevisionNo == 1, "修改草稿提升乐观锁且不升版次");
    var updatedDetail = await service.GetAsync(orgId, created.Id);
    Check(updatedDetail is { Note: null, AttachmentCount: 1, Revisions.Count: 1 }
        && updatedDetail.Revisions[0].Attachments[0].FileName == "被改名.pdf", "修改替换附件并清空备注");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Update(created.Id, Guid.NewGuid(), 2, foreignMaterialId, "DWG-01")), "物料不能修改", "不能改物料");
    await ExpectAsync(() => service.SaveAsync(orgId, designerId, Update(created.Id, Guid.NewGuid(), 2, materialId, "DWG-02")), "图号不能修改", "不能改图号");

    var reviseCommand = Guid.NewGuid();
    var revised = await service.ReviseAsync(orgId, designerId, created.Id, new ReviseDrawingInput
    {
        CommandId = reviseCommand, ExpectedRevision = 2, Note = "第二版",
        Attachments = [new DrawingAttachmentInput { FileId = publicFileId, SortOrder = 0 }]
    });
    Check(!revised.Replayed && revised.Revision == 3 && revised.RevisionNo == 2 && revised.Status == "draft", "新版次把原草稿收进历史");
    var history = await service.GetAsync(orgId, created.Id);
    Check(history is { RevisionNo: 2, Note: "第二版", AttachmentCount: 1, Revisions.Count: 2 }
        && history.Revisions[1].Status == "history" && history.Revisions[1].RevisionNo == 1
        && history.Revisions[1].Attachments.Count == 1 && history.Revisions[1].Attachments[0].FileId == ownFileId
        && history.Revisions[0].Status == "draft", "历史版次保留原附件");
    var reviseReplay = await service.ReviseAsync(orgId, designerId, created.Id, new ReviseDrawingInput
    {
        CommandId = reviseCommand, ExpectedRevision = 2, Note = "第二版",
        Attachments = [new DrawingAttachmentInput { FileId = publicFileId, SortOrder = 0 }]
    });
    Check(reviseReplay.Replayed && reviseReplay.RevisionNo == 2 && await db.Queryable<DrawingRevision>().CountAsync(x => x.SheetId == created.Id) == 2,
        "开新版次重放不重复新增");
    await db.Updateable<ErpMaterial>().SetColumns(x => x.Name == "壳体-改名").Where(x => x.Id == materialId).ExecuteCommandAsync();
    Check((await service.GetAsync(orgId, created.Id))!.MaterialName == "壳体", "物料改名不回写图纸快照");

    var controller = new DrawingAdminController(service)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetListAsync(new DrawingQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("sub", designerId.ToString())], "fixture"));
    var page = await controller.GetListAsync(new DrawingQuery());
    Check(page.Success && page.Data?.TotalCount == 2, "控制器从sub和OrgId读取范围");
    var missing = await controller.GetAsync(Guid.NewGuid());
    Check(missing.Result is NotFoundResult, "不存在的图纸返回404");

    Console.WriteLine($"PASS Drawing SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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
    try { await action(); }
    catch (UserFriendlyException ex) when (ex.Message.Contains(contains, StringComparison.Ordinal)) { checks++; return; }
    throw new InvalidOperationException(message);
}

static SaveDrawingInput Create(Guid commandId, Guid materialId, string drawingNo = "DWG-01", string? note = null, List<DrawingAttachmentInput>? attachments = null) => new()
{
    CommandId = commandId,
    ExpectedRevision = 0,
    MaterialId = materialId,
    DrawingNo = drawingNo,
    Note = note,
    Attachments = attachments
};

static SaveDrawingInput Update(Guid id, Guid commandId, int expectedRevision, Guid materialId, string drawingNo = "DWG-01", string? note = null, List<DrawingAttachmentInput>? attachments = null) => new()
{
    Id = id,
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    MaterialId = materialId,
    DrawingNo = drawingNo,
    Note = note,
    Attachments = attachments
};

static SEmployee Employee(Guid orgId, Guid userId, string name) => new()
{
    Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Name = name, EmployeeNo = name, State = 1, CreatedAt = DateTime.UtcNow
};

static ErpMaterial Material(Guid id, Guid orgId, string code, string name, string? specification, bool enabled) => new()
{
    Id = id, OrgId = orgId, Code = code, Name = name, Specification = specification, BaseUomId = Guid.NewGuid(),
    StockManaged = true, SafetyStock = 0, Enabled = enabled, CreatedBy = Guid.NewGuid(), CreatedAt = DateTime.UtcNow
};

static FileStorage StoredFile(Guid id, Guid createdBy, string name, long size, bool isPublic) => new()
{
    Id = id, OriginalName = name, StoredName = id.ToString("N"), ContentType = "application/pdf", FileSize = size,
    FtpServerCode = "local", FtpPath = "/draw", IsPublic = isPublic, CreatedBy = createdBy, CreatedAt = DateTime.UtcNow
};
