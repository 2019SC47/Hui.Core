namespace Hui.Core.Search;

public static class SearchContentTypes
{
    public const string User = "user";
    public const string Blog = "blog";
    public const string Forum = "forum";
    public const string Space = "space";
    public const string Video = "video";
    public const string Podcast = "podcast";
    public const string Game = "game";
    public const string Mall = "mall";
    public const string Literature = "literature";

    public static readonly string[] All =
    [
        User, Blog, Forum, Space, Video, Podcast, Game, Mall, Literature
    ];

    public static readonly string[] RecommendIndexed =
    [
        Blog, Forum, Space, Video
    ];

    public static bool IsValid(string value) => All.Contains(value);

    public static bool IsRecommendIndexed(string value) => RecommendIndexed.Contains(value);
}
