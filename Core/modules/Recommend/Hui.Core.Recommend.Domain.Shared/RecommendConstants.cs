namespace Hui.Core.Recommend;

public static class RecommendContentTypes
{
    public const string Blog = "blog";
    public const string Forum = "forum";
    public const string Space = "space";
    public const string Video = "video";
    public const string Game = "game";
}

public static class RecommendEventTypes
{
    public const string Exposure = "exposure";
    public const string Click = "click";
    public const string View = "view";
    public const string Dwell = "dwell";
    public const string Like = "like";
    public const string Favorite = "favorite";
    public const string Comment = "comment";
    public const string Share = "share";
    public const string Follow = "follow";
    public const string Hide = "hide";
    public const string Report = "report";

    public static bool IsValid(string value) => value is
        Exposure or Click or View or Dwell or Like or Favorite or Comment or Share or Follow or Hide or Report;
}
