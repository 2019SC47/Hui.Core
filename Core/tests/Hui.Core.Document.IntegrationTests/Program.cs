using System.Security.Claims;
using Hui.Core.CloudDisk.Entities;
using Hui.Core.Document;
using Hui.Core.Document.Controllers;
using Hui.Core.Document.Entities;
using Hui.Core.HttpApi;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_doc_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(
        typeof(DiskEntry),
        typeof(DocumentDownloadTask),
        typeof(DocumentDownloadItem),
        typeof(DocumentDownloadArtifact),
        typeof(DocumentDownloadTicket),
        typeof(DocumentDownloadEvent));
    var ownerId = Guid.NewGuid();
    var otherId = Guid.NewGuid();
    var fileId = Guid.NewGuid();
    var folderId = Guid.NewGuid();
    var foreignFileId = Guid.NewGuid();
    var deletedId = Guid.NewGuid();
    var emptyFtpId = Guid.NewGuid();
    await db.Insertable(new List<DiskEntry>
    {
        DiskFile(fileId, ownerId, "季度报告.pdf", 4096, "hash-v1"),
        new() { Id = folderId, UserId = ownerId, EntryType = "folder", Name = "资料", CreatedAt = DateTime.UtcNow },
        DiskFile(foreignFileId, otherId, "别人的文件.txt", 12, "hash-x"),
        DiskFile(deletedId, ownerId, "已删除.txt", 8, "hash-d"),
        DiskFile(emptyFtpId, ownerId, "空地址.txt", 8, "hash-e")
    }).ExecuteCommandAsync();
    await db.Updateable<DiskEntry>().SetColumns(x => x.DeletedAt == DateTime.UtcNow).Where(x => x.Id == deletedId).ExecuteCommandAsync();
    await db.Updateable<DiskEntry>().SetColumns(x => x.FtpPath == null).SetColumns(x => x.StoredName == null).Where(x => x.Id == emptyFtpId).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new DocumentDownloadService(db, work);

    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "storage", SourceId = fileId }),
        DocumentDownloadErrorCodes.SourceUnsupported, "不支持的来源不建任务");
    Check(await db.Queryable<DocumentDownloadTask>().CountAsync() == 0, "拒绝来源后没有任务行");
    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = Guid.Empty }),
        DocumentDownloadErrorCodes.SourceForbidden, "空来源拒绝");
    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = foreignFileId }),
        DocumentDownloadErrorCodes.SourceForbidden, "他人文件拒绝且不说明原因");
    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = deletedId }),
        DocumentDownloadErrorCodes.SourceForbidden, "已删除文件拒绝");
    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = folderId }),
        DocumentDownloadErrorCodes.SourceNotFile, "目录不能建下载任务");
    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = emptyFtpId }),
        DocumentDownloadErrorCodes.SourceForbidden, "没有存储地址的文件拒绝");
    await ExpectCodeAsync(() => service.CreateAsync(ownerId, new CreateDocumentDownloadInput
    {
        SourceType = "cloud-disk", SourceId = fileId, DisplayName = new string('名', 301)
    }), DocumentDownloadErrorCodes.NameInvalid, "超长名称拒绝");
    Check(await db.Queryable<DocumentDownloadTask>().CountAsync() == 0, "失败创建都不落任务");

    await work.BeginAsync();
    var rolled = await service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = fileId, DisplayName = "  应回滚  " });
    await work.RollbackAsync();
    Check(rolled.Task.Name == "应回滚" && await db.Queryable<DocumentDownloadTask>().CountAsync() == 0, "外层回滚撤销未提交任务");
    Check(!work.IsActive, "回滚后工作单元已结束");

    var created = await service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = " cloud-disk ", SourceId = fileId, DisplayName = "  季度报告  " });
    Check(!created.Replayed && created.Task.Status == "ready" && created.Task.Mode == "single"
        && created.Task.Name == "季度报告" && created.Task.ItemCount == 1
        && created.Task.TotalSize == 4096 && created.Task.PreparedSize == 4096
        && created.Task.ExpiresAt == null && created.Task.Retryable == false, "单文件创建后即可下载且不写过期时间");
    var stored = await db.Queryable<DocumentDownloadTask>().FirstAsync(x => x.Id == created.Task.Id);
    Check(stored.OrgId == null && stored.OwnerUserId == ownerId && stored.BusinessSystem == "cloud-disk", "任务归个人且组织为空");
    var artifact = await db.Queryable<DocumentDownloadArtifact>().FirstAsync(x => x.TaskId == created.Task.Id);
    Check(artifact.StorageFileId == null && artifact.ArtifactType == "source" && artifact.Etag == "hash-v1" && artifact.ExpiresAt == null,
        "单文件工件指向原文件且不复制存储");
    var detail = await service.GetAsync(ownerId, created.Task.Id);
    Check(detail is { Items.Count: 1, Events.Count: 2 }
        && detail.Items[0].DisplayName == "季度报告" && detail.Items[0].Size == 4096
        && detail.Events[0].EventType == "created" && detail.Events[1].EventType == "ready", "详情含一条快照和创建事件");
    Check(await service.GetAsync(otherId, created.Task.Id) == null, "他人看不到任务详情");

    var replay = await service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = fileId });
    Check(replay.Replayed && replay.Task.Id == created.Task.Id && await db.Queryable<DocumentDownloadTask>().CountAsync() == 1, "进行中的同源任务直接返回");

    var list = await service.GetListAsync(ownerId, new DocumentDownloadQuery());
    Check(list.TotalCount == 1 && list.Items[0].Id == created.Task.Id && list.PageIndex == 1, "列表只含本人任务");
    Check((await service.GetListAsync(otherId, new DocumentDownloadQuery())).TotalCount == 0, "他人列表为空");
    await ExpectCodeAsync(() => service.GetListAsync(ownerId, new DocumentDownloadQuery { Status = "pending" }),
        DocumentDownloadErrorCodes.StatusInvalid, "未知状态拒绝");
    Check((await service.GetListAsync(ownerId, new DocumentDownloadQuery { Status = "failed" })).TotalCount == 0, "失败筛选不把可下载任务算进去");

    var ticket = await service.IssueTicketAsync(ownerId, created.Task.Id);
    var ticketRow = await db.Queryable<DocumentDownloadTicket>().FirstAsync(x => x.TaskId == created.Task.Id && x.RevokedAt == null);
    Check(ticket.Ticket.Length > 20 && ticket.ExpiresAt > DateTime.UtcNow.AddMinutes(4) && ticket.ExpiresAt < DateTime.UtcNow.AddMinutes(6), "票据约五分钟有效");
    Check(ticketRow.TokenHash != ticket.Ticket && ticketRow.TokenHash.Length == 64, "库里只存票据哈希");
    var second = await service.IssueTicketAsync(ownerId, created.Task.Id);
    var firstAfter = await db.Queryable<DocumentDownloadTicket>().FirstAsync(x => x.TokenHash == ticketRow.TokenHash);
    Check(firstAfter.RevokedAt != null && second.Ticket != ticket.Ticket, "新票据作废旧票据");
    var grant = await service.AuthorizeContentAsync(ownerId, created.Task.Id, second.Ticket);
    Check(grant.SourceId == fileId, "有效票据解析回来源");
    await service.MarkDownloadStartedAsync(ownerId, created.Task.Id, grant.TicketId);
    await service.MarkDownloadStartedAsync(ownerId, created.Task.Id, grant.TicketId);
    Check(await db.Queryable<DocumentDownloadEvent>().CountAsync(x => x.TaskId == created.Task.Id && x.EventType == "download_started") == 1,
        "同一次领取只记一次开始下载");
    await ExpectCodeAsync(() => service.AuthorizeContentAsync(ownerId, created.Task.Id, ticket.Ticket),
        DocumentDownloadErrorCodes.TicketInvalid, "已作废票据无效且任务仍可下载");
    Check((await service.GetAsync(ownerId, created.Task.Id))!.Status == "ready", "无效票据不把任务打失败");
    await db.Updateable<DocumentDownloadTicket>().SetColumns(x => x.ExpiresAt == DateTime.UtcNow.AddMinutes(-1))
        .Where(x => x.TaskId == created.Task.Id && x.RevokedAt == null).ExecuteCommandAsync();
    await ExpectCodeAsync(() => service.AuthorizeContentAsync(ownerId, created.Task.Id, second.Ticket),
        DocumentDownloadErrorCodes.TicketExpired, "过期票据可重领");
    Check((await service.GetAsync(ownerId, created.Task.Id))!.Status == "ready", "票据过期不改变任务状态");
    await ExpectCodeAsync(() => service.AuthorizeContentAsync(otherId, created.Task.Id, second.Ticket),
        DocumentDownloadErrorCodes.TicketInvalid, "别人的票据不能用");

    await service.FailReadAsync(ownerId, created.Task.Id, DocumentDownloadErrorCodes.SourceUnavailable, "文件暂时无法下载，请稍后再试。", true);
    var unavailable = await service.GetAsync(ownerId, created.Task.Id);
    Check(unavailable is { Status: "failed", Retryable: true, ErrorCode: DocumentDownloadErrorCodes.SourceUnavailable }
        && unavailable.Items[0].Retryable, "读取失败可重试并留在详情里");
    await db.Updateable<DiskEntry>().SetColumns(x => x.DeletedAt == DateTime.UtcNow).Where(x => x.Id == fileId).ExecuteCommandAsync();
    var stillDenied = await service.RetryAsync(ownerId, created.Task.Id);
    Check(stillDenied.Task.Status == "failed" && stillDenied.Task.Retryable == false && stillDenied.Task.ErrorCode == DocumentDownloadErrorCodes.SourceForbidden,
        "源已删除时重试保持失败并关掉重试");
    await ExpectCodeAsync(() => service.RetryAsync(ownerId, created.Task.Id), DocumentDownloadErrorCodes.RetryNotAllowed, "不可重试失败拒绝再次重试");

    await db.Updateable<DiskEntry>().SetColumns(x => x.DeletedAt == null).SetColumns(x => x.FileSize == 8192).SetColumns(x => x.FileHash == "hash-v2")
        .SetColumns(x => x.Name == "季度报告-修订.pdf").Where(x => x.Id == fileId).ExecuteCommandAsync();
    var fresh = await service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = fileId });
    Check(!fresh.Replayed && fresh.Task.Id != created.Task.Id, "失败任务不阻挡新建");
    await service.FailReadAsync(ownerId, fresh.Task.Id, DocumentDownloadErrorCodes.SourceUnavailable, "文件暂时无法下载，请稍后再试。", true);
    var retried = await service.RetryAsync(ownerId, fresh.Task.Id);
    Check(!retried.Replayed && retried.Task.Status == "ready" && retried.Task.ErrorCode == null && retried.Task.TotalSize == 8192 && retried.Task.PreparedSize == 8192,
        "可重试失败在源仍可用时恢复并可刷新大小");
    var refreshed = await db.Queryable<DocumentDownloadArtifact>().FirstAsync(x => x.TaskId == fresh.Task.Id);
    Check(refreshed.Etag == "hash-v2" && refreshed.Size == 8192, "重试刷新工件快照");
    await ExpectCodeAsync(() => service.RetryAsync(ownerId, fresh.Task.Id), DocumentDownloadErrorCodes.RetryNotAllowed, "可下载任务不能重试");

    await db.Updateable<DiskEntry>().SetColumns(x => x.DeletedAt == DateTime.UtcNow).Where(x => x.Id == fileId).ExecuteCommandAsync();
    await ExpectCodeAsync(() => service.IssueTicketAsync(ownerId, fresh.Task.Id), DocumentDownloadErrorCodes.SourceForbidden, "撤权后不能再领票据");
    var revoked = await service.GetAsync(ownerId, fresh.Task.Id);
    Check(revoked is { Status: "failed", Retryable: false }, "撤权后任务改为失败并留在详情里");

    await db.Updateable<DiskEntry>().SetColumns(x => x.DeletedAt == null).Where(x => x.Id == fileId).ExecuteCommandAsync();
    var again = await service.CreateAsync(ownerId, new CreateDocumentDownloadInput { SourceType = "cloud-disk", SourceId = fileId });
    Check(!again.Replayed && again.Task.Id != fresh.Task.Id, "撤权失败后仍可新建");
    var cancelled = await service.CancelAsync(ownerId, again.Task.Id);
    Check(!cancelled.Replayed && cancelled.Task.Status == "cancelled", "可下载任务可以取消");
    var cancelAgain = await service.CancelAsync(ownerId, again.Task.Id);
    Check(cancelAgain.Replayed && cancelAgain.Task.Status == "cancelled", "重复取消返回当前任务");
    await ExpectCodeAsync(() => service.IssueTicketAsync(ownerId, again.Task.Id), DocumentDownloadErrorCodes.StatusInvalid, "已取消任务不能领票据");
    await ExpectCodeAsync(() => service.CancelAsync(ownerId, Guid.NewGuid()), DocumentDownloadErrorCodes.TaskNotFound, "不存在的任务不能取消");
    var failedVisible = await service.GetListAsync(ownerId, new DocumentDownloadQuery { Status = "failed" });
    var cancelledVisible = await service.GetListAsync(ownerId, new DocumentDownloadQuery { Status = "cancelled" });
    Check(failedVisible.TotalCount == 2 && cancelledVisible.TotalCount == 1 && failedVisible.Items.All(x => x.ErrorMessage != null),
        "失败和已取消都留在列表里");

    var controller = new DocumentDownloadController(service, null!)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try
    {
        await controller.GetTasksAsync(new DocumentDownloadQuery());
        throw new InvalidOperationException("缺用户claim应拒绝");
    }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", ownerId.ToString())], "fixture"));
    var deniedCreate = await controller.CreateAsync(new CreateDocumentDownloadInput { SourceType = "mail", SourceId = fileId });
    var error = deniedCreate.Result as ObjectResult;
    var body = error?.Value as ApiResponse<DocumentDownloadErrorData>;
    Check(error?.StatusCode == 403 && body is { Success: false, Code: ApiResponseCodes.BusinessRule, Data.ErrorCode: DocumentDownloadErrorCodes.SourceUnsupported },
        "控制器返回错误码而不是只留一句说明");
    var page = await controller.GetTasksAsync(new DocumentDownloadQuery());
    Check(page.Value is { Success: true, Data.TotalCount: 3 }, "控制器从sub读取当前用户");

    Console.WriteLine($"PASS Document download SQLite integration: {checks} checks. PostgreSQL/JWT/Host/FTP/browser not executed.");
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

async Task ExpectCodeAsync(Func<Task> action, string code, string message)
{
    try { await action(); }
    catch (DocumentDownloadException ex) when (ex.ErrorCode == code) { checks++; return; }
    throw new InvalidOperationException(message);
}

static DiskEntry DiskFile(Guid id, Guid userId, string name, long size, string hash) => new()
{
    Id = id,
    UserId = userId,
    EntryType = "file",
    Name = name,
    ContentType = "application/pdf",
    FileSize = size,
    FileHash = hash,
    FtpServerCode = "local",
    FtpPath = "/disk",
    StoredName = id.ToString("N"),
    CreatedAt = DateTime.UtcNow
};
