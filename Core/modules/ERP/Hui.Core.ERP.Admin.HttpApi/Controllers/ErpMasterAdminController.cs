using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpMasterAdminController(ErpMasterAdminService master, ErpCatalogAdminService catalog) : AbpControllerBase
{
    [HttpGet("projects")]
    public Task<PageResult<ErpProjectDto>> GetProjectsAsync([FromQuery] ErpMasterQuery input) => master.GetProjectsAsync(GetOrgId(), input);

    [HttpGet("projects/{id:guid}")]
    public async Task<ActionResult<ErpProjectDto>> GetProjectAsync(Guid id) =>
        await master.GetProjectAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("projects/save")]
    public Task<Guid> SaveProjectAsync(SaveErpProjectInput input) => master.SaveProjectAsync(GetOrgId(), GetUserId(), input);

    [HttpPost("projects/{id:guid}/enable")]
    public Task EnableProjectAsync(Guid id) => master.SetProjectEnabledAsync(GetOrgId(), id, true);

    [HttpPost("projects/{id:guid}/disable")]
    public Task DisableProjectAsync(Guid id) => master.SetProjectEnabledAsync(GetOrgId(), id, false);

    [HttpDelete("projects/{id:guid}")]
    public Task DeleteProjectAsync(Guid id) => master.DeleteProjectAsync(GetOrgId(), id);

    [HttpGet("suppliers")]
    public Task<PageResult<ErpSupplierDto>> GetSuppliersAsync([FromQuery] ErpMasterQuery input) => master.GetSuppliersAsync(GetOrgId(), input);

    [HttpGet("suppliers/{id:guid}")]
    public async Task<ActionResult<ErpSupplierDto>> GetSupplierAsync(Guid id) =>
        await master.GetSupplierAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("suppliers/save")]
    public Task<Guid> SaveSupplierAsync(SaveErpSupplierInput input) => master.SaveSupplierAsync(GetOrgId(), GetUserId(), input);

    [HttpPost("suppliers/{id:guid}/enable")]
    public Task EnableSupplierAsync(Guid id) => master.SetSupplierEnabledAsync(GetOrgId(), id, true);

    [HttpPost("suppliers/{id:guid}/disable")]
    public Task DisableSupplierAsync(Guid id) => master.SetSupplierEnabledAsync(GetOrgId(), id, false);

    [HttpDelete("suppliers/{id:guid}")]
    public Task DeleteSupplierAsync(Guid id) => master.DeleteSupplierAsync(GetOrgId(), id);

    [HttpGet("customers")]
    public Task<PageResult<ErpCustomerDto>> GetCustomersAsync([FromQuery] ErpMasterQuery input) => master.GetCustomersAsync(GetOrgId(), input);

    [HttpGet("customers/{id:guid}")]
    public async Task<ActionResult<ErpCustomerDto>> GetCustomerAsync(Guid id) =>
        await master.GetCustomerAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("customers/save")]
    public Task<Guid> SaveCustomerAsync(SaveErpCustomerInput input) => master.SaveCustomerAsync(GetOrgId(), GetUserId(), input);

    [HttpPost("customers/{id:guid}/enable")]
    public Task EnableCustomerAsync(Guid id) => master.SetCustomerEnabledAsync(GetOrgId(), id, true);

    [HttpPost("customers/{id:guid}/disable")]
    public Task DisableCustomerAsync(Guid id) => master.SetCustomerEnabledAsync(GetOrgId(), id, false);

    [HttpDelete("customers/{id:guid}")]
    public Task DeleteCustomerAsync(Guid id) => master.DeleteCustomerAsync(GetOrgId(), id);

    [HttpGet("uoms")]
    public Task<List<ErpUomDto>> GetUomsAsync([FromQuery] bool? enabled) => catalog.GetUomsAsync(enabled);

    [HttpPost("uoms/save")]
    public Task<Guid> SaveUomAsync(SaveErpUomInput input) => catalog.SaveUomAsync(input);

    [HttpDelete("uoms/{id:guid}")]
    public Task DeleteUomAsync(Guid id) => catalog.DeleteUomAsync(id);

    [HttpGet("currencies")]
    public Task<List<ErpCurrencyDto>> GetCurrenciesAsync([FromQuery] bool? enabled) => catalog.GetCurrenciesAsync(enabled);

    [HttpPost("currencies/save")]
    public Task<Guid> SaveCurrencyAsync(SaveErpCurrencyInput input) => catalog.SaveCurrencyAsync(input);

    [HttpGet("material-categories/tree")]
    public Task<List<ErpMaterialCategoryDto>> GetMaterialCategoriesAsync([FromQuery] bool? enabled) =>
        catalog.GetMaterialCategoriesAsync(GetOrgId(), enabled);

    [HttpPost("material-categories/save")]
    public Task<Guid> SaveMaterialCategoryAsync(SaveErpMaterialCategoryInput input) =>
        catalog.SaveMaterialCategoryAsync(GetOrgId(), input);

    [HttpDelete("material-categories/{id:guid}")]
    public Task DeleteMaterialCategoryAsync(Guid id) => catalog.DeleteMaterialCategoryAsync(GetOrgId(), id);

    [HttpGet("materials")]
    public Task<PageResult<ErpMaterialDto>> GetMaterialsAsync([FromQuery] ErpMaterialQuery input) =>
        catalog.GetMaterialsAsync(GetOrgId(), input);

    [HttpGet("materials/{id:guid}")]
    public async Task<ActionResult<ErpMaterialDto>> GetMaterialAsync(Guid id) =>
        await catalog.GetMaterialAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("materials/save")]
    public Task<Guid> SaveMaterialAsync(SaveErpMaterialInput input) => catalog.SaveMaterialAsync(GetOrgId(), GetUserId(), input);

    [HttpPost("materials/{id:guid}/enable")]
    public Task EnableMaterialAsync(Guid id) => catalog.SetMaterialEnabledAsync(GetOrgId(), id, true);

    [HttpPost("materials/{id:guid}/disable")]
    public Task DisableMaterialAsync(Guid id) => catalog.SetMaterialEnabledAsync(GetOrgId(), id, false);

    [HttpGet("warehouses")]
    public Task<PageResult<ErpWarehouseDto>> GetWarehousesAsync([FromQuery] ErpMasterQuery input) =>
        catalog.GetWarehousesAsync(GetOrgId(), input);

    [HttpGet("warehouses/{id:guid}")]
    public async Task<ActionResult<ErpWarehouseDto>> GetWarehouseAsync(Guid id) =>
        await catalog.GetWarehouseAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("warehouses/save")]
    public Task<Guid> SaveWarehouseAsync(SaveErpWarehouseInput input) => catalog.SaveWarehouseAsync(GetOrgId(), GetUserId(), input);

    [HttpDelete("warehouses/{id:guid}")]
    public Task DeleteWarehouseAsync(Guid id) => catalog.DeleteWarehouseAsync(GetOrgId(), id);

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => ParseClaim("Uid");

    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
        ? id : throw new UnauthorizedAccessException();
}
