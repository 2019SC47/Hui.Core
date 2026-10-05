using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpMasterAdminController(ErpMasterAdminService master, ErpCatalogAdminService catalog) : BaseApiController
{
    [HttpGet("projects")]
    public Task<ApiResponse<PageResult<ErpProjectDto>>> GetProjectsAsync([FromQuery] ErpMasterQuery input) => SuccessAsync(master.GetProjectsAsync(GetOrgId(), input));

    [HttpGet("projects/options")]
    [AlternativePermission("erp.purchase.request", "erp.purchase.inquiry", "erp.purchase.order", "erp.sales.contract", "erp.budget")]
    public Task<ApiResponse<PageResult<ErpMasterOptionDto>>> GetProjectOptionsAsync([FromQuery] ErpMasterQuery input) =>
        SuccessAsync(master.GetProjectOptionsAsync(GetOrgId(), input));

    [HttpGet("projects/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpProjectDto>>> GetProjectAsync(Guid id) =>
        SuccessOrNotFound(await master.GetProjectAsync(GetOrgId(), id));

    [HttpPost("projects/save")]
    public Task<ApiResponse<Guid>> SaveProjectAsync(SaveErpProjectInput input) => SuccessAsync(master.SaveProjectAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("projects/{id:guid}/enable")]
    public Task<ApiResponse<object?>> EnableProjectAsync(Guid id) => SuccessAsync(master.SetProjectEnabledAsync(GetOrgId(), id, true));

    [HttpPost("projects/{id:guid}/disable")]
    public Task<ApiResponse<object?>> DisableProjectAsync(Guid id) => SuccessAsync(master.SetProjectEnabledAsync(GetOrgId(), id, false));

    [HttpDelete("projects/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteProjectAsync(Guid id) => SuccessAsync(master.DeleteProjectAsync(GetOrgId(), id));

    [HttpGet("suppliers")]
    public Task<ApiResponse<PageResult<ErpSupplierDto>>> GetSuppliersAsync([FromQuery] ErpMasterQuery input) => SuccessAsync(master.GetSuppliersAsync(GetOrgId(), input));

    [HttpGet("suppliers/options")]
    [AlternativePermission("erp.purchase.request", "erp.purchase.inquiry", "erp.purchase.quotation", "erp.purchase.order", "erp.sales.contract", "erp.finance")]
    public Task<ApiResponse<PageResult<ErpSupplierOptionDto>>> GetSupplierOptionsAsync([FromQuery] ErpMasterQuery input) =>
        SuccessAsync(master.GetSupplierOptionsAsync(GetOrgId(), input));


    [HttpGet("suppliers/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpSupplierDto>>> GetSupplierAsync(Guid id) =>
        SuccessOrNotFound(await master.GetSupplierAsync(GetOrgId(), id));

    [HttpPost("suppliers/save")]
    public Task<ApiResponse<Guid>> SaveSupplierAsync(SaveErpSupplierInput input) => SuccessAsync(master.SaveSupplierAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("suppliers/{id:guid}/enable")]
    public Task<ApiResponse<object?>> EnableSupplierAsync(Guid id) => SuccessAsync(master.SetSupplierEnabledAsync(GetOrgId(), id, true));

    [HttpPost("suppliers/{id:guid}/disable")]
    public Task<ApiResponse<object?>> DisableSupplierAsync(Guid id) => SuccessAsync(master.SetSupplierEnabledAsync(GetOrgId(), id, false));

    [HttpDelete("suppliers/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteSupplierAsync(Guid id) => SuccessAsync(master.DeleteSupplierAsync(GetOrgId(), id));

    [HttpGet("customers")]
    public Task<ApiResponse<PageResult<ErpCustomerDto>>> GetCustomersAsync([FromQuery] ErpMasterQuery input) => SuccessAsync(master.GetCustomersAsync(GetOrgId(), input));

    [HttpGet("customers/options")]
    [AlternativePermission("erp.sales.order", "erp.sales.contract")]
    public Task<ApiResponse<PageResult<ErpMasterOptionDto>>> GetCustomerOptionsAsync([FromQuery] ErpMasterQuery input) =>
        SuccessAsync(master.GetCustomerOptionsAsync(GetOrgId(), input));

    [HttpGet("customers/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpCustomerDto>>> GetCustomerAsync(Guid id) =>
        SuccessOrNotFound(await master.GetCustomerAsync(GetOrgId(), id));

    [HttpPost("customers/save")]
    public Task<ApiResponse<Guid>> SaveCustomerAsync(SaveErpCustomerInput input) => SuccessAsync(master.SaveCustomerAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("customers/{id:guid}/enable")]
    public Task<ApiResponse<object?>> EnableCustomerAsync(Guid id) => SuccessAsync(master.SetCustomerEnabledAsync(GetOrgId(), id, true));

    [HttpPost("customers/{id:guid}/disable")]
    public Task<ApiResponse<object?>> DisableCustomerAsync(Guid id) => SuccessAsync(master.SetCustomerEnabledAsync(GetOrgId(), id, false));

    [HttpDelete("customers/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCustomerAsync(Guid id) => SuccessAsync(master.DeleteCustomerAsync(GetOrgId(), id));

    [HttpGet("uoms")]
    public Task<ApiResponse<List<ErpUomDto>>> GetUomsAsync([FromQuery] bool? enabled) => SuccessAsync(catalog.GetUomsAsync(enabled));

    [HttpPost("uoms/save")]
    public Task<ApiResponse<Guid>> SaveUomAsync(SaveErpUomInput input) => SuccessAsync(catalog.SaveUomAsync(input));

    [HttpDelete("uoms/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteUomAsync(Guid id) => SuccessAsync(catalog.DeleteUomAsync(id));

    [HttpGet("currencies")]
    public Task<ApiResponse<List<ErpCurrencyDto>>> GetCurrenciesAsync([FromQuery] bool? enabled) => SuccessAsync(catalog.GetCurrenciesAsync(enabled));

    [HttpPost("currencies/save")]
    public Task<ApiResponse<Guid>> SaveCurrencyAsync(SaveErpCurrencyInput input) => SuccessAsync(catalog.SaveCurrencyAsync(input));

    [HttpGet("material-categories/tree")]
    public Task<ApiResponse<List<ErpMaterialCategoryDto>>> GetMaterialCategoriesAsync([FromQuery] bool? enabled) =>
        SuccessAsync(catalog.GetMaterialCategoriesAsync(GetOrgId(), enabled));

    [HttpPost("material-categories/save")]
    public Task<ApiResponse<Guid>> SaveMaterialCategoryAsync(SaveErpMaterialCategoryInput input) =>
        SuccessAsync(catalog.SaveMaterialCategoryAsync(GetOrgId(), input));

    [HttpDelete("material-categories/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteMaterialCategoryAsync(Guid id) => SuccessAsync(catalog.DeleteMaterialCategoryAsync(GetOrgId(), id));

    [HttpGet("materials")]
    public Task<ApiResponse<PageResult<ErpMaterialDto>>> GetMaterialsAsync([FromQuery] ErpMaterialQuery input) =>
        SuccessAsync(catalog.GetMaterialsAsync(GetOrgId(), input));

    [HttpGet("materials/options")]
    [AlternativePermission("erp.purchase.request", "erp.purchase.inquiry", "erp.purchase.quotation", "erp.purchase.order", "erp.sales.order", "erp.stock.inventory", "erp.stock.flow", "erp.stock.receipt", "erp.stock.transfer")]
    public Task<ApiResponse<PageResult<ErpMaterialOptionDto>>> GetMaterialOptionsAsync([FromQuery] ErpMasterQuery input) =>
        SuccessAsync(catalog.GetMaterialOptionsAsync(GetOrgId(), input));

    [HttpGet("materials/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpMaterialDto>>> GetMaterialAsync(Guid id) =>
        SuccessOrNotFound(await catalog.GetMaterialAsync(GetOrgId(), id));

    [HttpPost("materials/save")]
    public Task<ApiResponse<Guid>> SaveMaterialAsync(SaveErpMaterialInput input) => SuccessAsync(catalog.SaveMaterialAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("materials/{id:guid}/enable")]
    public Task<ApiResponse<object?>> EnableMaterialAsync(Guid id) => SuccessAsync(catalog.SetMaterialEnabledAsync(GetOrgId(), id, true));

    [HttpPost("materials/{id:guid}/disable")]
    public Task<ApiResponse<object?>> DisableMaterialAsync(Guid id) => SuccessAsync(catalog.SetMaterialEnabledAsync(GetOrgId(), id, false));

    [HttpGet("warehouses")]
    public Task<ApiResponse<PageResult<ErpWarehouseDto>>> GetWarehousesAsync([FromQuery] ErpMasterQuery input) =>
        SuccessAsync(catalog.GetWarehousesAsync(GetOrgId(), input));

    [HttpGet("warehouses/options")]
    [AlternativePermission("erp.sales.delivery", "erp.stock.goods-receipt", "erp.stock.inventory", "erp.stock.flow", "erp.stock.receipt", "erp.stock.transfer")]
    public Task<ApiResponse<PageResult<ErpMasterOptionDto>>> GetWarehouseOptionsAsync([FromQuery] ErpMasterQuery input) =>
        SuccessAsync(catalog.GetWarehouseOptionsAsync(GetOrgId(), input));

    [HttpGet("warehouses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpWarehouseDto>>> GetWarehouseAsync(Guid id) =>
        SuccessOrNotFound(await catalog.GetWarehouseAsync(GetOrgId(), id));

    [HttpPost("warehouses/save")]
    public Task<ApiResponse<Guid>> SaveWarehouseAsync(SaveErpWarehouseInput input) => SuccessAsync(catalog.SaveWarehouseAsync(GetOrgId(), GetUserId(), input));

    [HttpDelete("warehouses/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteWarehouseAsync(Guid id) => SuccessAsync(catalog.DeleteWarehouseAsync(GetOrgId(), id));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => ParseClaim("Uid");

    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
        ? id : throw new UnauthorizedAccessException();
}
