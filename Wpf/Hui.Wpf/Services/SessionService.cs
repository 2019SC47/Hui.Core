namespace Hui.Wpf;

public sealed class SessionService
{
    public string AccessToken { get; private set; } = string.Empty;
    public string RefreshToken { get; private set; } = string.Empty;
    public Guid UserId { get; private set; }

    public void Apply(TokenDto token)
    {
        AccessToken = token.AccessToken;
        RefreshToken = token.RefreshToken;
        UserId = token.UserId;
    }

    public void Clear()
    {
        AccessToken = string.Empty;
        RefreshToken = string.Empty;
        UserId = Guid.Empty;
    }
}
