using System.Security.Claims;
using Hui.Core.Contract.Admin;
using Hui.Core.Contract.Admin.Controllers;
using Hui.Core.Contract.Entities;
using Hui.Core.Contract.Partner;
using Hui.Core.ERP.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Partner;
using Hui.Core.Partner.Entities;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_contract_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(ErpContract), typeof(ErpContractVersion), typeof(FileStorage), typeof(SEmployee),
        typeof(PartnerCompany), typeof(PartnerCompanyMember),
        typeof(ContractVersionAttachment), typeof(ContractPartnerGrant));
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var buyerId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    var partnerUserId = Guid.NewGuid();
    var otherPartnerUserId = Guid.NewGuid();
    var strangerUserId = Guid.NewGuid();
    var suspendedUserId = Guid.NewGuid();
    var companyId = Guid.NewGuid();
    var otherCompanyId = Guid.NewGuid();
    var suspendedCompanyId = Guid.NewGuid();
    var ownFileId = Guid.NewGuid();
    var publicFileId = Guid.NewGuid();
    var privateFileId = Guid.NewGuid();
    var contract1Id = Guid.NewGuid();
    var contract2Id = Guid.NewGuid();
    var contract3Id = Guid.NewGuid();
    var version1Id = Guid.NewGuid();
    var version2Id = Guid.NewGuid();
    var version3Id = Guid.NewGuid();
    var version4Id = Guid.NewGuid();
    var now = DateTime.UtcNow;
    await db.Insertable(new List<SEmployee>
    {
        Employee(orgId, buyerId, "合同管理员"),
        Employee(orgId, departedId, "离职"),
        Employee(otherOrgId, outsiderId, "外组织")
    }).ExecuteCommandAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == departedId).ExecuteCommandAsync();
    await db.Insertable(new List<ErpContract>
    {
        Contract(contract1Id, orgId, "CT-2026-001", "设备采购合同", "partner", companyId, "ACTIVE", version2Id, now.AddDays(-30), now.AddDays(335)),
        Contract(contract2Id, orgId, "CT-2026-002", "服务合同", "vendor", Guid.NewGuid(), "DRAFT", version3Id, now.AddDays(-10), null),
        Contract(contract3Id, otherOrgId, "CT-9000-001", "外组织合同", "partner", Guid.NewGuid(), "ACTIVE", version4Id, now.AddDays(-5), null)
    }).ExecuteCommandAsync();
    await db.Insertable(new List<ErpContractVersion>
    {
        Version(version1Id, contract1Id, 1, buyerId, now.AddDays(-60)),
        Version(version2Id, contract1Id, 2, buyerId, now.AddDays(-30)),
        Version(version3Id, contract2Id, 1, buyerId, now.AddDays(-10)),
        Version(version4Id, contract3Id, 1, outsiderId, now.AddDays(-5))
    }).ExecuteCommandAsync();
    await db.Insertable(new List<FileStorage>
    {
        StoredFile(ownFileId, buyerId, "合同正文.pdf", 1200, false),
        StoredFile(publicFileId, outsiderId, "技术协议.pdf", 800, true),
        StoredFile(privateFileId, outsiderId, "别人的文件.pdf", 60, false)
    }).ExecuteCommandAsync();
    await db.Insertable(new List<PartnerCompany>
    {
        new() { Id = companyId, Name = "华东制造有限公司", Status = PartnerCompanyStatuses.Active, CreatedAt = now },
        new() { Id = otherCompanyId, Name = "北方贸易有限公司", Status = PartnerCompanyStatuses.Active, CreatedAt = now },
        new() { Id = suspendedCompanyId, Name = "停用企业", Status = PartnerCompanyStatuses.Suspended, CreatedAt = now }
    }).ExecuteCommandAsync();
    await db.Insertable(new List<PartnerCompanyMember>
    {
        new() { Id = Guid.NewGuid(), CompanyId = companyId, UserId = partnerUserId, DisplayName = "华东联系人", IsOwner = true, Status = PartnerMemberStatuses.Active, CreatedAt = now },
        new() { Id = Guid.NewGuid(), CompanyId = otherCompanyId, UserId = otherPartnerUserId, DisplayName = "北方联系人", IsOwner = true, Status = PartnerMemberStatuses.Active, CreatedAt = now },
        new() { Id = Guid.NewGuid(), CompanyId = suspendedCompanyId, UserId = suspendedUserId, DisplayName = "停用企业成员", IsOwner = true, Status = PartnerMemberStatuses.Active, CreatedAt = now }
    }).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var adminService = new ContractAdminService(db, work);
    var partnerService = new PartnerContractService(db);

    // ---- 管理端：版本附件 ----
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(Guid.Empty, buyerId, contract1Id, version2Id, Input()), null, "空组织拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, Guid.Empty, contract1Id, version2Id, Input()), null, "空用户拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, departedId, contract1Id, version2Id, Input()), "在职员工", "离职员工拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, buyerId, Guid.NewGuid(), version2Id, Input()), "合同不存在", "外组织合同拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version4Id, Input()), "合同版本不存在", "跨合同版本拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version2Id,
        Input(Enumerable.Range(0, 21).Select(i => new ContractVersionAttachmentInput { FileId = Guid.NewGuid(), SortOrder = i }).ToList())), "附件不能超过20个", "超20附件拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version2Id,
        Input([new ContractVersionAttachmentInput { FileId = ownFileId, SortOrder = 0 }, new ContractVersionAttachmentInput { FileId = ownFileId, SortOrder = 1 }])), "附件不能重复", "重复文件拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version2Id,
        Input([new ContractVersionAttachmentInput { FileId = ownFileId, SortOrder = 1 }, new ContractVersionAttachmentInput { FileId = publicFileId, SortOrder = 1 }])), "附件排序不正确", "重复排序拒绝");
    await ExpectAsync(() => adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version2Id,
        Input([new ContractVersionAttachmentInput { FileId = privateFileId, SortOrder = 0 }])), "没有使用权限", "他人私有附件拒绝");
    Check(await db.Queryable<ContractVersionAttachment>().CountAsync() == 0, "拒绝后没有附件记录");

    await adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version2Id,
        Input([new ContractVersionAttachmentInput { FileId = ownFileId, SortOrder = 1 }, new ContractVersionAttachmentInput { FileId = publicFileId, SortOrder = 0 }]));
    var version2Detail = (await adminService.GetContractAsync(orgId, contract1Id))!.Versions.Single(x => x.VersionId == version2Id);
    Check(version2Detail.Attachments.Count == 2 &&
        version2Detail.Attachments[0] is { FileName: "技术协议.pdf", FileSize: 800 } &&
        version2Detail.Attachments[1] is { FileName: "合同正文.pdf", FileSize: 1200 }, "附件登记快照并按排序返回");

    await adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version2Id,
        Input([new ContractVersionAttachmentInput { FileId = ownFileId, SortOrder = 0 }]));
    await adminService.SaveVersionAttachmentsAsync(orgId, buyerId, contract1Id, version1Id,
        Input([new ContractVersionAttachmentInput { FileId = publicFileId, SortOrder = 0 }]));
    var detail = (await adminService.GetContractAsync(orgId, contract1Id))!;
    Check(detail.Versions.Select(x => x.VersionNo).SequenceEqual([2, 1]), "版本按号降序");
    Check(detail.Versions.Single(x => x.VersionId == version2Id).Attachments.Count == 1, "版本附件全量替换");
    Check(detail.Versions.Single(x => x.VersionId == version1Id).Attachments.Single().FileName == "技术协议.pdf", "各版本附件互不影响");
    Check((await adminService.GetContractAsync(otherOrgId, contract1Id)) == null, "其他组织看不到合同");
    Check((await adminService.GetContractsAsync(otherOrgId, new ContractQuery())).TotalCount == 1, "列表不跨组织");

    // ---- 管理端：合同列表筛选 ----
    Check((await adminService.GetContractsAsync(orgId, new ContractQuery { Keyword = "CT-2026-001" })).Items.Select(x => x.Id).Single() == contract1Id, "关键字命中合同号");
    Check((await adminService.GetContractsAsync(orgId, new ContractQuery { Keyword = "服务" })).Items.Select(x => x.Id).Single() == contract2Id, "关键字命中标题");
    Check((await adminService.GetContractsAsync(orgId, new ContractQuery { CounterpartyType = "partner" })).Items.Select(x => x.Id).Single() == contract1Id, "按主体类型筛选");
    Check((await adminService.GetContractsAsync(orgId, new ContractQuery { Status = "DRAFT" })).Items.Select(x => x.Id).Single() == contract2Id, "按状态筛选");

    // ---- 管理端：授权维护 ----
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.Empty, companyId)), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), Guid.Empty)), "企业不能为空", "空企业拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), Guid.NewGuid())), "企业不存在", "不存在企业拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), companyId, now.AddDays(-1))), "授权到期时间必须晚于当前时间", "过去到期时间拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, departedId, contract2Id, Grant(Guid.NewGuid(), companyId)), "在职员工", "离职员工授权拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract3Id, Grant(Guid.NewGuid(), companyId)), "合同不存在", "外组织合同授权拒绝");

    var grantCommand = Guid.NewGuid();
    var granted = await adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(grantCommand, companyId, now.AddDays(30)));
    Check(!granted.Replayed && granted.Revision == 1, "授予返回乐观锁");
    var replay = await adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(grantCommand, companyId, now.AddDays(30)));
    Check(replay.Replayed && replay.Id == granted.Id && replay.Revision == 1, "同命令同内容重放");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(grantCommand, companyId, now.AddDays(60))), "同一命令不能用于不同内容", "同命令不同内容拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract1Id, Grant(grantCommand, companyId)), "同一命令不能用于不同内容", "同命令跨合同拒绝");
    await ExpectAsync(() => adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), companyId)), "请刷新后重试", "旧版本授权拒绝");
    var updatedGrant = await adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), companyId, now.AddDays(90), expectedRevision: 1));
    Check(!updatedGrant.Replayed && updatedGrant.Revision == 2, "授权更新提升乐观锁");

    await adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), otherCompanyId));
    var grants = await adminService.GetGrantsAsync(orgId, contract2Id, new ContractGrantQuery());
    Check(grants.TotalCount == 2 && grants.Items.Any(x => x.CompanyName == "华东制造有限公司"), "授权列表含企业快照");
    Check(grants.Items.Single(x => x.CompanyId == companyId) is { Status: "active", Revision: 2 }, "授权列表状态与版本");
    await ExpectAsync(() => adminService.GetGrantsAsync(orgId, contract3Id, new ContractGrantQuery()), "合同不存在", "外组织授权列表拒绝");

    await ExpectAsync(() => adminService.RevokeGrantAsync(orgId, buyerId, contract2Id, new RevokeContractGrantInput { CompanyId = Guid.NewGuid(), ExpectedRevision = 2 }), "授权不存在", "无授权撤权拒绝");
    await ExpectAsync(() => adminService.RevokeGrantAsync(orgId, buyerId, contract2Id, new RevokeContractGrantInput { CompanyId = otherCompanyId, ExpectedRevision = 0 }), "请刷新后重试", "旧版本撤权拒绝");
    await adminService.RevokeGrantAsync(orgId, buyerId, contract2Id, new RevokeContractGrantInput { CompanyId = otherCompanyId, ExpectedRevision = 1 });
    Check((await adminService.GetGrantsAsync(orgId, contract2Id, new ContractGrantQuery())).Items
        .Single(x => x.CompanyId == otherCompanyId).Status == "revoked", "撤权后状态 revoked");

    // ---- 门户端：成员与企业校验 ----
    await ExpectAsync(() => partnerService.GetListAsync(strangerUserId, companyId, new PartnerContractQuery()), "有效成员", "非成员拒绝");
    await ExpectAsync(() => partnerService.GetListAsync(suspendedUserId, suspendedCompanyId, new PartnerContractQuery()), "当前企业未启用", "停用企业拒绝");
    await ExpectAsync(() => partnerService.GetListAsync(partnerUserId, Guid.Empty, new PartnerContractQuery()), null, "空企业上下文拒绝");

    // ---- 门户端：白名单 ----
    Check(typeof(PartnerContractDto).GetProperty("TotalAmount") == null && typeof(PartnerContractDto).GetProperty("Terms") == null &&
        typeof(PartnerContractDto).GetProperty("Amount") == null && typeof(PartnerContractDto).GetProperty("CurrencyCode") == null &&
        typeof(PartnerContractDetailDto).GetProperty("Terms") == null && typeof(PartnerContractDetailDto).GetProperty("Checksum") == null,
        "门户DTO不含金额与条款字段");

    // ---- 门户端：可见性 ----
    var visible = await partnerService.GetListAsync(partnerUserId, companyId, new PartnerContractQuery());
    Check(visible.Items.Select(x => x.Id).ToHashSet().SetEquals([contract1Id, contract2Id]), "门户只看到主体或授权合同");
    var contract1Item = visible.Items.Single(x => x.Id == contract1Id);
    Check(contract1Item is { DocumentNo: "CT-2026-001", VersionNo: 2, AttachmentCount: 1, CompanyName: "华东制造有限公司" }, "列表默认当前生效版本与附件数");
    Check(visible.Items.All(x => !x.DocumentNo.Contains("9000")), "他组织合同不可见");

    var partnerDetail = await partnerService.GetDetailAsync(partnerUserId, companyId, contract1Id);
    Check(partnerDetail.Versions.Select(x => x.VersionNo).Single() == 2, "无授权只看到当前生效版本");
    await adminService.SaveGrantAsync(orgId, buyerId, contract1Id, Grant(Guid.NewGuid(), companyId, now.AddDays(180)));
    var grantedDetail = await partnerService.GetDetailAsync(partnerUserId, companyId, contract1Id);
    Check(grantedDetail.Versions.Select(x => x.VersionNo).SequenceEqual([2, 1]) &&
        grantedDetail.Versions.Single(x => x.VersionNo == 1).Attachments.Single().FileSize == 800, "授权后历史版本与附件可见");
    await ExpectAsync(() => partnerService.GetDetailAsync(partnerUserId, companyId, Guid.NewGuid()), "合同不存在或无权访问", "门户查不到未知合同");
    await ExpectAsync(() => partnerService.GetDetailAsync(partnerUserId, companyId, contract3Id), "合同不存在或无权访问", "门户查不到他企业合同");

    var reGranted = await adminService.SaveGrantAsync(orgId, buyerId, contract2Id, Grant(Guid.NewGuid(), otherCompanyId, expectedRevision: 2));
    Check(!reGranted.Replayed && reGranted.Revision == 3, "撤权后可重新授予");
    var otherVisible = await partnerService.GetListAsync(otherPartnerUserId, otherCompanyId, new PartnerContractQuery());
    Check(otherVisible.Items.Select(x => x.Id).ToHashSet().SetEquals([contract2Id]), "他企业只看到自己的授权");
    await ExpectAsync(() => partnerService.GetDetailAsync(otherPartnerUserId, otherCompanyId, contract1Id), "合同不存在或无权访问", "他企业看主体为别家的合同");

    // ---- 门户端：撤权与过期 ----
    await adminService.RevokeGrantAsync(orgId, buyerId, contract2Id, new RevokeContractGrantInput { CompanyId = otherCompanyId, ExpectedRevision = 3 });
    Check((await partnerService.GetListAsync(otherPartnerUserId, otherCompanyId, new PartnerContractQuery())).TotalCount == 0, "撤权后授权合同从列表消失");
    await ExpectAsync(() => partnerService.GetDetailAsync(otherPartnerUserId, otherCompanyId, contract2Id), "合同不存在或无权访问", "撤权后详情拒绝");

    await adminService.RevokeGrantAsync(orgId, buyerId, contract2Id, new RevokeContractGrantInput { CompanyId = companyId, ExpectedRevision = 2 });
    Check(!(await partnerService.GetListAsync(partnerUserId, companyId, new PartnerContractQuery())).Items.Any(x => x.Id == contract2Id), "撤权后非主体合同不可见");

    await db.Updateable<ContractPartnerGrant>().SetColumns(x => x.ExpiresAt == now.AddDays(-1))
        .Where(x => x.ContractId == contract1Id && x.CompanyId == companyId).ExecuteCommandAsync();
    var afterExpiry = await partnerService.GetListAsync(partnerUserId, companyId, new PartnerContractQuery());
    Check(afterExpiry.Items.Select(x => x.Id).ToHashSet().SetEquals([contract1Id]), "过期授权主体合同仍在列表");
    Check((await partnerService.GetDetailAsync(partnerUserId, companyId, contract1Id)).Versions.Count == 1, "过期授权后历史版本不下发");
    Check((await adminService.GetGrantsAsync(orgId, contract1Id, new ContractGrantQuery())).Items.Single(x => x.CompanyId == companyId).Expired, "管理端授权过期标记");

    // ---- 控制器 ----
    var controller = new ContractAdminController(adminService)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetContractsAsync(new ContractQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("Uid", buyerId.ToString())], "fixture"));
    var page = await controller.GetContractsAsync(new ContractQuery());
    Check(page.Success && page.Data?.TotalCount == 2, "控制器读取OrgId与Uid");
    var missing = await controller.GetContractAsync(Guid.NewGuid());
    Check(missing.Result is NotFoundResult, "不存在的合同返回404");

    Console.WriteLine($"PASS Contract SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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

static SaveVersionAttachmentsInput Input(List<ContractVersionAttachmentInput>? attachments = null) => new() { Attachments = attachments };

static SaveContractGrantInput Grant(Guid commandId, Guid companyId, DateTime? expiresAt = null, int expectedRevision = 0) => new()
{
    CommandId = commandId,
    CompanyId = companyId,
    ExpiresAt = expiresAt,
    ExpectedRevision = expectedRevision
};

static SEmployee Employee(Guid orgId, Guid userId, string name) => new()
{
    Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Name = name, EmployeeNo = name, State = 1, CreatedAt = DateTime.UtcNow
};

static ErpContract Contract(Guid id, Guid orgId, string documentNo, string title, string counterpartyType,
    Guid counterpartyId, string status, Guid currentVersionId, DateTime? start, DateTime? end) => new()
{
    Id = id, OrgId = orgId, DocumentNo = documentNo, Title = title, ContractType = "purchase",
    CounterpartyType = counterpartyType, CounterpartyId = counterpartyId, CurrentVersionId = currentVersionId,
    StartDate = start, EndDate = end, TotalAmount = 100000, CurrencyCode = "CNY", Status = status,
    Revision = 1, CreatedBy = Guid.NewGuid(), CreatedAt = DateTime.UtcNow
};

static ErpContractVersion Version(Guid id, Guid contractId, int versionNo, Guid createdBy, DateTime createdAt) => new()
{
    Id = id, ContractId = contractId, VersionNo = versionNo, Terms = "条款正文", Amount = 90000,
    Checksum = "sha256:" + id.ToString("N"), CreatedBy = createdBy, CreatedAt = createdAt
};

static FileStorage StoredFile(Guid id, Guid createdBy, string name, long size, bool isPublic) => new()
{
    Id = id, OriginalName = name, StoredName = id.ToString("N"), ContentType = "application/pdf", FileSize = size,
    FtpServerCode = "local", FtpPath = "/contract", IsPublic = isPublic, CreatedBy = createdBy, CreatedAt = DateTime.UtcNow
};
