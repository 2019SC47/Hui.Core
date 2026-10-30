using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Partner;
using Hui.Core.Partner.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

internal static class PurchaseOrderReadChecks
{
    public static void CheckSqlAndContract()
    {
        using var db = new SqlSugarClient(new ConnectionConfig
        {
            ConnectionString = "Host=localhost;Database=aster;Username=fixture;Password=fixture",
            DbType = DbType.PostgreSQL,
            InitKeyType = InitKeyType.Attribute
        });
        var service = new PartnerService(db, new UnitOfWork(db, NullLogger<UnitOfWork>.Instance));
        var queryMethod = typeof(PartnerService).GetMethod("GetSupplierPurchaseOrderQuery", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        var companyId = IdGenerator.New();
        var query = (ISugarQueryable<ErpPurchaseOrder>)queryMethod.Invoke(service, [companyId])!;
        var sql = query.ToSql();
        void Check(bool condition, string name)
        {
            if (!condition) throw new InvalidOperationException(name);
            Console.WriteLine("[PASS] " + name);
        }
        Check(sql.Key.Contains("EXISTS", StringComparison.OrdinalIgnoreCase) && sql.Key.Contains("partner_company_binding", StringComparison.Ordinal),
            "PO visibility translates to a correlated supplier-binding query");
        Check(sql.Key.Contains("org_id", StringComparison.Ordinal) && sql.Key.Contains("supplier_id", StringComparison.Ordinal) &&
            sql.Value.Any(x => Equals(x.Value, companyId)), "PO query preserves organization and enterprise scope");
        Check(sql.Key.Contains("approved_at", StringComparison.Ordinal) && sql.Key.Contains("IS NOT NULL", StringComparison.OrdinalIgnoreCase),
            "PO query requires the current ERP approval fact");
        Check(sql.Key.Contains("OPEN", StringComparison.Ordinal) && sql.Key.Contains("PARTIALLY_RECEIVED", StringComparison.Ordinal) &&
            sql.Key.Contains("RECEIVED", StringComparison.Ordinal) && !sql.Key.Contains("CLOSED", StringComparison.Ordinal),
            "PO query exposes only confirmed fulfillment states");
        var fields = typeof(PartnerPurchaseOrderDetailDto).GetProperties().Select(x => x.Name).ToHashSet();
        Check(!fields.Contains("OrgId") && !fields.Contains("ProjectId") && !fields.Contains("DirectPurchaseReason"),
            "PO external contract excludes internal fields");
    }

    public static async Task RunAsync(SqlSugarClient db, PartnerService service, Action<bool, string> check)
    {
        db.CodeFirst.InitTables<ErpPurchaseOrder, ErpPurchaseOrderItem>();
        var companyA = IdGenerator.New();
        var companyB = IdGenerator.New();
        var userA = IdGenerator.New();
        var userB = IdGenerator.New();
        var orgA = IdGenerator.New();
        var orgB = IdGenerator.New();
        var supplierA = IdGenerator.New();
        var supplierB = IdGenerator.New();
        var memberA = IdGenerator.New();
        var bindingA = IdGenerator.New();
        var currency = IdGenerator.New();
        var uom = IdGenerator.New();
        var now = DateTime.UtcNow;
        await db.Insertable(new[]
        {
            new PartnerCompany { Id = companyA, Name = "PO supplier A", Status = PartnerCompanyStatuses.Active },
            new PartnerCompany { Id = companyB, Name = "PO supplier B", Status = PartnerCompanyStatuses.Active }
        }).ExecuteCommandAsync();
        await db.Insertable(new[]
        {
            new PartnerCompanyMember { Id = memberA, CompanyId = companyA, UserId = userA },
            new PartnerCompanyMember { Id = IdGenerator.New(), CompanyId = companyB, UserId = userB }
        }).ExecuteCommandAsync();
        await db.Insertable(new[]
        {
            new PartnerCompanyBinding { Id = bindingA, CompanyId = companyA, OrgId = orgA, BusinessId = supplierA, BindingType = PartnerBindingTypes.Supplier },
            new PartnerCompanyBinding { Id = IdGenerator.New(), CompanyId = companyB, OrgId = orgA, BusinessId = supplierB, BindingType = PartnerBindingTypes.Supplier }
        }).ExecuteCommandAsync();
        await db.Insertable(new ErpCurrency { Id = currency, Code = "POCNY", Name = "PO currency", Enabled = true, CreatedAt = now }).ExecuteCommandAsync();
        await db.Insertable(new ErpUom { Id = uom, Code = "POPC", Name = "件", Enabled = true, CreatedAt = now }).ExecuteCommandAsync();

        ErpPurchaseOrder Order(string number, string status, Guid organization, Guid supplier, bool approved = true) => new()
        {
            Id = IdGenerator.New(), OrgId = organization, SupplierId = supplier, SupplierName = number,
            OrderNo = number, CurrencyId = currency, OrderDate = now.Date, Status = status, Revision = 2,
            ApprovedAt = approved ? now : null, CreatedAt = now
        };
        var orders = new[]
        {
            Order("PO-A-OPEN", "OPEN", orgA, supplierA),
            Order("PO-A-PARTIAL", "PARTIALLY_RECEIVED", orgA, supplierA),
            Order("PO-A-RECEIVED", "RECEIVED", orgA, supplierA),
            Order("PO-A-DRAFT", "DRAFT", orgA, supplierA, false),
            Order("PO-A-PENDING", "PENDING_APPROVAL", orgA, supplierA),
            Order("PO-A-UNAPPROVED", "OPEN", orgA, supplierA, false),
            Order("PO-A-CLOSED", "CLOSED", orgA, supplierA),
            Order("PO-A-CANCELED", "CANCELED", orgA, supplierA),
            Order("PO-B-OPEN", "OPEN", orgA, supplierB),
            Order("PO-WRONG-ORG", "OPEN", orgB, supplierA)
        };
        await db.Insertable(orders).ExecuteCommandAsync();
        await db.Insertable(new ErpPurchaseOrderItem
        {
            Id = IdGenerator.New(), OrderId = orders[0].Id, LineNo = 1, MaterialId = IdGenerator.New(),
            MaterialName = "supplier material", UomId = uom, OrderedQty = 12.5m, ReceivedQty = 2.5m,
            UnitPrice = 10.25m, TaxRate = 0.13m
        }).ExecuteCommandAsync();

        var page = await service.GetPurchaseOrdersAsync(userA, companyA, new());
        check(page.TotalCount == 3 && page.Items.Count == 3, "PO list returns only approved supplier A fulfillment states");
        check(page.Items.All(x => x.CurrencyCode == "POCNY"), "PO list resolves currency without exposing internal fields");
        var first = await service.GetPurchaseOrdersAsync(userA, companyA, new() { PageSize = 1 });
        var second = await service.GetPurchaseOrdersAsync(userA, companyA, new() { PageIndex = 2, PageSize = 1 });
        check(first.TotalCount == 3 && first.Items[0].Id != second.Items[0].Id, "PO pagination is stable and preserves total");
        var filtered = await service.GetPurchaseOrdersAsync(userA, companyA, new() { Keyword = "PARTIAL", Status = "PARTIALLY_RECEIVED" });
        check(filtered.TotalCount == 1 && filtered.Items[0].Id == orders[1].Id, "PO status and keyword filter remain inside supplier scope");
        check(await FailsAsync(() => service.GetPurchaseOrdersAsync(userA, companyA, new() { Status = "DRAFT" })), "PO cannot request draft state via filter");
        var detail = await service.GetPurchaseOrderDetailAsync(userA, companyA, orders[0].Id);
        check(detail.Items.Count == 1 && detail.Items[0].UomName == "件" && detail.Items[0].OrderedQty == 12.5m && detail.Items[0].ReceivedQty == 2.5m,
            "PO detail returns source quantities and UOM");
        check(detail.Items[0].UnitPrice == 10.25m && detail.Items[0].TaxRate == 0.13m, "PO detail preserves supplier price and tax precision");
        foreach (var hidden in orders.Skip(3))
            check(await FailsAsync(() => service.GetPurchaseOrderDetailAsync(userA, companyA, hidden.Id)), "PO direct ID rejects " + hidden.OrderNo);
        check(await FailsAsync(() => service.GetPurchaseOrdersAsync(userA, companyB, new())), "PO rejects another company's member context");
        var other = await service.GetPurchaseOrdersAsync(userB, companyB, new());
        check(other.TotalCount == 1 && other.Items[0].Id == orders[8].Id, "PO company B sees its own order only");

        await db.Updateable<PartnerCompanyBinding>().SetColumns(x => x.Status == "ended").Where(x => x.Id == bindingA).ExecuteCommandAsync();
        check(await FailsAsync(() => service.GetPurchaseOrderDetailAsync(userA, companyA, orders[0].Id)), "PO revoked supplier binding rejects old detail ID");
        await db.Updateable<PartnerCompanyBinding>().SetColumns(x => x.Status == "active").Where(x => x.Id == bindingA).ExecuteCommandAsync();
        await db.Updateable<PartnerCompanyMember>().SetColumns(x => x.Status == PartnerMemberStatuses.Disabled).Where(x => x.Id == memberA).ExecuteCommandAsync();
        check(await FailsAsync(() => service.GetPurchaseOrdersAsync(userA, companyA, new())), "PO disabled member cannot list");
        await db.Updateable<PartnerCompanyMember>().SetColumns(x => x.Status == PartnerMemberStatuses.Active).Where(x => x.Id == memberA).ExecuteCommandAsync();
        await db.Updateable<PartnerCompany>().SetColumns(x => x.Status == PartnerCompanyStatuses.Suspended).Where(x => x.Id == companyA).ExecuteCommandAsync();
        check(await FailsAsync(() => service.GetPurchaseOrderDetailAsync(userA, companyA, orders[0].Id)), "PO suspended enterprise cannot view");
        var fields = typeof(PartnerPurchaseOrderDetailDto).GetProperties().Select(x => x.Name).ToHashSet();
        check(!fields.Contains("OrgId") && !fields.Contains("ProjectId") && !fields.Contains("CreatedBy") && !fields.Contains("DirectPurchaseReason"),
            "PO external DTO excludes internal organization, project, operator and approval reason");
    }

    private static async Task<bool> FailsAsync(Func<Task> action)
    {
        try { await action(); }
        catch (UserFriendlyException) { return true; }
        return false;
    }
}
