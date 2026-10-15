namespace Hui.Core.CreativeAsset;

public static class CreativeAssetCategories
{
    public const string Image = "image";
    public const string Audio = "audio";
    public const string Model = "model";
    public const string Texture = "texture";
    public const string Doc = "doc";
    public const string Other = "other";

    public static readonly string[] All = [Image, Audio, Model, Texture, Doc, Other];

    public static bool IsValid(string? category) =>
        !string.IsNullOrWhiteSpace(category) && All.Contains(category.Trim().ToLowerInvariant());
}

public static class CreativeAssetVisibilities
{
    public const string Private = "private";
    public const string Public = "public";

    public static readonly string[] All = [Private, Public];

    public static bool IsValid(string? visibility) =>
        !string.IsNullOrWhiteSpace(visibility) && All.Contains(visibility.Trim().ToLowerInvariant());
}

public static class CreativeAssetLicenses
{
    public const string Proprietary = "proprietary";
    public const string CC0 = "cc0";
    public const string CC_BY = "cc_by";
    public const string CC_BY_NC = "cc_by_nc";
    public const string CC_BY_SA = "cc_by_sa";

    public static readonly string[] All = [Proprietary, CC0, CC_BY, CC_BY_NC, CC_BY_SA];

    public static bool IsValid(string? license) =>
        !string.IsNullOrWhiteSpace(license) && All.Contains(license.Trim().ToLowerInvariant());
}

public static class CreativeAssetStatuses
{
    public const int Draft = 0;
    public const int Published = 1;
    public const int Offline = 2;

    public static bool IsValid(int status) => status is Draft or Published or Offline;
}
