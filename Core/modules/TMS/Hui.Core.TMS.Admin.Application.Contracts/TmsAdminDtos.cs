using Hui.Core.Paging;

namespace Hui.Core.TMS.Admin;

public sealed class TmsPodInput
{
    public Guid FileId { get; set; }
    public int SortOrder { get; set; }
}

public sealed class SaveTmsConsignmentInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public string? ConsignmentNo { get; set; }
    public Guid DeliveryId { get; set; }
    public string? CarrierName { get; set; }
    public string? Note { get; set; }
}

public sealed class AppendTmsTrackInput
{
    public Guid CommandId { get; set; }
    public int ExpectedTrackGuard { get; set; }
    public DateTime OccurredAt { get; set; }
    public string? Place { get; set; }
    public string? EventCode { get; set; }
    public string? Note { get; set; }
}

public sealed class SaveTmsPodsInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public List<TmsPodInput>? Pods { get; set; }
}

public sealed class TmsConsignmentQuery : PageRequest
{
    public Guid? DeliveryId { get; set; }
    public string? Keyword { get; set; }
    public string? Status { get; set; }
}

public sealed class TmsTrackDto
{
    public Guid Id { get; set; }
    public DateTime OccurredAt { get; set; }
    public string Place { get; set; } = string.Empty;
    public string EventCode { get; set; } = string.Empty;
    public string? Note { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class TmsPodDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}

public class TmsConsignmentDto
{
    public Guid Id { get; set; }
    public string ConsignmentNo { get; set; } = string.Empty;
    public Guid DeliveryId { get; set; }
    public string DeliveryNo { get; set; } = string.Empty;
    public string DeliveryStatus { get; set; } = string.Empty;
    public string? CarrierName { get; set; }
    public string? Note { get; set; }
    public int Revision { get; set; }
    public int TrackGuard { get; set; }
    public string Status { get; set; } = "draft";
    public int TrackCount { get; set; }
    public int PodCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class TmsConsignmentDetailDto : TmsConsignmentDto
{
    public List<TmsTrackDto> Tracks { get; set; } = [];
    public List<TmsPodDto> Pods { get; set; } = [];
}

public sealed class TmsConsignmentResult
{
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public string Status { get; set; } = "draft";
    public bool Replayed { get; set; }
}

public sealed class TmsTrackResult
{
    public Guid ConsignmentId { get; set; }
    public Guid EventId { get; set; }
    public int TrackGuard { get; set; }
    public bool Replayed { get; set; }
}
