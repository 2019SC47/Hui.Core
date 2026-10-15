using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public class ErpMasterQuery : PageRequest
{
    public Guid? Id { get; set; }
    [MaxLength(200)] public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class ErpMasterOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class ErpMaterialQuery : ErpMasterQuery
{
    public Guid? CategoryId { get; set; }
}

public sealed class ErpProjectDto
{
    public Guid Id { get; set; }
    public string ProjectNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? ManagerUserId { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool Enabled { get; set; }
    public string? Description { get; set; }
}

public sealed class SaveErpProjectInput
{
    public Guid? Id { get; set; }
    [Required, MaxLength(50)] public string ProjectNo { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Name { get; set; } = string.Empty;
    public Guid? ManagerUserId { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool Enabled { get; set; } = true;
    [MaxLength(1000)] public string? Description { get; set; }
}

public sealed class ErpSupplierDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ShortName { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? TaxNo { get; set; }
    public string? PaymentTerms { get; set; }
    public bool Enabled { get; set; }
}

public sealed class ErpSupplierOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}


public sealed class SaveErpSupplierInput
{
    public Guid? Id { get; set; }
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Name { get; set; } = string.Empty;
    [MaxLength(100)] public string? ShortName { get; set; }
    [MaxLength(100)] public string? ContactName { get; set; }
    [MaxLength(50)] public string? Phone { get; set; }
    [EmailAddress, MaxLength(200)] public string? Email { get; set; }
    [MaxLength(500)] public string? Address { get; set; }
    [MaxLength(100)] public string? TaxNo { get; set; }
    [MaxLength(500)] public string? PaymentTerms { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ErpCustomerDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveErpCustomerInput
{
    public Guid? Id { get; set; }
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Name { get; set; } = string.Empty;
    [MaxLength(100)] public string? ContactName { get; set; }
    [MaxLength(50)] public string? Phone { get; set; }
    [EmailAddress, MaxLength(200)] public string? Email { get; set; }
    [MaxLength(500)] public string? Address { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ErpUomDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public short PrecisionDigits { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveErpUomInput
{
    public Guid? Id { get; set; }
    [Required, MaxLength(30)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Range(0, 4)] public short PrecisionDigits { get; set; } = 4;
    public bool Enabled { get; set; } = true;
}

public sealed class ErpCurrencyDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public short DecimalDigits { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveErpCurrencyInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(3, MinimumLength = 3)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Range(0, 4)] public short DecimalDigits { get; set; } = 2;
    public bool Enabled { get; set; } = true;
}

public sealed class ErpMaterialCategoryDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveErpMaterialCategoryInput
{
    public Guid? Id { get; set; }
    public Guid? ParentId { get; set; }
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ErpMaterialDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public string? Model { get; set; }
    public Guid? CategoryId { get; set; }
    public Guid BaseUomId { get; set; }
    public bool StockManaged { get; set; }
    public decimal SafetyStock { get; set; }
    public bool Enabled { get; set; }
}

public sealed class ErpMaterialOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid BaseUomId { get; set; }
}

public sealed class SaveErpMaterialInput
{
    public Guid? Id { get; set; }
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Name { get; set; } = string.Empty;
    [MaxLength(300)] public string? Specification { get; set; }
    [MaxLength(200)] public string? Model { get; set; }
    public Guid? CategoryId { get; set; }
    [Required] public Guid BaseUomId { get; set; }
    public bool StockManaged { get; set; } = true;
    [Range(typeof(decimal), "0", "99999999999999.9999")] public decimal SafetyStock { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ErpWarehouseDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? ManagerUserId { get; set; }
    public string? Address { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveErpWarehouseInput
{
    public Guid? Id { get; set; }
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string Name { get; set; } = string.Empty;
    public Guid? ManagerUserId { get; set; }
    [MaxLength(500)] public string? Address { get; set; }
    public bool Enabled { get; set; } = true;
}
