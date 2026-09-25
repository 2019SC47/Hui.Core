namespace Hui.Core.CloudDisk;

public sealed class CloudDiskOptions
{
    public const string SectionName = "CloudDisk";

    public long DefaultQuotaBytes { get; set; } = 5L * 1024 * 1024 * 1024;
    public long SuperMemberQuotaBytes { get; set; } = 100L * 1024 * 1024 * 1024;
}
