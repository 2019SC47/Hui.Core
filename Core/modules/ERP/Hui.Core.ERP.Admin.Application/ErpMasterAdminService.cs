using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpMasterAdminService(
    ISqlSugarClient db,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public async Task<PageResult<ErpProjectDto>> GetProjectsAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<ErpProject>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.ProjectNo.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.ProjectNo)
            .Select(x => new ErpProjectDto { Id = x.Id, ProjectNo = x.ProjectNo, Name = x.Name,
                ManagerUserId = x.ManagerUserId, StartDate = x.StartDate, EndDate = x.EndDate,
                Enabled = x.Enabled, Description = x.Description });
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpProjectDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<ErpProjectDto?> GetProjectAsync(Guid orgId, Guid id) => db.Queryable<ErpProject>()
        .Where(x => x.OrgId == orgId && x.Id == id)
        .Select(x => new ErpProjectDto { Id = x.Id, ProjectNo = x.ProjectNo, Name = x.Name,
            ManagerUserId = x.ManagerUserId, StartDate = x.StartDate, EndDate = x.EndDate,
            Enabled = x.Enabled, Description = x.Description }).FirstAsync();

    public async Task<PageResult<ErpMasterOptionDto>> GetProjectOptionsAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        if (input.Keyword?.Length > 200) throw new UserFriendlyException("搜索关键字不能超过 200 个字符。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpProject>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.ProjectNo.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.ProjectNo)
            .OrderBy(x => x.Id)
            .Select(x => new ErpMasterOptionDto { Id = x.Id, Code = x.ProjectNo, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpMasterOptionDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveProjectAsync(Guid orgId, Guid userId, SaveErpProjectInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var projectNo = Required(input.ProjectNo, "项目编号");
        var name = Required(input.Name, "项目名称");
        if (input.EndDate < input.StartDate) throw new UserFriendlyException("项目结束日期不能早于开始日期。");
        if (input.ManagerUserId.HasValue && !await db.Queryable<SEmployee>()
                .AnyAsync(x => x.OrgId == orgId && x.UserId == input.ManagerUserId.Value && x.State == 1))
            throw new UserFriendlyException("项目负责人不在当前组织或已离职。");
        if (await db.Queryable<ErpProject>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.ProjectNo == projectNo))
            throw new UserFriendlyException("当前组织下项目编号已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpProject>().AnyAsync(x => x.OrgId == orgId && x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("项目不存在。");
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpProject { Id = id, OrgId = orgId, ProjectNo = projectNo, Name = name,
                ManagerUserId = input.ManagerUserId, StartDate = input.StartDate, EndDate = input.EndDate,
                Enabled = input.Enabled, Description = Optional(input.Description), CreatedBy = userId, CreatedAt = now })
                .ExecuteCommandAsync();
        else
            await db.Updateable<ErpProject>().SetColumns(x => new ErpProject { ProjectNo = projectNo, Name = name,
                ManagerUserId = input.ManagerUserId, StartDate = input.StartDate, EndDate = input.EndDate,
                Enabled = input.Enabled, Description = Optional(input.Description), UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.project.saved");
        return id;
    }

    public async Task SetProjectEnabledAsync(Guid orgId, Guid id, bool enabled)
    {
        var count = await db.Updateable<ErpProject>().SetColumns(x => new ErpProject { Enabled = enabled, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        if (count == 0) throw new UserFriendlyException("项目不存在。");
        await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.project.enabled-changed");
    }

    public async Task DeleteProjectAsync(Guid orgId, Guid id)
    {
        if (await db.Queryable<ErpPurchaseRequest>().AnyAsync(x => x.OrgId == orgId && x.ProjectId == id) ||
            await db.Queryable<ErpInquiry>().AnyAsync(x => x.OrgId == orgId && x.ProjectId == id) ||
            await db.Queryable<ErpPurchaseOrder>().AnyAsync(x => x.OrgId == orgId && x.ProjectId == id))
            throw new UserFriendlyException("项目已被采购单据引用，请停用。");
        var deleted = await db.Deleteable<ErpProject>().Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        if (deleted > 0)
            await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.project.deleted");
    }

    public async Task<PageResult<ErpSupplierDto>> GetSuppliersAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<ErpSupplier>().Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.Code)
            .Select(x => new ErpSupplierDto { Id = x.Id, Code = x.Code, Name = x.Name, ShortName = x.ShortName,
                ContactName = x.ContactName, Phone = x.Phone, Email = x.Email, Address = x.Address,
                TaxNo = x.TaxNo, PaymentTerms = x.PaymentTerms, Enabled = x.Enabled });
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpSupplierDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<ErpSupplierDto?> GetSupplierAsync(Guid orgId, Guid id) => db.Queryable<ErpSupplier>()
        .Where(x => x.OrgId == orgId && x.Id == id)
        .Select(x => new ErpSupplierDto { Id = x.Id, Code = x.Code, Name = x.Name, ShortName = x.ShortName,
            ContactName = x.ContactName, Phone = x.Phone, Email = x.Email, Address = x.Address,
            TaxNo = x.TaxNo, PaymentTerms = x.PaymentTerms, Enabled = x.Enabled }).FirstAsync();

    public async Task<PageResult<ErpSupplierOptionDto>> GetSupplierOptionsAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        if (input.Keyword?.Length > 200) throw new UserFriendlyException("搜索关键字不能超过 200 个字符。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .OrderBy(x => x.Id)
            .Select(x => new ErpSupplierOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpSupplierOptionDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }
    public async Task<Guid> SaveSupplierAsync(Guid orgId, Guid userId, SaveErpSupplierInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "供应商编码");
        var name = Required(input.Name, "供应商名称");
        if (await db.Queryable<ErpSupplier>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.Code == code))
            throw new UserFriendlyException("当前组织下供应商编码已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpSupplier>().AnyAsync(x => x.OrgId == orgId && x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("供应商不存在。");
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpSupplier { Id = id, OrgId = orgId, Code = code, Name = name,
                ShortName = Optional(input.ShortName), ContactName = Optional(input.ContactName),
                Phone = Optional(input.Phone), Email = Optional(input.Email), Address = Optional(input.Address),
                TaxNo = Optional(input.TaxNo), PaymentTerms = Optional(input.PaymentTerms), Enabled = input.Enabled,
                CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<ErpSupplier>().SetColumns(x => new ErpSupplier { Code = code, Name = name,
                ShortName = Optional(input.ShortName), ContactName = Optional(input.ContactName),
                Phone = Optional(input.Phone), Email = Optional(input.Email), Address = Optional(input.Address),
                TaxNo = Optional(input.TaxNo), PaymentTerms = Optional(input.PaymentTerms), Enabled = input.Enabled,
                UpdatedAt = now }).Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        return id;
    }

    public async Task SetSupplierEnabledAsync(Guid orgId, Guid id, bool enabled)
    {
        var count = await db.Updateable<ErpSupplier>().SetColumns(x => new ErpSupplier { Enabled = enabled, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        if (count == 0) throw new UserFriendlyException("供应商不存在。");
    }

    public async Task DeleteSupplierAsync(Guid orgId, Guid id)
    {
        if (await db.Queryable<ErpSupplierQuotation>().AnyAsync(x => x.OrgId == orgId && x.SupplierId == id) ||
            await db.Queryable<ErpPurchaseOrder>().AnyAsync(x => x.OrgId == orgId && x.SupplierId == id))
            throw new UserFriendlyException("供应商已被采购单据引用，请停用。");
        await db.Deleteable<ErpSupplier>().Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<ErpCustomerDto>> GetCustomersAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<ErpCustomer>().Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.Code)
            .Select(x => new ErpCustomerDto { Id = x.Id, Code = x.Code, Name = x.Name, ContactName = x.ContactName,
                Phone = x.Phone, Email = x.Email, Address = x.Address, Enabled = x.Enabled });
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpCustomerDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<ErpCustomerDto?> GetCustomerAsync(Guid orgId, Guid id) => db.Queryable<ErpCustomer>()
        .Where(x => x.OrgId == orgId && x.Id == id)
        .Select(x => new ErpCustomerDto { Id = x.Id, Code = x.Code, Name = x.Name, ContactName = x.ContactName,
            Phone = x.Phone, Email = x.Email, Address = x.Address, Enabled = x.Enabled }).FirstAsync();

    public async Task<PageResult<ErpMasterOptionDto>> GetCustomerOptionsAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        if (input.Keyword?.Length > 200) throw new UserFriendlyException("搜索关键字不能超过 200 个字符。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpCustomer>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .OrderBy(x => x.Id)
            .Select(x => new ErpMasterOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpMasterOptionDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveCustomerAsync(Guid orgId, Guid userId, SaveErpCustomerInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "客户编码");
        var name = Required(input.Name, "客户名称");
        if (await db.Queryable<ErpCustomer>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.Code == code))
            throw new UserFriendlyException("当前组织下客户编码已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpCustomer>().AnyAsync(x => x.OrgId == orgId && x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("客户不存在。");
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpCustomer { Id = id, OrgId = orgId, Code = code, Name = name,
                ContactName = Optional(input.ContactName), Phone = Optional(input.Phone), Email = Optional(input.Email),
                Address = Optional(input.Address), Enabled = input.Enabled, CreatedBy = userId, CreatedAt = now })
                .ExecuteCommandAsync();
        else
            await db.Updateable<ErpCustomer>().SetColumns(x => new ErpCustomer { Code = code, Name = name,
                ContactName = Optional(input.ContactName), Phone = Optional(input.Phone), Email = Optional(input.Email),
                Address = Optional(input.Address), Enabled = input.Enabled, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        return id;
    }

    public async Task SetCustomerEnabledAsync(Guid orgId, Guid id, bool enabled)
    {
        var count = await db.Updateable<ErpCustomer>().SetColumns(x => new ErpCustomer { Enabled = enabled, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        if (count == 0) throw new UserFriendlyException("客户不存在。");
    }

    public Task DeleteCustomerAsync(Guid orgId, Guid id) => db.Deleteable<ErpCustomer>()
        .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();

    private static string Required(string? value, string label) =>
        string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException($"{label}不能为空。") : value.Trim();

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
