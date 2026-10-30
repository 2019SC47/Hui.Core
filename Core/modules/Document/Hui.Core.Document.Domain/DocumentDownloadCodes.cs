namespace Hui.Core.Document;

public static class DocumentDownloadStatuses
{
    public const string Ready = "ready";
    public const string Failed = "failed";
    public const string Cancelled = "cancelled";

    public static bool IsKnown(string? status) =>
        status is Ready or Failed or Cancelled;
}

public static class DocumentDownloadModes
{
    public const string Single = "single";
}

public static class DocumentDownloadSources
{
    public const string CloudDisk = "cloud-disk";
}

public static class DocumentDownloadEvents
{
    public const string Created = "created";
    public const string Ready = "ready";
    public const string DownloadStarted = "download_started";
    public const string Failed = "failed";
    public const string Cancelled = "cancelled";
}

public static class DocumentDownloadArtifactTypes
{
    public const string Source = "source";
}
