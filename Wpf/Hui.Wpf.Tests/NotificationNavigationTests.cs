using Hui.Wpf;
using Xunit;

namespace Hui.Wpf.Tests;

public class NotificationNavigationTests
{
    private static readonly Guid Id = Guid.Parse("11111111-1111-1111-1111-111111111111");

    [Fact]
    public void ForumTopicOpensTheTopic()
    {
        var target = NotificationNavigation.Resolve("forum-topic", Id);
        Assert.Equal(NotificationLanding.Forum, target.Landing);
        Assert.Equal(Id, target.ContentId);
    }

    [Fact]
    public void ForumAliasAndWhitespaceStillOpenTheTopic()
    {
        var target = NotificationNavigation.Resolve(" forum ", Id);
        Assert.Equal(NotificationLanding.Forum, target.Landing);
        Assert.Equal(Id, target.ContentId);
    }

    [Fact]
    public void MissingIdDoesNotOpenADetail()
    {
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("forum-topic", null).Landing);
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("forum-topic", Guid.Empty).Landing);
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("space-post", null).Landing);
    }

    [Fact]
    public void KnownPagesMatchExistingDesktopSurfaces()
    {
        Assert.Equal(NotificationLanding.Blog, NotificationNavigation.Resolve("blog", Id).Landing);
        Assert.Equal(NotificationLanding.Video, NotificationNavigation.Resolve("video", Id).Landing);
        Assert.Equal(NotificationLanding.Space, NotificationNavigation.Resolve("space-post", Id).Landing);
        Assert.Equal(NotificationLanding.Contacts, NotificationNavigation.Resolve("friend-request", Id).Landing);
        Assert.Equal(NotificationLanding.Chat, NotificationNavigation.Resolve("chat", null).Landing);
    }

    [Fact]
    public void PersonAndOperationsStayOnTheList()
    {
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("user", Id).Landing);
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("space", Id).Landing);
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("oa.leave", Id).Landing);
        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("literature", Id).Landing);
        Assert.Contains("桌面端详情", NotificationNavigation.FallbackMessage);
    }
}
