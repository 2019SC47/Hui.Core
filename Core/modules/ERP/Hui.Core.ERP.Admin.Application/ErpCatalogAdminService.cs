using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpCatalogAdminService(
    ISqlSugarClient db,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public Task<List<ErpUomDto>> GetUomsAsync(bool? enabled) => db.Queryable<ErpUom>()
        .WhereIF(enabled.HasValue, x => x.Enabled == enabled.Value)
        .OrderBy(x => x.Code)
        .Select(x => new ErpUomDto { Id = x.Id, Code = x.Code, Name = x.Name,
            PrecisionDigits = x.PrecisionDigits, Enabled = x.Enabled }).ToListAsync();

    public async Task<Guid> SaveUomAsync(SaveErpUomInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "单位编码").ToUpperInvariant();
        var name = Required(input.Name, "单位名称");
        if (await db.Queryable<ErpUom>().AnyAsync(x => x.Id != id && x.Code == code))
            throw new UserFriendlyException("单位编码已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpUom>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("单位不存在。");
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpUom { Id = id, Code = code, Name = name,
                PrecisionDigits = input.PrecisionDigits, Enabled = input.Enabled, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<ErpUom>().SetColumns(x => new ErpUom { Code = code, Name = name,
                PrecisionDigits = input.PrecisionDigits, Enabled = input.Enabled, UpdatedAt = now })
                .Where(x => x.Id == id).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteUomAsync(Guid id)
    {
        if (await db.Queryable<ErpMaterial>().AnyAsync(x => x.BaseUomId == id) ||
            await db.Queryable<ErpPurchaseRequestItem>().AnyAsync(x => x.UomId == id) ||
            await db.Queryable<ErpInquiryItem>().AnyAsync(x => x.UomId == id) ||
            await db.Queryable<ErpPurchaseOrderItem>().AnyAsync(x => x.UomId == id))
            throw new UserFriendlyException("单位已被物料或采购单据引用，请停用。");
        await db.Deleteable<ErpUom>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<List<ErpCurrencyDto>> GetCurrenciesAsync(bool? enabled) => db.Queryable<ErpCurrency>()
        .WhereIF(enabled.HasValue, x => x.Enabled == enabled.Value)
        .OrderBy(x => x.Code)
        .Select(x => new ErpCurrencyDto { Id = x.Id, Code = x.Code, Name = x.Name,
            DecimalDigits = x.DecimalDigits, Enabled = x.Enabled }).ToListAsync();

    public async Task<Guid> SaveCurrencyAsync(SaveErpCurrencyInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "币种编码").ToUpperInvariant();
        var name = Required(input.Name, "币种名称");
        if (code.Length != 3 || code.Any(c => c is < 'A' or > 'Z'))
            throw new UserFriendlyException("币种编码必须是三个英文字母。");
        if (await db.Queryable<ErpCurrency>().AnyAsync(x => x.Id != id && x.Code == code))
            throw new UserFriendlyException("币种编码已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpCurrency>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("币种不存在。");
        if (exists)
        {
            var current = await db.Queryable<ErpCurrency>().Where(x => x.Id == id).FirstAsync();
            if (current.Code != code &&
                (await db.Queryable<ErpSupplierQuotation>().AnyAsync(x => x.CurrencyId == id) ||
                 await db.Queryable<ErpPurchaseOrder>().AnyAsync(x => x.CurrencyId == id)))
                throw new UserFriendlyException("币种已被采购业务引用，不能修改编码。");
        }
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpCurrency { Id = id, Code = code, Name = name,
                DecimalDigits = input.DecimalDigits, Enabled = input.Enabled, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<ErpCurrency>().SetColumns(x => new ErpCurrency { Code = code, Name = name,
                DecimalDigits = input.DecimalDigits, Enabled = input.Enabled, UpdatedAt = now })
                .Where(x => x.Id == id).ExecuteCommandAsync();
        return id;
    }

    public Task<List<ErpMaterialCategoryDto>> GetMaterialCategoriesAsync(Guid orgId, bool? enabled) =>
        db.Queryable<ErpMaterialCategory>().Where(x => x.OrgId == orgId)
            .WhereIF(enabled.HasValue, x => x.Enabled == enabled.Value)
            .OrderBy(x => x.Sort).OrderBy(x => x.Code)
            .Select(x => new ErpMaterialCategoryDto { Id = x.Id, ParentId = x.ParentId,
                Code = x.Code, Name = x.Name, Sort = x.Sort, Enabled = x.Enabled }).ToListAsync();

    public async Task<Guid> SaveMaterialCategoryAsync(Guid orgId, SaveErpMaterialCategoryInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "物料分类编码");
        var name = Required(input.Name, "物料分类名称");
        if (input.ParentId == id) throw new UserFriendlyException("分类上级不能是自己。");
        if (await db.Queryable<ErpMaterialCategory>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.Code == code))
            throw new UserFriendlyException("当前组织下物料分类编码已存在。");
        var categories = await db.Queryable<ErpMaterialCategory>().Where(x => x.OrgId == orgId)
            .Select(x => new ErpMaterialCategory { Id = x.Id, ParentId = x.ParentId }).ToListAsync();
        var parentMap = categories.ToDictionary(x => x.Id, x => x.ParentId);
        var exists = input.Id.HasValue && parentMap.ContainsKey(id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("物料分类不存在。");
        var parentId = input.ParentId;
        while (parentId.HasValue)
        {
            if (parentId == id) throw new UserFriendlyException("分类上级不能形成循环。");
            if (!parentMap.TryGetValue(parentId.Value, out parentId))
                throw new UserFriendlyException("上级分类不在当前组织中。");
        }
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpMaterialCategory { Id = id, OrgId = orgId, ParentId = input.ParentId,
                Code = code, Name = name, Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<ErpMaterialCategory>().SetColumns(x => new ErpMaterialCategory { ParentId = input.ParentId,
                Code = code, Name = name, Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteMaterialCategoryAsync(Guid orgId, Guid id)
    {
        if (await db.Queryable<ErpMaterialCategory>().AnyAsync(x => x.OrgId == orgId && x.ParentId == id) ||
            await db.Queryable<ErpMaterial>().AnyAsync(x => x.OrgId == orgId && x.CategoryId == id))
            throw new UserFriendlyException("分类已有子分类或物料，请停用。");
        await db.Deleteable<ErpMaterialCategory>().Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<ErpMaterialDto>> GetMaterialsAsync(Guid orgId, ErpMaterialQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<ErpMaterial>().Where(x => x.OrgId == orgId)
            .WhereIF(input.CategoryId.HasValue, x => x.CategoryId == input.CategoryId.Value)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .Select(x => new ErpMaterialDto { Id = x.Id, Code = x.Code, Name = x.Name,
                Specification = x.Specification, Model = x.Model, CategoryId = x.CategoryId,
                BaseUomId = x.BaseUomId, StockManaged = x.StockManaged,
                SafetyStock = x.SafetyStock, Enabled = x.Enabled });
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpMaterialDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ErpMaterialOptionDto>> GetMaterialOptionsAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        if (input.Keyword?.Length > 200) throw new UserFriendlyException("搜索关键字不能超过 200 个字符。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .OrderBy(x => x.Id)
            .Select(x => new ErpMaterialOptionDto
            {
                Id = x.Id, Code = x.Code, Name = x.Name,
                Specification = x.Specification, BaseUomId = x.BaseUomId
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpMaterialOptionDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<ErpMaterialDto?> GetMaterialAsync(Guid orgId, Guid id) => db.Queryable<ErpMaterial>()
        .Where(x => x.OrgId == orgId && x.Id == id)
        .Select(x => new ErpMaterialDto { Id = x.Id, Code = x.Code, Name = x.Name,
            Specification = x.Specification, Model = x.Model, CategoryId = x.CategoryId,
            BaseUomId = x.BaseUomId, StockManaged = x.StockManaged,
            SafetyStock = x.SafetyStock, Enabled = x.Enabled }).FirstAsync();

    public async Task<Guid> SaveMaterialAsync(Guid orgId, Guid userId, SaveErpMaterialInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "物料编码");
        var name = Required(input.Name, "物料名称");
        if (input.SafetyStock < 0) throw new UserFriendlyException("安全库存不能为负数。");
        if (!await db.Queryable<ErpUom>().AnyAsync(x => x.Id == input.BaseUomId && x.Enabled))
            throw new UserFriendlyException("基础单位不存在或已停用。");
        if (input.CategoryId.HasValue && !await db.Queryable<ErpMaterialCategory>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == input.CategoryId.Value && x.Enabled))
            throw new UserFriendlyException("物料分类不在当前组织或已停用。");
        if (await db.Queryable<ErpMaterial>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.Code == code))
            throw new UserFriendlyException("当前组织下物料编码已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpMaterial>().AnyAsync(x => x.OrgId == orgId && x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("物料不存在。");
        if (exists)
        {
            var current = await db.Queryable<ErpMaterial>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
            if (current.BaseUomId != input.BaseUomId &&
                (await db.Queryable<ErpPurchaseRequestItem>().AnyAsync(x => x.MaterialId == id) ||
                 await db.Queryable<ErpInquiryItem>().AnyAsync(x => x.MaterialId == id) ||
                 await db.Queryable<ErpPurchaseOrderItem>().AnyAsync(x => x.MaterialId == id)))
                throw new UserFriendlyException("物料已有采购单据，不能更改基础单位。");
        }
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpMaterial { Id = id, OrgId = orgId, Code = code, Name = name,
                Specification = Optional(input.Specification), Model = Optional(input.Model), CategoryId = input.CategoryId,
                BaseUomId = input.BaseUomId, StockManaged = input.StockManaged, SafetyStock = input.SafetyStock,
                Enabled = input.Enabled, CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<ErpMaterial>().SetColumns(x => new ErpMaterial { Code = code, Name = name,
                Specification = Optional(input.Specification), Model = Optional(input.Model), CategoryId = input.CategoryId,
                BaseUomId = input.BaseUomId, StockManaged = input.StockManaged, SafetyStock = input.SafetyStock,
                Enabled = input.Enabled, UpdatedAt = now }).Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.material.saved");
        return id;
    }

    public async Task SetMaterialEnabledAsync(Guid orgId, Guid id, bool enabled)
    {
        var count = await db.Updateable<ErpMaterial>().SetColumns(x => new ErpMaterial { Enabled = enabled, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        if (count == 0) throw new UserFriendlyException("物料不存在。");
        await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.material.enabled-changed");
    }

    public async Task<PageResult<ErpWarehouseDto>> GetWarehousesAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<ErpWarehouse>().Where(x => x.OrgId == orgId)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .Select(x => new ErpWarehouseDto { Id = x.Id, Code = x.Code, Name = x.Name,
                ManagerUserId = x.ManagerUserId, Address = x.Address, Enabled = x.Enabled });
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpWarehouseDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<ErpWarehouseDto?> GetWarehouseAsync(Guid orgId, Guid id) => db.Queryable<ErpWarehouse>()
        .Where(x => x.OrgId == orgId && x.Id == id)
        .Select(x => new ErpWarehouseDto { Id = x.Id, Code = x.Code, Name = x.Name,
            ManagerUserId = x.ManagerUserId, Address = x.Address, Enabled = x.Enabled }).FirstAsync();

    public async Task<PageResult<ErpMasterOptionDto>> GetWarehouseOptionsAsync(Guid orgId, ErpMasterQuery input)
    {
        var keyword = input.Keyword?.Trim();
        if (input.Keyword?.Length > 200) throw new UserFriendlyException("搜索关键字不能超过 200 个字符。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpWarehouse>()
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

    public async Task<Guid> SaveWarehouseAsync(Guid orgId, Guid userId, SaveErpWarehouseInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = Required(input.Code, "仓库编码");
        var name = Required(input.Name, "仓库名称");
        if (input.ManagerUserId.HasValue && !await db.Queryable<SEmployee>()
                .AnyAsync(x => x.OrgId == orgId && x.UserId == input.ManagerUserId.Value && x.State == 1))
            throw new UserFriendlyException("仓库负责人不在当前组织或已离职。");
        if (await db.Queryable<ErpWarehouse>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.Code == code))
            throw new UserFriendlyException("当前组织下仓库编码已存在。");
        var exists = input.Id.HasValue && await db.Queryable<ErpWarehouse>().AnyAsync(x => x.OrgId == orgId && x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("仓库不存在。");
        var now = DateTime.UtcNow;
        if (!exists)
            await db.Insertable(new ErpWarehouse { Id = id, OrgId = orgId, Code = code, Name = name,
                ManagerUserId = input.ManagerUserId, Address = Optional(input.Address),
                Enabled = input.Enabled, CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<ErpWarehouse>().SetColumns(x => new ErpWarehouse { Code = code, Name = name,
                ManagerUserId = input.ManagerUserId, Address = Optional(input.Address), Enabled = input.Enabled,
                UpdatedAt = now }).Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteWarehouseAsync(Guid orgId, Guid id)
    {
        await db.Deleteable<ErpWarehouse>().Where(x => x.OrgId == orgId && x.Id == id).ExecuteCommandAsync();
    }

    private static string Required(string? value, string label) =>
        string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException($"{label}不能为空。") : value.Trim();

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
