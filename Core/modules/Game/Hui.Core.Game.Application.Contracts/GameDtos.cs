using Hui.Core.Paging;

namespace Hui.Core.Game;

public sealed class GameQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Platform { get; set; }
}

public class GameDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? Cover { get; set; }
    public string? Banner { get; set; }
    public string? Developer { get; set; }
    public string? Publisher { get; set; }
    public DateOnly? ReleaseDate { get; set; }
    public decimal Score { get; set; }
    public int FollowCount { get; set; }
    public bool Followed { get; set; }
}

public sealed class GamePlatformDto
{
    public string Platform { get; set; } = string.Empty;
    public string ExternalId { get; set; } = string.Empty;
    public string? Url { get; set; }
}

public sealed class GameDetailDto : GameDto
{
    public string? Description { get; set; }
    public string? OfficialUrl { get; set; }
    public List<GamePlatformDto> Platforms { get; set; } = [];
    public GameCommunityDto? Community { get; set; }
}

public sealed class GameCommunityDto
{
    public Guid? ForumBoardId { get; set; }
    public Guid? ChatSessionId { get; set; }
}
