using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Partner;
using Hui.Core.Partner.Admin;
using Hui.Core.Partner.Entities;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

if (args.Contains("--purchase-order-sql"))
{
    PurchaseOrderReadChecks.CheckSqlAndContract();
    return 0;
}

var connectionString = Environment.GetEnvironmentVariable("ASTER_PARTNER_TEST_CONNECTION");
if (string.IsNullOrWhiteSpace(connectionString))
{
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    if (File.Exists(secretsPath))
    {
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
        if (secrets.RootElement.TryGetProperty("Database:ConnectionString", out var secret))
            connectionString = secret.GetString();
    }
}
if (string.IsNullOrWhiteSpace(connectionString))
{
    Console.Error.WriteLine("No local test connection. Set ASTER_PARTNER_TEST_CONNECTION or configure Host User Secrets.");
    return 2;
}
var builder = new NpgsqlConnectionStringBuilder(connectionString);
if (builder.Host is not ("localhost" or "127.0.0.1" or "::1") || builder.Database != "aster")
{
    Console.Error.WriteLine("Integration checks require a local aster database.");
    return 2;
}

var schema = "partner_test_" + IdGenerator.New().ToString("N");
var schemaCreated = false;
await using var adminConnection = new NpgsqlConnection(builder.ConnectionString);
var stage = "connect";
try
{
    await adminConnection.OpenAsync();
    await ExecuteSqlAsync(adminConnection, $"create schema {schema}");
    schemaCreated = true;
    builder.SearchPath = schema;
    using var db = CreateDb(builder.ConnectionString);

    stage = "init tables";
    db.CodeFirst.InitTables(
        typeof(SUser), typeof(SUserInfo), typeof(SOrg),
        typeof(ErpSupplier),
        typeof(PartnerCompany),
        typeof(PartnerCompanyMember),
        typeof(PartnerMemberRole),
        typeof(PartnerCompanyBinding),
        typeof(PartnerInvitation),
        typeof(ErpCurrency),
        typeof(ErpUom),
        typeof(ErpMaterial),
        typeof(ErpInquiry),
        typeof(ErpInquiryItem),
        typeof(ErpInquirySupplier),
        typeof(ErpSupplierQuotation),
        typeof(ErpSupplierQuotationItem),
        typeof(ErpInquiryAwardCommand));

    var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var partnerService = new PartnerService(db, work);
    var adminService = new PartnerAdminService(db, work);

    var checks = 0;
    void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException("Failed: " + name);
        checks++;
        Console.WriteLine($"[PASS] {name}");
    }

    stage = "seed test data";
    var internalAdminId = IdGenerator.New();
    var userOwnerId = IdGenerator.New();
    var userMemberId = IdGenerator.New();
    var userOtherId = IdGenerator.New();
    var orgId = IdGenerator.New();
    var supplier1Id = IdGenerator.New();
    var supplier2Id = IdGenerator.New();

    await db.Insertable(new[]
    {
        new SUser { Id = internalAdminId, Account = "internal_admin", LoginName = "admin_buyer", State = 1, PasswordHash = "FIXTURE", CreatedAt = DateTime.UtcNow },
        new SUser { Id = userOwnerId, Account = "partner_owner", LoginName = "ext_owner", State = 1, PasswordHash = "FIXTURE", CreatedAt = DateTime.UtcNow },
        new SUser { Id = userMemberId, Account = "partner_member", LoginName = "ext_member", State = 1, PasswordHash = "FIXTURE", CreatedAt = DateTime.UtcNow },
        new SUser { Id = userOtherId, Account = "partner_other", LoginName = "ext_other", State = 1, PasswordHash = "FIXTURE", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();

    await db.Insertable(new[]
    {
        new SUserInfo { UserId = internalAdminId, Name = "内部采购主管", CreatedAt = DateTime.UtcNow },
        new SUserInfo { UserId = userOwnerId, Name = "外部企业法人", CreatedAt = DateTime.UtcNow },
        new SUserInfo { UserId = userMemberId, Name = "外部销售专员", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();

    await db.Insertable(new SOrg
    {
        Id = orgId,
        Code = "ORG001",
        Name = "集团采购本部",
        Type = "company",
        Sort = 1,
        Enabled = true,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();

    await db.Insertable(new[]
    {
        new ErpSupplier { Id = supplier1Id, OrgId = orgId, Code = "SUP001", Name = "供应商甲科技有限公司", TaxNo = "91110000SUP001", ContactName = "张总", Phone = "13800000001", Email = "zhang@sup-a.com", CreatedAt = DateTime.UtcNow },
        new ErpSupplier { Id = supplier2Id, OrgId = orgId, Code = "SUP002", Name = "供应商乙实业有限公司", TaxNo = "91110000SUP002", ContactName = "李总", Phone = "13800000002", Email = "li@sup-b.com", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();

    stage = "admin open supplier collaboration";
    var openResult = await adminService.OpenSupplierCollaborationAsync(internalAdminId, new AdminOpenSupplierCollaborationInput
    {
        OrgId = orgId,
        SupplierId = supplier1Id,
        CompanyName = "供应商甲科技有限公司",
        UnifiedCreditCode = "91110000SUP001",
        InviteeEmail = "zhang@sup-a.com"
    });
    Check(openResult.CompanyId != Guid.Empty, "Supplier collaboration opened with company created");
    Check(!string.IsNullOrWhiteSpace(openResult.InvitationToken), "Raw invitation token generated for distribution");
    Check(openResult.InvitationId != Guid.Empty, "Invitation record created");

    var companyId = openResult.CompanyId;
    var rawToken = openResult.InvitationToken;

    // 验证数据库只保存 SHA-256 哈希，不保存明文 Token
    var storedInvitation = await db.Queryable<PartnerInvitation>().FirstAsync(x => x.Id == openResult.InvitationId);
    Check(storedInvitation.TokenHash.Length == 64, "Invitation token hash is 64 hex chars (SHA-256)");
    Check(!storedInvitation.TokenHash.Equals(rawToken, StringComparison.OrdinalIgnoreCase), "Raw token is NOT stored in plain text");
    Check(storedInvitation.Status == PartnerInvitationStatuses.Pending, "Invitation status is pending");

    // 验证企业初始状态为 Pending
    var company = await db.Queryable<PartnerCompany>().InSingleAsync(companyId);
    Check(company.Status == PartnerCompanyStatuses.Pending, "Company status initialized as pending");

    // 验证 ERP 供应商绑定建立
    var binding = await db.Queryable<PartnerCompanyBinding>().FirstAsync(x => x.CompanyId == companyId);
    Check(binding.OrgId == orgId && binding.BusinessId == supplier1Id && binding.BindingType == PartnerBindingTypes.Supplier, "Company bound to ERP supplier");

    // 重复开通同一供应商应被拒绝
    Check(await BusinessFailureAsync(() => adminService.OpenSupplierCollaborationAsync(internalAdminId, new AdminOpenSupplierCollaborationInput
    {
        OrgId = orgId,
        SupplierId = supplier1Id,
        CompanyName = "供应商甲科技有限公司"
    })), "Re-opening collaboration for already bound supplier is rejected");

    stage = "accept invitation and company activation";
    // 错误 Token 接受失败
    Check(await BusinessFailureAsync(() => partnerService.AcceptInvitationAsync(userOwnerId, "invalid_dummy_token")),
        "Invalid token acceptance rejected");

    // 正常接受邀请
    var acceptedCompanyId = await partnerService.AcceptInvitationAsync(userOwnerId, rawToken);
    Check(acceptedCompanyId == companyId, "Invitation accepted by external user");

    // 企业状态自动激活为 active
    company = await db.Queryable<PartnerCompany>().InSingleAsync(companyId);
    Check(company.Status == PartnerCompanyStatuses.Active, "Company activated automatically upon Owner acceptance");

    // 外部人员成为企业 Owner 成员
    var ownerMemberRecord = await db.Queryable<PartnerCompanyMember>().FirstAsync(x => x.CompanyId == companyId && x.UserId == userOwnerId);
    Check(ownerMemberRecord.IsOwner && ownerMemberRecord.Status == PartnerMemberStatuses.Active, "Accepted user became active Owner member");

    // 成员拥有 owner 与 commercial 角色
    var ownerRoles = await db.Queryable<PartnerMemberRole>().Where(r => r.MemberId == ownerMemberRecord.Id).Select(r => r.RoleCode).ToListAsync();
    Check(ownerRoles.Contains(PartnerRoles.Owner) && ownerRoles.Contains(PartnerRoles.Commercial), "Owner member assigned owner and commercial roles");

    // 同一邀请不可被再次接受
    Check(await BusinessFailureAsync(() => partnerService.AcceptInvitationAsync(userOtherId, rawToken)),
        "Already accepted invitation cannot be accepted again");

    stage = "context resolution and tenant isolation";
    var myCompanies = await partnerService.GetMyCompaniesAsync(userOwnerId);
    Check(myCompanies.Count == 1 && myCompanies[0].CompanyId == companyId && myCompanies[0].IsOwner, "GetMyCompaniesAsync returns bound active company");

    var context = await partnerService.GetContextAsync(userOwnerId, companyId);
    Check(context.IsOwner && context.Bindings.Any(b => b.BusinessId == supplier1Id), "GetContextAsync resolves supplier binding");
    Check(context.AllowedModules.Contains("rfq") && context.AllowedModules.Contains("purchase_order"), "AllowedModules contains supplier modules (rfq, po)");

    // 未授权用户访问企业上下文被强隔离拒绝
    Check(await BusinessFailureAsync(() => partnerService.GetContextAsync(userOtherId, companyId)),
        "Unbound user access to company context rejected (Tenant Isolation)");
    Check(await BusinessFailureAsync(() => partnerService.GetMembersAsync(userOtherId, companyId)),
        "Unbound user reading members list rejected (Tenant Isolation)");

    stage = "member invitation and role assignment";
    // 未授权用户尝试发邀请被拒绝
    Check(await BusinessFailureAsync(() => partnerService.CreateInvitationAsync(userOtherId, companyId, new CreateMemberInvitationInput
    {
        RoleCodes = [PartnerRoles.Commercial]
    })), "Non-member cannot create invitations");

    // Owner 发起成员邀请（赋予 commercial 与 finance 角色）
    var memberInvite = await partnerService.CreateInvitationAsync(userOwnerId, companyId, new CreateMemberInvitationInput
    {
        RoleCodes = [PartnerRoles.Commercial, PartnerRoles.Finance],
        InviteeEmail = "sales@sup-a.com"
    });
    Check(!string.IsNullOrWhiteSpace(memberInvite.Token), "Member invitation created by Owner");

    // 成员接受邀请
    await partnerService.AcceptInvitationAsync(userMemberId, memberInvite.Token);
    var memberContext = await partnerService.GetContextAsync(userMemberId, companyId);
    Check(!memberContext.IsOwner && memberContext.Roles.Contains(PartnerRoles.Commercial) && memberContext.Roles.Contains(PartnerRoles.Finance),
        "Invited member accepted and assigned commercial and finance roles without Owner privilege");

    stage = "last owner protection";
    var members = await partnerService.GetMembersAsync(userOwnerId, companyId);
    var ownerMember = members.Single(x => x.UserId == userOwnerId);
    var salesMember = members.Single(x => x.UserId == userMemberId);

    // 尝试降权唯一的 Owner（移除 owner 角色）-> 必须被拦截！
    Check(await BusinessFailureAsync(() => partnerService.UpdateMemberRolesAsync(userOwnerId, companyId, ownerMember.MemberId, new UpdateMemberRolesInput
    {
        RoleCodes = [PartnerRoles.Viewer]
    })), "Demoting the last Owner is strictly prevented");

    // 尝试停用唯一的 Owner -> 必须被拦截！
    Check(await BusinessFailureAsync(() => partnerService.DisableMemberAsync(userOwnerId, companyId, ownerMember.MemberId)),
        "Disabling the last Owner is strictly prevented");

    // 将普通成员提拔为 Owner（此时企业有两位 Owner）
    await partnerService.UpdateMemberRolesAsync(userOwnerId, companyId, salesMember.MemberId, new UpdateMemberRolesInput
    {
        RoleCodes = [PartnerRoles.Owner, PartnerRoles.Commercial]
    });
    var updatedMembers = await partnerService.GetMembersAsync(userOwnerId, companyId);
    Check(updatedMembers.Count(x => x.IsOwner) == 2, "Second Owner successfully appointed");

    // 现在有两位 Owner，原 Owner 可以正常降权为 Admin
    await partnerService.UpdateMemberRolesAsync(userOwnerId, companyId, ownerMember.MemberId, new UpdateMemberRolesInput
    {
        RoleCodes = [PartnerRoles.Admin]
    });
    var afterDemote = await partnerService.GetMembersAsync(userOwnerId, companyId);
    Check(!afterDemote.Single(x => x.MemberId == ownerMember.MemberId).IsOwner, "Owner demotion allowed when another active Owner exists");

    stage = "invitation revoke";
    var revokeInvite = await partnerService.CreateInvitationAsync(userMemberId, companyId, new CreateMemberInvitationInput
    {
        RoleCodes = [PartnerRoles.Viewer]
    });
    await partnerService.RevokeInvitationAsync(userMemberId, companyId, revokeInvite.InvitationId);

    Check(await BusinessFailureAsync(() => partnerService.AcceptInvitationAsync(userOtherId, revokeInvite.Token)),
        "Revoked invitation cannot be accepted");

    stage = "rfq and quotation lifecycle (SIDE-PP04)";
    var currencyCnyId = IdGenerator.New();
    var uomKgId = IdGenerator.New();
    var mat1Id = IdGenerator.New();
    var mat2Id = IdGenerator.New();

    await db.Insertable(new ErpCurrency { Id = currencyCnyId, Code = "CNY", Name = "人民币", DecimalDigits = 2, Enabled = true, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new ErpUom { Id = uomKgId, Code = "KG", Name = "千克", PrecisionDigits = 2, Enabled = true, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new[]
    {
        new ErpMaterial { Id = mat1Id, OrgId = orgId, Code = "M001", Name = "冷轧钢板", Specification = "2.0mm*1250*C", BaseUomId = uomKgId, Enabled = true, CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow },
        new ErpMaterial { Id = mat2Id, OrgId = orgId, Code = "M002", Name = "高强螺栓", Specification = "M12*50", BaseUomId = uomKgId, Enabled = true, CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();

    // 询价1：正常已发布询价单（邀请供应商甲）
    var inquiry1Id = IdGenerator.New();
    var inquiry1Item1Id = IdGenerator.New();
    var inquiry1Item2Id = IdGenerator.New();
    await db.Insertable(new ErpInquiry
    {
        Id = inquiry1Id,
        OrgId = orgId,
        InquiryNo = "IQ202610150001",
        Title = "2026Q4钢材与标准件常规询价",
        Status = "PUBLISHED",
        PublishedAt = DateTime.UtcNow.AddHours(-2),
        QuoteDeadlineAt = DateTime.UtcNow.AddDays(7),
        CreatedBy = internalAdminId,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
    await db.Insertable(new[]
    {
        new ErpInquiryItem { Id = inquiry1Item1Id, InquiryId = inquiry1Id, LineNo = 1, MaterialId = mat1Id, UomId = uomKgId, Quantity = 100m, RequiredDate = DateTime.UtcNow.AddDays(14) },
        new ErpInquiryItem { Id = inquiry1Item2Id, InquiryId = inquiry1Id, LineNo = 2, MaterialId = mat2Id, UomId = uomKgId, Quantity = 500m, RequiredDate = DateTime.UtcNow.AddDays(14) }
    }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquirySupplier
    {
        InquiryId = inquiry1Id,
        SupplierId = supplier1Id,
        InvitedAt = DateTime.UtcNow.AddHours(-2),
        ResponseStatus = "INVITED",
        CreatedBy = internalAdminId,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();

    // 询价2：已截止询价单（邀请供应商甲）
    var inquiry2Id = IdGenerator.New();
    var inquiry2Item1Id = IdGenerator.New();
    await db.Insertable(new ErpInquiry
    {
        Id = inquiry2Id,
        OrgId = orgId,
        InquiryNo = "IQ202610150002",
        Title = "逾期询价单",
        Status = "PUBLISHED",
        PublishedAt = DateTime.UtcNow.AddDays(-5),
        QuoteDeadlineAt = DateTime.UtcNow.AddDays(-1),
        CreatedBy = internalAdminId,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquiryItem { Id = inquiry2Item1Id, InquiryId = inquiry2Id, LineNo = 1, MaterialId = mat1Id, UomId = uomKgId, Quantity = 50m }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquirySupplier { InquiryId = inquiry2Id, SupplierId = supplier1Id, InvitedAt = DateTime.UtcNow.AddDays(-5), ResponseStatus = "INVITED", CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();

    // 询价3：待拒绝询价单（邀请供应商甲）
    var inquiry3Id = IdGenerator.New();
    var inquiry3Item1Id = IdGenerator.New();
    await db.Insertable(new ErpInquiry
    {
        Id = inquiry3Id,
        OrgId = orgId,
        InquiryNo = "IQ202610150003",
        Title = "拟拒绝询价单",
        Status = "PUBLISHED",
        PublishedAt = DateTime.UtcNow.AddHours(-1),
        QuoteDeadlineAt = DateTime.UtcNow.AddDays(3),
        CreatedBy = internalAdminId,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquiryItem { Id = inquiry3Item1Id, InquiryId = inquiry3Id, LineNo = 1, MaterialId = mat1Id, UomId = uomKgId, Quantity = 20m }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquirySupplier { InquiryId = inquiry3Id, SupplierId = supplier1Id, InvitedAt = DateTime.UtcNow.AddHours(-1), ResponseStatus = "INVITED", CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();

    // 询价4：草稿询价单（内部草稿，外部供应商不可见）
    var inquiry4Id = IdGenerator.New();
    await db.Insertable(new ErpInquiry { Id = inquiry4Id, OrgId = orgId, InquiryNo = "IQ202610150004", Title = "草稿询价单", Status = "DRAFT", CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquirySupplier { InquiryId = inquiry4Id, SupplierId = supplier1Id, InvitedAt = DateTime.UtcNow, ResponseStatus = "INVITED", CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();

    // 询价5：仅邀请供应商乙的询价单（供应商甲不可见）
    var inquiry5Id = IdGenerator.New();
    var inquiry5Item1Id = IdGenerator.New();
    await db.Insertable(new ErpInquiry { Id = inquiry5Id, OrgId = orgId, InquiryNo = "IQ202610150005", Title = "仅乙供应商询价单", Status = "PUBLISHED", PublishedAt = DateTime.UtcNow, QuoteDeadlineAt = DateTime.UtcNow.AddDays(5), CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquiryItem { Id = inquiry5Item1Id, InquiryId = inquiry5Id, LineNo = 1, MaterialId = mat1Id, UomId = uomKgId, Quantity = 80m, RequiredDate = DateTime.UtcNow.AddDays(20) }).ExecuteCommandAsync();
    await db.Insertable(new ErpInquirySupplier { InquiryId = inquiry5Id, SupplierId = supplier2Id, InvitedAt = DateTime.UtcNow, ResponseStatus = "INVITED", CreatedBy = internalAdminId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();

    // 验证 RFQ 列表查询与租户/供应商强隔离
    var rfqList = await partnerService.GetRfqsAsync(userOwnerId, companyId);
    Check(rfqList.Count == 3, "GetRfqsAsync returns all 3 published RFQs invited to bound supplier");
    Check(!rfqList.Any(x => x.InquiryId == inquiry4Id), "DRAFT RFQ is not exposed to external portal");
    Check(!rfqList.Any(x => x.InquiryId == inquiry5Id), "RFQ inviting competing suppliers is strictly isolated");
    Check(await BusinessFailureAsync(() => partnerService.GetRfqsAsync(userOtherId, companyId)), "Unbound user cannot read supplier RFQ list");

    // 验证 RFQ 详情查询（投影物料、单位，脱敏内部请购与预算来源）
    var rfqDetail = await partnerService.GetRfqDetailAsync(userOwnerId, companyId, inquiry1Id);
    Check(rfqDetail.Items.Count == 2, "GetRfqDetailAsync returns all inquiry items");
    Check(rfqDetail.Items[0].MaterialCode == "M001" && rfqDetail.Items[0].UomName == "千克", "Material code and UoM are properly projected");
    Check(rfqDetail.Items[1].Specification == "M12*50", "Specification accurately populated");
    Check(rfqDetail.LatestQuotation == null, "LatestQuotation is initially null before quoting");
    Check(await BusinessFailureAsync(() => partnerService.GetRfqDetailAsync(userOwnerId, companyId, inquiry5Id)), "Cannot view RFQ not invited to current supplier");

    // 验证拒绝询价 (Decline)
    await partnerService.DeclineRfqAsync(userMemberId, companyId, inquiry3Id, new PartnerDeclineRfqInput
    {
        Reason = "当前产线排产已满，无法在交期内交付"
    });
    var inv3 = await db.Queryable<ErpInquirySupplier>().FirstAsync(x => x.InquiryId == inquiry3Id && x.SupplierId == supplier1Id);
    Check(inv3.ResponseStatus == "DECLINED" && inv3.ResponseReason!.Contains("排产已满"), "Inquiry successfully declined with reason recorded");
    Check(await BusinessFailureAsync(() => partnerService.DeclineRfqAsync(userMemberId, companyId, inquiry3Id, new PartnerDeclineRfqInput { Reason = "重复拒绝" })),
        "Cannot decline an already declined RFQ");
    Check(await BusinessFailureAsync(() => partnerService.SaveQuotationDraftAsync(userMemberId, companyId, inquiry3Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry3Item1Id, UnitPrice = 100 }]
    })), "Cannot save quotation draft for declined RFQ");

    // 验证截止时间校验
    Check(await BusinessFailureAsync(() => partnerService.SaveQuotationDraftAsync(userMemberId, companyId, inquiry2Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry2Item1Id, UnitPrice = 100 }]
    })), "Cannot quote on RFQ after quote deadline has passed");

    // 验证保存报价草稿 (Draft Quotation)
    var draft1 = await partnerService.SaveQuotationDraftAsync(userMemberId, companyId, inquiry1Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(30),
        ExpectedRevision = 0,
        Items =
        [
            new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 45.50m, TaxRate = 13m },
            new() { InquiryItemId = inquiry1Item2Id, UnitPrice = 8.20m, TaxRate = 0.13m }
        ]
    });
    Check(draft1.Status == "DRAFT" && draft1.VersionNo == 1 && draft1.Revision == 0, "Quotation draft created with version 1 and revision 0");
    Check(draft1.Items.Count == 2 && draft1.Items[0].TaxRate == 0.13m, "TaxRate percentage input (13) normalized to 0.13");
    Check(draft1.Items[0].TotalAmount > 0 && draft1.Items[0].TaxAmount > 0, "Quotation item tax amount and total amount computed");

    // 验证乐观锁并发冲突
    Check(await BusinessFailureAsync(() => partnerService.SaveQuotationDraftAsync(userMemberId, companyId, inquiry1Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        ExpectedRevision = 999,
        Items = [new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 50m }]
    })), "Draft save with stale expected revision is rejected");

    // 验证更新草稿
    var draftUpdate = await partnerService.SaveQuotationDraftAsync(userMemberId, companyId, inquiry1Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(45),
        ExpectedRevision = draft1.Revision,
        Items =
        [
            new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 46.00m, TaxRate = 0.13m },
            new() { InquiryItemId = inquiry1Item2Id, UnitPrice = 8.00m, TaxRate = 0.13m }
        ]
    });
    Check(draftUpdate.Revision == draft1.Revision + 1, "Draft revision incremented upon update");

    // 验证提交报价（缺少部分明细行被拦截）
    Check(await BusinessFailureAsync(() => partnerService.SubmitQuotationAsync(userMemberId, companyId, inquiry1Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 46.00m }]
    })), "Submitting quote without quoting all inquiry items is rejected");

    // 正常提交报价 (Version 1)
    var submit1 = await partnerService.SubmitQuotationAsync(userMemberId, companyId, inquiry1Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(45),
        ExpectedRevision = draftUpdate.Revision,
        Items =
        [
            new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 46.00m, TaxRate = 0.13m },
            new() { InquiryItemId = inquiry1Item2Id, UnitPrice = 8.00m, TaxRate = 0.13m }
        ]
    });
    Check(submit1.Status == "SUBMITTED" && submit1.VersionNo == 1 && submit1.SubmittedAt.HasValue, "Quotation draft promoted to SUBMITTED status");

    var inv1 = await db.Queryable<ErpInquirySupplier>().FirstAsync(x => x.InquiryId == inquiry1Id && x.SupplierId == supplier1Id);
    Check(inv1.ResponseStatus == "RESPONDED" && inv1.RespondedAt.HasValue, "Inquiry supplier invitation marked RESPONDED");

    // 已提交报价后不可拒绝询价
    Check(await BusinessFailureAsync(() => partnerService.DeclineRfqAsync(userMemberId, companyId, inquiry1Id, new PartnerDeclineRfqInput { Reason = "反悔拒绝" })),
        "Cannot decline RFQ after quotation has been submitted");

    // 验证多版本非破坏性报价 (Version 2 & SupersedesId)
    var submit2 = await partnerService.SubmitQuotationAsync(userMemberId, companyId, inquiry1Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(60),
        ExpectedRevision = 0,
        Items =
        [
            new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 44.50m, TaxRate = 0.13m },
            new() { InquiryItemId = inquiry1Item2Id, UnitPrice = 7.90m, TaxRate = 0.13m }
        ]
    });
    Check(submit2.VersionNo == 2 && submit2.Status == "SUBMITTED", "New quotation version 2 created upon re-submission");

    var v1Row = await db.Queryable<ErpSupplierQuotation>().InSingleAsync(submit1.QuotationId);
    var v2Row = await db.Queryable<ErpSupplierQuotation>().InSingleAsync(submit2.QuotationId);
    Check(v1Row.Status == "SUPERSEDED", "Version 1 transitioned to SUPERSEDED (non-destructive history)");
    Check(v2Row.SupersedesId == v1Row.Id, "Version 2 explicitly links SupersedesId to Version 1");

    var rfqAfterV2 = await partnerService.GetRfqDetailAsync(userOwnerId, companyId, inquiry1Id);
    Check(rfqAfterV2.LatestQuotation?.VersionNo == 2 && rfqAfterV2.LatestQuotation.Status == "SUBMITTED",
        "GetRfqDetailAsync reflects latest version 2 quotation");

    stage = "PARTNER15-AT: company B collaboration and tenant A/B mutual isolation";
    var userOwnerBId = IdGenerator.New();
    await db.Insertable(new SUser { Id = userOwnerBId, Account = "partner_owner_b", LoginName = "ext_owner_b", State = 1, PasswordHash = "FIXTURE", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SUserInfo { UserId = userOwnerBId, Name = "外部企业乙法人", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();

    var openResultB = await adminService.OpenSupplierCollaborationAsync(internalAdminId, new AdminOpenSupplierCollaborationInput
    {
        OrgId = orgId,
        SupplierId = supplier2Id,
        CompanyName = "供应商乙实业有限公司",
        UnifiedCreditCode = "91110000SUP002",
        InviteeEmail = "li@sup-b.com"
    });
    var companyBId = openResultB.CompanyId;
    var rawTokenB = openResultB.InvitationToken;
    var acceptedCompanyBId = await partnerService.AcceptInvitationAsync(userOwnerBId, rawTokenB);
    Check(acceptedCompanyBId == companyBId, "Company B invitation accepted by Owner B");

    // 双向企业上下文强隔离 (Tenant Isolation)
    Check(await BusinessFailureAsync(() => partnerService.GetContextAsync(userOwnerBId, companyId)),
        "Owner B reading Company A context is rejected");
    Check(await BusinessFailureAsync(() => partnerService.GetMembersAsync(userOwnerBId, companyId)),
        "Owner B reading Company A members is rejected");
    Check(await BusinessFailureAsync(() => partnerService.GetContextAsync(userOwnerId, companyBId)),
        "Owner A reading Company B context is rejected");
    Check(await BusinessFailureAsync(() => partnerService.GetMembersAsync(userOwnerId, companyBId)),
        "Owner A reading Company B members is rejected");
    Check(await BusinessFailureAsync(() => partnerService.CreateInvitationAsync(userOwnerBId, companyId, new CreateMemberInvitationInput { RoleCodes = [PartnerRoles.Viewer] })),
        "Owner B inviting members to Company A is rejected");
    Check(await BusinessFailureAsync(() => partnerService.CreateInvitationAsync(userOwnerId, companyBId, new CreateMemberInvitationInput { RoleCodes = [PartnerRoles.Viewer] })),
        "Owner A inviting members to Company B is rejected");

    stage = "PARTNER15-AT: cross-tenant RFQ isolation and expired deadline submit guard";
    var rfqListB = await partnerService.GetRfqsAsync(userOwnerBId, companyBId);
    Check(rfqListB.Count == 1 && rfqListB[0].InquiryId == inquiry5Id, "Company B sees only RFQ 5");
    Check(!rfqListB.Any(x => x.InquiryId == inquiry1Id || x.InquiryId == inquiry2Id || x.InquiryId == inquiry3Id),
        "Company B cannot see any of Company A's RFQs");

    // 企业乙试图查看或操作仅邀请企业甲的 RFQ 1
    Check(await BusinessFailureAsync(() => partnerService.GetRfqDetailAsync(userOwnerBId, companyBId, inquiry1Id)),
        "Company B reading inquiry 1 detail is rejected");
    Check(await BusinessFailureAsync(() => partnerService.SaveQuotationDraftAsync(userOwnerBId, companyBId, inquiry1Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 50m }]
    })), "Company B drafting quote for inquiry 1 is rejected");
    Check(await BusinessFailureAsync(() => partnerService.SubmitQuotationAsync(userOwnerBId, companyBId, inquiry1Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry1Item1Id, UnitPrice = 50m }, new() { InquiryItemId = inquiry1Item2Id, UnitPrice = 10m }]
    })), "Company B submitting quote for inquiry 1 is rejected");
    Check(await BusinessFailureAsync(() => partnerService.DeclineRfqAsync(userOwnerBId, companyBId, inquiry1Id, new PartnerDeclineRfqInput { Reason = "越权拒绝" })),
        "Company B declining inquiry 1 is rejected");

    // 企业甲试图查看或操作仅邀请企业乙的 RFQ 5
    Check(await BusinessFailureAsync(() => partnerService.GetRfqDetailAsync(userOwnerId, companyId, inquiry5Id)),
        "Company A reading inquiry 5 detail is rejected");
    Check(await BusinessFailureAsync(() => partnerService.SaveQuotationDraftAsync(userOwnerId, companyId, inquiry5Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry5Item1Id, UnitPrice = 50m }]
    })), "Company A drafting quote for inquiry 5 is rejected");
    Check(await BusinessFailureAsync(() => partnerService.SubmitQuotationAsync(userOwnerId, companyId, inquiry5Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry5Item1Id, UnitPrice = 50m }]
    })), "Company A submitting quote for inquiry 5 is rejected");
    Check(await BusinessFailureAsync(() => partnerService.DeclineRfqAsync(userOwnerId, companyId, inquiry5Id, new PartnerDeclineRfqInput { Reason = "越权拒绝" })),
        "Company A declining inquiry 5 is rejected");

    // 报价截止时间超期提交拦截 (Submit on expired inquiry 2)
    Check(await BusinessFailureAsync(() => partnerService.SubmitQuotationAsync(userMemberId, companyId, inquiry2Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        Items = [new() { InquiryItemId = inquiry2Item1Id, UnitPrice = 60m }]
    })), "Submitting quotation after quote deadline has passed is rejected");

    stage = "PARTNER15-AT: quotation stale revision concurrency on submit and quote execution";
    // 企业乙查看 RFQ 5 详情
    var rfq5Detail = await partnerService.GetRfqDetailAsync(userOwnerBId, companyBId, inquiry5Id);
    Check(rfq5Detail.Items.Count == 1 && rfq5Detail.Items[0].MaterialCode == "M001", "Company B successfully reads RFQ 5 detail");

    // 企业乙保存草稿 1 (Revision = 0)
    var draftB1 = await partnerService.SaveQuotationDraftAsync(userOwnerBId, companyBId, inquiry5Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(30),
        ExpectedRevision = 0,
        Items = [new() { InquiryItemId = inquiry5Item1Id, UnitPrice = 38.00m, TaxRate = 0.13m }]
    });
    Check(draftB1.Revision == 0, "Company B saved quote draft for RFQ 5 at revision 0");

    // 企业乙更新草稿 (Revision = 1)
    var draftB2 = await partnerService.SaveQuotationDraftAsync(userOwnerBId, companyBId, inquiry5Id, new PartnerSaveQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(30),
        ExpectedRevision = draftB1.Revision,
        Items = [new() { InquiryItemId = inquiry5Item1Id, UnitPrice = 37.50m, TaxRate = 0.13m }]
    });
    Check(draftB2.Revision == 1, "Company B updated quote draft at revision 1");

    // 提交时传入过期的 ExpectedRevision = 999 发生并发冲突拦截
    Check(await BusinessFailureAsync(() => partnerService.SubmitQuotationAsync(userOwnerBId, companyBId, inquiry5Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(30),
        ExpectedRevision = 999,
        Items = [new() { InquiryItemId = inquiry5Item1Id, UnitPrice = 37.50m, TaxRate = 0.13m }]
    })), "Submitting quotation with stale ExpectedRevision is rejected");

    // 提交时传入正确的 ExpectedRevision = draftB2.Revision
    var submitB = await partnerService.SubmitQuotationAsync(userOwnerBId, companyBId, inquiry5Id, new PartnerSubmitQuotationInput
    {
        CurrencyId = currencyCnyId,
        ValidUntil = DateTime.UtcNow.AddDays(30),
        ExpectedRevision = draftB2.Revision,
        Items = [new() { InquiryItemId = inquiry5Item1Id, UnitPrice = 37.50m, TaxRate = 0.13m }]
    });
    Check(submitB.Status == "SUBMITTED" && submitB.VersionNo == 1, "Company B successfully submitted quotation for RFQ 5");

    stage = "PARTNER15-AT: internal procurement audit and history review";
    // 采购方回看 RFQ 1 的报价历史与最新提交明细
    var procurementQuotes1 = await db.Queryable<ErpSupplierQuotation>()
        .Where(x => x.OrgId == orgId && x.InquiryId == inquiry1Id)
        .OrderBy(x => x.VersionNo)
        .ToListAsync();
    Check(procurementQuotes1.Count == 2, "Internal procurement sees 2 quotation versions for inquiry 1");
    Check(procurementQuotes1[0].VersionNo == 1 && procurementQuotes1[0].Status == "SUPERSEDED", "Inquiry 1 Version 1 is SUPERSEDED");
    Check(procurementQuotes1[1].VersionNo == 2 && procurementQuotes1[1].Status == "SUBMITTED", "Inquiry 1 Version 2 is SUBMITTED");
    Check(procurementQuotes1[1].SupersedesId == procurementQuotes1[0].Id, "Inquiry 1 Version 2 SupersedesId points to Version 1");

    var v2Items = await db.Queryable<ErpSupplierQuotationItem>()
        .Where(x => x.QuotationId == procurementQuotes1[1].Id)
        .OrderBy(x => x.UnitPrice)
        .ToListAsync();
    Check(v2Items.Count == 2, "Latest quotation contains all 2 items");
    Check(v2Items[0].UnitPrice == 7.90m && v2Items[1].UnitPrice == 44.50m, "Latest quotation line prices accurately captured");

    // 采购方回看 RFQ 5 的报价明细
    var procurementQuotes5 = await db.Queryable<ErpSupplierQuotation>()
        .Where(x => x.OrgId == orgId && x.InquiryId == inquiry5Id)
        .ToListAsync();
    Check(procurementQuotes5.Count == 1, "Internal procurement sees 1 quotation version for inquiry 5");
    Check(procurementQuotes5[0].SupplierId == supplier2Id && procurementQuotes5[0].Status == "SUBMITTED",
        "Inquiry 5 quote belongs to supplier 2 and is SUBMITTED");

    // 内部核对未报价/已拒绝/草稿询价无虚假报价记录
    var quoteCount3 = await db.Queryable<ErpSupplierQuotation>().CountAsync(x => x.InquiryId == inquiry3Id);
    Check(quoteCount3 == 0, "Declined RFQ has 0 submitted quotations");
    var quoteCount2 = await db.Queryable<ErpSupplierQuotation>().CountAsync(x => x.InquiryId == inquiry2Id);
    Check(quoteCount2 == 0, "Expired RFQ has 0 submitted quotations");
    var quoteCount4 = await db.Queryable<ErpSupplierQuotation>().CountAsync(x => x.InquiryId == inquiry4Id);
    Check(quoteCount4 == 0, "Draft RFQ has 0 submitted quotations");

    stage = "admin queries and governance";
    await PurchaseOrderReadChecks.RunAsync(db, partnerService, Check);

    var adminList = await adminService.GetListAsync(new PartnerCompanyAdminQueryInput
    {
        Keyword = "供应商甲"
    });
    Check(adminList.TotalCount == 1 && adminList.Items[0].BindingCount == 1 && adminList.Items[0].MemberCount == 2,
        "Admin query company list matches binding count and member count");

    var adminDetail = await adminService.GetDetailAsync(companyId);
    Check(adminDetail.Bindings.Count == 1 && adminDetail.Members.Count == 2, "Admin get detail returns complete bindings and members");
    Check(adminDetail.Bindings[0].BusinessName == "供应商甲科技有限公司", "Admin detail projects bound supplier name");

    await adminService.ChangeStatusAsync(companyId, internalAdminId, new ChangeCompanyStatusInput
    {
        Status = PartnerCompanyStatuses.Suspended,
        Reason = "年度合规检查临时冻结"
    });
    var frozenCompany = await db.Queryable<PartnerCompany>().InSingleAsync(companyId);
    Check(frozenCompany.Status == PartnerCompanyStatuses.Suspended, "Admin successfully froze company status");

    Console.WriteLine($"\n=======================================================");
    Console.WriteLine($"  All {checks} PartnerPortal integration checks passed!     ");
    Console.WriteLine($"=======================================================\n");
    return 0;
}
catch (Exception error)
{
    var message = error.Message.Replace(connectionString, "[redacted]", StringComparison.Ordinal);
    if (!string.IsNullOrEmpty(builder.Password)) message = message.Replace(builder.Password, "[redacted]", StringComparison.Ordinal);
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}: {message}\n{error.StackTrace}");
    return 1;
}
finally
{
    if (schemaCreated)
    {
        await ExecuteSqlAsync(adminConnection, $"drop schema {schema} cascade");
        Console.WriteLine("Isolated test schema cleaned up.");
    }
}

static SqlSugarClient CreateDb(string connection) => new(new ConnectionConfig
{
    ConnectionString = connection,
    DbType = SqlSugar.DbType.PostgreSQL,
    IsAutoCloseConnection = true,
    InitKeyType = InitKeyType.Attribute
});

static async Task ExecuteSqlAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}

static async Task<bool> BusinessFailureAsync(Func<Task> action)
{
    try
    {
        await action();
        return false;
    }
    catch (UserFriendlyException)
    {
        return true;
    }
}
