using System.Security.Claims;
using Hui.Core.ERP.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Partner;
using Hui.Core.Partner.Entities;
using Hui.Core.SRM.Admin;
using Hui.Core.SRM.Admin.Controllers;
using Hui.Core.SRM.Entities;
using Hui.Core.SRM.Partner;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_srm_test_" + Guid.NewGuid().ToString("N") + ".db");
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
    db.CodeFirst.InitTables(typeof(ErpSupplier), typeof(FileStorage), typeof(SEmployee),
        typeof(PartnerCompany), typeof(PartnerCompanyMember), typeof(PartnerCompanyBinding),
        typeof(SrmQualification), typeof(SrmQualificationAttachment), typeof(SrmReviewDraft));
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var buyerId = Guid.NewGuid();
    var outsiderId = Guid.NewGuid();
    var departedId = Guid.NewGuid();
    var partnerUserId = Guid.NewGuid();
    var strangerUserId = Guid.NewGuid();
    var supplierId = Guid.NewGuid();
    var otherSupplierId = Guid.NewGuid();
    var unboundSupplierId = Guid.NewGuid();
    var foreignSupplierId = Guid.NewGuid();
    var companyId = Guid.NewGuid();
    var otherCompanyId = Guid.NewGuid();
    var noBindingCompanyId = Guid.NewGuid();
    var ownFileId = Guid.NewGuid();
    var publicFileId = Guid.NewGuid();
    var privateFileId = Guid.NewGuid();
    await db.Insertable(new List<SEmployee>
    {
        Employee(orgId, buyerId, "采购甲"),
        Employee(orgId, departedId, "离职"),
        Employee(otherOrgId, outsiderId, "外组织")
    }).ExecuteCommandAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == departedId).ExecuteCommandAsync();
    await db.Insertable(new List<ErpSupplier>
    {
        Supplier(supplierId, orgId, "S-001", "华东供应商"),
        Supplier(otherSupplierId, orgId, "S-002", "北方供应商"),
        Supplier(unboundSupplierId, orgId, "S-003", "未绑定供应商"),
        Supplier(foreignSupplierId, otherOrgId, "S-900", "外组织供应商")
    }).ExecuteCommandAsync();
    await db.Insertable(new List<FileStorage>
    {
        StoredFile(ownFileId, buyerId, "营业执照.pdf", 900, false),
        StoredFile(publicFileId, outsiderId, "体系证书.pdf", 400, true),
        StoredFile(privateFileId, outsiderId, "别人的文件.pdf", 60, false)
    }).ExecuteCommandAsync();
    await db.Insertable(new List<PartnerCompany>
    {
        new() { Id = companyId, Name = "华东供应商企业", Status = PartnerCompanyStatuses.Active, CreatedAt = DateTime.UtcNow },
        new() { Id = otherCompanyId, Name = "别家企业", Status = PartnerCompanyStatuses.Active, CreatedAt = DateTime.UtcNow },
        new() { Id = noBindingCompanyId, Name = "无绑定企业", Status = PartnerCompanyStatuses.Active, CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    await db.Insertable(new List<PartnerCompanyMember>
    {
        new() { Id = Guid.NewGuid(), CompanyId = companyId, UserId = partnerUserId, DisplayName = "供应商联系人", IsOwner = true, Status = PartnerMemberStatuses.Active, CreatedAt = DateTime.UtcNow },
        new() { Id = Guid.NewGuid(), CompanyId = noBindingCompanyId, UserId = strangerUserId, DisplayName = "无绑定成员", IsOwner = true, Status = PartnerMemberStatuses.Active, CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    await db.Insertable(new List<PartnerCompanyBinding>
    {
        Binding(companyId, orgId, supplierId, "active"),
        Binding(companyId, orgId, unboundSupplierId, "ended"),
        Binding(otherCompanyId, otherOrgId, foreignSupplierId, "active")
    }).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var adminService = new SrmAdminService(db, work);
    var partnerService = new PartnerQualificationService(db);
    var now = DateTime.UtcNow;

    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, departedId, Create(Guid.NewGuid(), supplierId)), "在职员工", "离职员工不能登记");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, Guid.Empty, Create(Guid.NewGuid(), supplierId)), null, "空用户拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(Guid.Empty, buyerId, Create(Guid.NewGuid(), supplierId)), null, "空组织拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.Empty, supplierId)), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), Guid.NewGuid())), "供应商不存在", "外组织供应商拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Input(Guid.NewGuid(), supplierId, name: " ")), "资质名称不能为空", "空名称拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Input(Guid.NewGuid(), supplierId, name: new string('名', 201))), "资质名称过长", "超长名称拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, new SaveQualificationInput
    {
        CommandId = Guid.NewGuid(), SupplierId = supplierId, Category = "营业执照", Name = "有效期倒挂",
        EffectiveFrom = now, ValidUntil = now.AddDays(-10)
    }), "有效期止必须不早于生效日期", "有效期倒挂拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), supplierId,
        attachments: [new SrmAttachmentInput { FileId = privateFileId }])), "没有使用权限", "他人私有附件拒绝");
    Check(await db.Queryable<SrmQualification>().CountAsync() == 0, "拒绝后没有资质记录");

    var command = Guid.NewGuid();
    var created = await adminService.SaveQualificationAsync(orgId, buyerId, Create(command, supplierId, "营业执照", "  营业执照正本  ",
        validUntil: now.AddDays(300),
        attachments: [new SrmAttachmentInput { FileId = ownFileId, SortOrder = 1 }, new SrmAttachmentInput { FileId = publicFileId, SortOrder = 0 }]));
    Check(!created.Replayed && created.Revision == 1, "新建资质返回乐观锁");
    var detail = await adminService.GetQualificationAsync(orgId, created.Id);
    Check(detail is { SupplierCode: "S-001", SupplierName: "华东供应商", Name: "营业执照正本", ExpireState: "valid", AttachmentCount: 2, CreatedByName: "采购甲" }
        && detail.Attachments[0].FileName == "体系证书.pdf" && detail.Attachments[1].FileSize == 900, "详情保存供应商快照并按排序展示附件");
    var replay = await adminService.SaveQualificationAsync(orgId, buyerId, Create(command, supplierId, "营业执照", "营业执照正本",
        validUntil: now.AddDays(300),
        attachments: [new SrmAttachmentInput { FileId = publicFileId, SortOrder = 0 }, new SrmAttachmentInput { FileId = ownFileId, SortOrder = 1 }]));
    Check(replay.Replayed && replay.Id == created.Id && replay.Revision == 1, "同命令同内容重放");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Create(command, supplierId, "营业执照", "另一份")), "同一命令不能用于不同内容", "重用命令拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), supplierId, "营业执照", "营业执照正本")), "已存在同名资质记录", "同供应商名称唯一");
    var otherSupplierQual = await adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), otherSupplierId, "营业执照", "营业执照正本"));
    Check(await db.Queryable<SrmQualification>().CountAsync(x => x.SupplierId == otherSupplierId) == 1, "不同供应商可同名");
    Check(await adminService.GetQualificationAsync(otherOrgId, created.Id) == null, "其他组织看不到资质");

    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Update(created.Id, Guid.NewGuid(), 0, supplierId)), "请刷新后重试", "旧版本拒绝");
    await ExpectAsync(() => adminService.SaveQualificationAsync(orgId, buyerId, Update(created.Id, Guid.NewGuid(), 1, otherSupplierId)), "供应商不能修改", "不能换供应商");
    var updated = await adminService.SaveQualificationAsync(orgId, buyerId, Update(created.Id, Guid.NewGuid(), 1, supplierId,
        category: "体系认证", name: "营业执照正本", validUntil: now.AddDays(10), remark: "  年检中  "));
    Check(!updated.Replayed && updated.Revision == 2, "修改提升乐观锁");
    var updatedDetail = await adminService.GetQualificationAsync(orgId, created.Id);
    Check(updatedDetail is { Category: "体系认证", ExpireState: "expiring", Remark: "年检中", AttachmentCount: 0 }, "修改生效替换附件并标记临期");

    var expired = await adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), supplierId, "许可证", "生产许可证",
        validUntil: now.AddDays(-1)));
    Check((await adminService.GetQualificationAsync(orgId, expired.Id))!.ExpireState == "expired", "过期标记");
    var noExpiry = await adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), supplierId, "准入材料", "合格供方名录"));
    Check((await adminService.GetQualificationAsync(orgId, noExpiry.Id))!.ExpireState == "none", "无有效期标记");
    var withFiles = await adminService.SaveQualificationAsync(orgId, buyerId, Create(Guid.NewGuid(), supplierId, "体系认证", "ISO9001证书",
        attachments: [new SrmAttachmentInput { FileId = ownFileId, SortOrder = 0 }, new SrmAttachmentInput { FileId = publicFileId, SortOrder = 1 }]));
    Check((await adminService.GetQualificationsAsync(orgId, new SrmQualificationQuery { ExpireState = "expiring" })).Items.Select(x => x.Id).Single() == created.Id, "按临期筛选");
    Check((await adminService.GetQualificationsAsync(orgId, new SrmQualificationQuery { ExpireState = "expired" })).Items.Select(x => x.Id).Single() == expired.Id, "按过期筛选");
    Check((await adminService.GetQualificationsAsync(orgId, new SrmQualificationQuery { ExpireState = "none" })).Items.Count() == 3, "按无期限筛选");
    await ExpectAsync(() => adminService.GetQualificationsAsync(orgId, new SrmQualificationQuery { ExpireState = "soon" }), "过期状态不正确", "未知过期状态拒绝");
    Check((await adminService.GetQualificationsAsync(orgId, new SrmQualificationQuery { Keyword = "华东" })).TotalCount == 4, "关键字命中供应商快照");
    var options = await adminService.GetSupplierOptionsAsync(orgId, null);
    Check(options.Count == 3 && options[0].Code == "S-001", "供应商选项按组织与编码排序");
    Check((await adminService.GetSupplierOptionsAsync(orgId, "S-003")).Count == 1, "供应商选项关键字过滤");
    Check((await adminService.GetSupplierOptionsAsync(otherOrgId, null)).Count == 1, "供应商选项不跨组织");
    Check((await adminService.GetQualificationsAsync(otherOrgId, new SrmQualificationQuery())).TotalCount == 0, "列表不跨组织");

    await ExpectAsync(() => adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { SupplierId = Guid.NewGuid(), Summary = "x" }), "供应商不存在", "外组织供应商评审拒绝");
    await ExpectAsync(() => adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { SupplierId = supplierId, Summary = " " }), "评审内容不能为空", "空评审内容拒绝");
    await ExpectAsync(() => adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { SupplierId = supplierId, Summary = "ok", Conclusion = "maybe" }), "评审结论不正确", "未知结论拒绝");
    var draft = await adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { SupplierId = supplierId, Summary = "  材料齐全，建议准入。  ", Conclusion = "approved" });
    Check(draft.Revision == 0 && draft.SupplierCode == "S-001" && draft.Conclusion == "approved", "评审草稿创建");
    await ExpectAsync(() => adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { SupplierId = supplierId, Summary = "重复" }), "已存在评审草稿", "同供应商草稿唯一");
    await ExpectAsync(() => adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { Id = draft.Id, SupplierId = supplierId, Summary = "改", ExpectedRevision = 9 }), "请刷新后重试", "草稿旧版本拒绝");
    await ExpectAsync(() => adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { Id = draft.Id, SupplierId = otherSupplierId, Summary = "改" }), "供应商不能修改", "草稿不能换供应商");
    var draftUpdated = await adminService.SaveReviewDraftAsync(orgId, buyerId, new SaveReviewDraftInput { Id = draft.Id, SupplierId = supplierId, Summary = "改：补充体系证书。", Conclusion = null, ExpectedRevision = 0 });
    Check(draftUpdated.Revision == 1 && draftUpdated.Conclusion == null && draftUpdated.ReviewerName == "采购甲", "草稿覆盖更新");
    Check(await adminService.GetReviewDraftAsync(otherOrgId, draft.Id) == null, "其他组织看不到评审草稿");

    var controller = new SrmAdminController(adminService)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };
    try { await controller.GetQualificationsAsync(new SrmQualificationQuery()); throw new InvalidOperationException("缺组织claim应拒绝"); }
    catch (UnauthorizedAccessException) { checks++; }
    controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(
        [new Claim("OrgId", orgId.ToString()), new Claim("Uid", buyerId.ToString())], "fixture"));
    var page = await controller.GetQualificationsAsync(new SrmQualificationQuery());
    Check(page.Success && page.Data?.TotalCount == 5, "控制器读取OrgId与Uid");
    var missing = await controller.GetQualificationAsync(Guid.NewGuid());
    Check(missing.Result is NotFoundResult, "不存在的资质返回404");

    // 门户 Controller 依赖 ABP 运行时注入的 CurrentUser，隔离环境只验服务层访问控制；请求头解析与 PartnerController 同形，留给 Host 集成验收。
    await ExpectAsync(() => partnerService.GetListAsync(strangerUserId, companyId, new PartnerQualificationQuery()), "有效成员", "非成员拒绝");
    await ExpectAsync(() => partnerService.GetListAsync(strangerUserId, noBindingCompanyId, new PartnerQualificationQuery()), "供应商身份", "无供应商绑定拒绝");
    await ExpectAsync(() => partnerService.GetListAsync(partnerUserId, Guid.Empty, new PartnerQualificationQuery()), null, "空企业上下文拒绝");
    var visible = await partnerService.GetListAsync(partnerUserId, companyId, new PartnerQualificationQuery());
    Check(visible.TotalCount == 4, "门户只看到绑定供应商的资质");
    Check(visible.Items.All(x => x.ExpireState.Length > 0), "门户返回过期状态");
    var byExpiring = await partnerService.GetListAsync(partnerUserId, companyId, new PartnerQualificationQuery { ExpireState = "expiring" });
    Check(byExpiring.Items.Select(x => x.Id).Single() == created.Id, "门户按临期筛选");
    var byKeyword = await partnerService.GetListAsync(partnerUserId, companyId, new PartnerQualificationQuery { Keyword = "执照" });
    Check(byKeyword.TotalCount == 1, "门户关键字筛选");
    var partnerDetail = await partnerService.GetDetailAsync(partnerUserId, companyId, withFiles.Id);
    Check(partnerDetail.Attachments.Count == 2 && partnerDetail.Attachments[0].FileName == "营业执照.pdf", "门户详情含附件快照");
    await ExpectAsync(() => partnerService.GetDetailAsync(partnerUserId, companyId, otherSupplierQual.Id), "资质不存在或无权访问", "未绑定供应商资质对门户不可见");
    await ExpectAsync(() => partnerService.GetDetailAsync(partnerUserId, companyId, Guid.NewGuid()), "资质不存在或无权访问", "门户查不到他企业资质");

    Console.WriteLine($"PASS SRM SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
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


static SaveQualificationInput Create(Guid commandId, Guid supplierId, string category = "营业执照", string? name = "营业执照正本",
    DateTime? validUntil = null, List<SrmAttachmentInput>? attachments = null) =>
    Input(commandId, supplierId, category, name, validUntil, attachments: attachments);

static SaveQualificationInput Input(Guid commandId, Guid supplierId, string category = "营业执照", string? name = "营业执照正本",
    DateTime? validUntil = null, string? remark = null, List<SrmAttachmentInput>? attachments = null) => new()
{
    CommandId = commandId,
    ExpectedRevision = 0,
    SupplierId = supplierId,
    Category = category,
    Name = name ?? "",
    EffectiveFrom = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
    ValidUntil = validUntil,
    Remark = remark,
    Attachments = attachments
};

static SaveQualificationInput Update(Guid id, Guid commandId, int expectedRevision, Guid supplierId,
    string category = "营业执照", string name = "营业执照正本", DateTime? validUntil = null, string? remark = null,
    List<SrmAttachmentInput>? attachments = null) => new()
{
    Id = id,
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    SupplierId = supplierId,
    Category = category,
    Name = name,
    EffectiveFrom = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
    ValidUntil = validUntil,
    Remark = remark,
    Attachments = attachments
};

static SEmployee Employee(Guid orgId, Guid userId, string name) => new()
{
    Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Name = name, EmployeeNo = name, State = 1, CreatedAt = DateTime.UtcNow
};

static ErpSupplier Supplier(Guid id, Guid orgId, string code, string name) => new()
{
    Id = id, OrgId = orgId, Code = code, Name = name, Enabled = true, CreatedBy = Guid.NewGuid(), CreatedAt = DateTime.UtcNow
};

static FileStorage StoredFile(Guid id, Guid createdBy, string name, long size, bool isPublic) => new()
{
    Id = id, OriginalName = name, StoredName = id.ToString("N"), ContentType = "application/pdf", FileSize = size,
    FtpServerCode = "local", FtpPath = "/srm", IsPublic = isPublic, CreatedBy = createdBy, CreatedAt = DateTime.UtcNow
};

static PartnerCompanyBinding Binding(Guid companyId, Guid orgId, Guid businessId, string status) => new()
{
    Id = Guid.NewGuid(), CompanyId = companyId, OrgId = orgId, BindingType = PartnerBindingTypes.Supplier,
    BusinessId = businessId, Status = status, CreatedBy = Guid.NewGuid(), CreatedAt = DateTime.UtcNow
};
