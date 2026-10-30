using Hui.Core.Identifiers;
using Hui.Core.OA;
using Hui.Core.OA.Admin;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using SqlSugar;

internal static class LoanVisibilityChecks
{
    public static void CheckContracts()
    {
        Check(typeof(OaAssetAdminDto).GetProperty("IsOnLoan")?.PropertyType == typeof(bool), "asset loan flag contract");
        Check(typeof(OaCertificateAdminDto).GetProperty("IsOnLoan")?.PropertyType == typeof(bool), "certificate loan flag contract");
    }

    public static async Task RunAsync(SqlSugarClient db)
    {
        db.CodeFirst.InitTables(typeof(SEmployee), typeof(OaAsset), typeof(OaAssetLoan),
            typeof(OaCertificate), typeof(OaCertificateLoan));
        var orgId = IdGenerator.New();
        var otherOrgId = IdGenerator.New();
        var employee = new SEmployee { Id = IdGenerator.New(), OrgId = orgId, Name = "台账保管人", EmployeeNo = "LOAN-001" };
        await db.Insertable(employee).ExecuteCommandAsync();
        var assets = Enumerable.Range(0, 5).Select(index => new OaAsset
        {
            Id = IdGenerator.New(), OrgId = index == 4 ? otherOrgId : orgId,
            AssetNo = "ASSET-" + index, Name = "资产-" + index,
            CustodianEmployeeId = employee.Id, Enabled = index != 3
        }).ToArray();
        var certificates = assets.Select((asset, index) => new OaCertificate
        {
            Id = IdGenerator.New(), OrgId = asset.OrgId, Code = "CERT-" + index,
            Name = "证照-" + index, KeeperEmployeeId = employee.Id, Enabled = asset.Enabled
        }).ToArray();
        await db.Insertable(assets).ExecuteCommandAsync();
        await db.Insertable(certificates).ExecuteCommandAsync();
        var states = new[] { "BORROWED", "RETURNED", "PENDING", "BORROWED", "BORROWED" };
        var assetLoans = assets.Select((asset, index) => new OaAssetLoan
        {
            Id = IdGenerator.New(), OrgId = asset.OrgId, AssetId = asset.Id,
            RequestNo = "AL-" + index, ExecutionStatus = states[index], ExpectedReturnAt = DateTime.UtcNow.AddDays(1)
        }).ToArray();
        var certificateLoans = certificates.Select((certificate, index) => new OaCertificateLoan
        {
            Id = IdGenerator.New(), OrgId = certificate.OrgId, CertificateId = certificate.Id,
            RequestNo = "CL-" + index, ExecutionStatus = states[index], ExpectedReturnAt = DateTime.UtcNow.AddDays(1)
        }).ToArray();
        await db.Insertable(assetLoans).ExecuteCommandAsync();
        await db.Insertable(certificateLoans).ExecuteCommandAsync();
        // 同一物品的归还历史不能覆盖当前借出状态，也不能使列表重复。
        await db.Insertable(new OaAssetLoan { Id = IdGenerator.New(), OrgId = orgId, AssetId = assets[0].Id,
            RequestNo = "AL-HISTORY", ExecutionStatus = "RETURNED", ExpectedReturnAt = DateTime.UtcNow }).ExecuteCommandAsync();
        await db.Insertable(new OaCertificateLoan { Id = IdGenerator.New(), OrgId = orgId, CertificateId = certificates[0].Id,
            RequestNo = "CL-HISTORY", ExecutionStatus = "RETURNED", ExpectedReturnAt = DateTime.UtcNow }).ExecuteCommandAsync();
        await db.Insertable(new OaAsset { Id = IdGenerator.New(), OrgId = orgId, AssetNo = "ASSET-5",
            Name = "从未借出", CustodianEmployeeId = employee.Id }).ExecuteCommandAsync();
        await db.Insertable(new OaCertificate { Id = IdGenerator.New(), OrgId = orgId, Code = "CERT-5",
            Name = "从未借出", KeeperEmployeeId = employee.Id }).ExecuteCommandAsync();

        var assetService = new OaAssetAdminService(db, null!);
        var certificateService = new OaCertificateAdminService(db, null!);
        var statements = new List<string>();
        db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
        try
        {
            var assetPage = await assetService.GetListAsync(orgId, new() { PageSize = 2 });
            Check(assetPage.TotalCount == 5 && assetPage.Items.Count == 2, "asset pagination and organization scope");
            Check(Flag(assetPage.Items[0]) && !Flag(assetPage.Items[1]), "borrowed and returned asset states");
            Check(statements.Count <= 3, "asset queries bounded independently of row count");
            statements.Clear();
            var certificatePage = await certificateService.GetListAsync(orgId, new() { PageSize = 2 });
            Check(certificatePage.TotalCount == 5 && certificatePage.Items.Count == 2, "certificate pagination and organization scope");
            Check(Flag(certificatePage.Items[0]) && !Flag(certificatePage.Items[1]), "borrowed and returned certificate states");
            Check(statements.Count <= 3, "certificate queries bounded independently of row count");

            var assetSecondPage = await assetService.GetListAsync(orgId, new() { PageIndex = 2, PageSize = 2 });
            var certificateSecondPage = await certificateService.GetListAsync(orgId, new() { PageIndex = 2, PageSize = 2 });
            Check(!Flag(assetSecondPage.Items[0]) && Flag(assetSecondPage.Items[1]), "pending and disabled borrowed assets");
            Check(!Flag(certificateSecondPage.Items[0]) && Flag(certificateSecondPage.Items[1]), "pending and disabled borrowed certificates");
            Check(!Flag((await assetService.GetListAsync(orgId, new() { PageIndex = 3, PageSize = 2 })).Items.Single()), "asset without loan history");
            Check(!Flag((await certificateService.GetListAsync(orgId, new() { PageIndex = 3, PageSize = 2 })).Items.Single()), "certificate without loan history");
            Check((await assetService.GetListAsync(otherOrgId, new())).Items.Single().Id == assets[4].Id, "other organization asset isolated");
            Check((await certificateService.GetListAsync(otherOrgId, new())).Items.Single().Id == certificates[4].Id, "other organization certificate isolated");
            Check((await assetService.GetListAsync(orgId, new() { Enabled = false })).Items.Single().Id == assets[3].Id, "asset enabled filter preserved");
            Check((await certificateService.GetListAsync(orgId, new() { Keyword = "CERT-1" })).Items.Single().Id == certificates[1].Id, "certificate keyword filter preserved");

            await db.Updateable<OaAssetLoan>().SetColumns(x => x.ExecutionStatus == OaAssetLoanExecutionStatuses.Returned)
                .Where(x => x.Id == assetLoans[0].Id).ExecuteCommandAsync();
            await db.Updateable<OaCertificateLoan>().SetColumns(x => x.ExecutionStatus == OaCertificateLoanExecutionStatuses.Returned)
                .Where(x => x.Id == certificateLoans[0].Id).ExecuteCommandAsync();
            Check(!Flag((await assetService.GetListAsync(orgId, new())).Items[0]), "asset flag refreshed after return");
            Check(!Flag((await certificateService.GetListAsync(orgId, new())).Items[0]), "certificate flag refreshed after return");
            statements.Clear();
            Check((await assetService.GetListAsync(orgId, new() { PageIndex = 99 })).Items.Count == 0, "empty asset page");
            Check(!statements.Any(sql => sql.Contains("oa_asset_loan")), "empty asset page skips loan lookup");
            statements.Clear();
            Check((await certificateService.GetListAsync(orgId, new() { Keyword = "missing" })).Items.Count == 0, "empty certificate filter");
            Check(!statements.Any(sql => sql.Contains("oa_certificate_loan")), "empty certificate page skips loan lookup");
            Console.WriteLine("PASS 22 asset/certificate loan visibility checks.");
        }
        finally
        {
            db.Aop.OnLogExecuting = null;
        }
    }

    private static bool Flag(object row) => (bool)row.GetType().GetProperty("IsOnLoan")!.GetValue(row)!;

    private static void Check(bool passed, string name)
    {
        if (!passed) throw new InvalidOperationException(name);
    }
}
