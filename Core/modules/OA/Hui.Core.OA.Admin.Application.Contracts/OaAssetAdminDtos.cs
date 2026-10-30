using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaAssetAdminQuery : PageRequest
{
    public bool? Enabled { get; set; }
    public string? Keyword { get; set; }
}

public sealed class SaveOaAssetInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(50)] public string AssetNo { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(200)] public string? Specification { get; set; }
    public Guid CustodianEmployeeId { get; set; }
    public bool Enabled { get; set; } = true;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaAssetAdminDto
{
    public Guid Id { get; set; }
    public string AssetNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid CustodianEmployeeId { get; set; }
    public string CustodianName { get; set; } = string.Empty;
    public bool IsOnLoan { get; set; }
    public bool Enabled { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}
