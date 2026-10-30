using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaCertificateAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class SaveOaCertificateInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    public Guid KeeperEmployeeId { get; set; }
    public DateTime? ExpiresOn { get; set; }
    public bool Enabled { get; set; } = true;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaCertificateAdminDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid KeeperEmployeeId { get; set; }
    public string KeeperName { get; set; } = string.Empty;
    public bool IsOnLoan { get; set; }
    public DateTime? ExpiresOn { get; set; }
    public bool Enabled { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}
