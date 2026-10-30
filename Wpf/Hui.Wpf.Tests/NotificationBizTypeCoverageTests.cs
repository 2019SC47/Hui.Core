using System.Text.RegularExpressions;
using Hui.Wpf;
using Xunit;

namespace Hui.Wpf.Tests;

/// <summary>
/// Core NotificationBizTypes 是通知落点的唯一来源。
/// 新增类型没接到桌面页、或把 OA 接进互联网端，这里都会变红。
/// </summary>
public class NotificationBizTypeCoverageTests
{
    private static readonly Guid Id = Guid.Parse("22222222-2222-2222-2222-222222222222");

    private static readonly Dictionary<string, NotificationLanding> Routed = new()
    {
        ["blog"] = NotificationLanding.Blog,
        ["forum-topic"] = NotificationLanding.Forum,
        ["video"] = NotificationLanding.Video,
        ["space-post"] = NotificationLanding.Space,
        ["friend-request"] = NotificationLanding.Contacts,
    };

    private static readonly string[] Unrouted =
    [
        "user",
        "oa.notice",
        "oa.meeting",
        "oa.circulation",
        "oa.leave",
        "oa.trip",
        "oa.expense",
        "oa.overtime",
        "oa.seal",
        "oa.supply",
        "oa.certificate-loan",
        "oa.asset-loan",
        "oa.vehicle",
        "oa.visitor",
    ];

    [Fact]
    public void EveryCoreBizTypeIsRoutedOrExplicitlyLeftOnTheList()
    {
        var types = CoreBizTypes();
        Assert.True(types.Count >= 19, $"Core NotificationBizTypes 解析异常，仅取到 {types.Count} 项");

        foreach (var type in types)
        {
            var target = NotificationNavigation.Resolve(type, Id);
            if (Unrouted.Contains(type))
            {
                Assert.Equal(NotificationLanding.None, target.Landing);
                continue;
            }

            Assert.True(Routed.TryGetValue(type, out var landing), $"{type} 没有落点，也未登记为有意不打开");
            Assert.Equal(landing, target.Landing);
            if (landing is NotificationLanding.Blog or NotificationLanding.Forum or NotificationLanding.Video)
            {
                Assert.Equal(Id, target.ContentId);
            }
            else
            {
                Assert.Null(target.ContentId);
            }
        }
    }

    [Fact]
    public void UnroutedRegistrationStaysInsideCoreBizTypes()
    {
        var types = CoreBizTypes();
        foreach (var type in Unrouted)
        {
            Assert.Contains(type, types);
        }

        Assert.Equal(NotificationLanding.None, NotificationNavigation.Resolve("literature", Id).Landing);
        Assert.Contains("桌面端详情", NotificationNavigation.FallbackMessage);
    }

    [Fact]
    public void MainWindowOpensOnlyTheInternetPages()
    {
        var source = File.ReadAllText(FindRepoFile("Wpf/Hui.Wpf/MainWindow.xaml.cs"));
        var start = source.IndexOf("private async Task OpenNotificationAsync", StringComparison.Ordinal);
        var end = source.IndexOf("private void UpdateNavSelection", start, StringComparison.Ordinal);
        Assert.True(start >= 0 && end > start);
        var method = source[start..end];

        Assert.Contains("\"内容\"", method);
        Assert.Contains("\"论坛\"", method);
        Assert.Contains("\"视频\"", method);
        Assert.Contains("\"动态\"", method);
        Assert.Contains("\"联系人\"", method);
        Assert.Contains("\"消息\"", method);
        var detailStart = method.IndexOf("switch (target.Landing)", StringComparison.Ordinal);
        Assert.True(detailStart >= 0);
        var detail = method[detailStart..];
        Assert.Contains("OpenPostAsync", detail);
        Assert.Contains("OpenTopicAsync", detail);
        Assert.Contains("OpenVideoAsync", detail);
        Assert.Contains("ShowFriendRequestsAsync", detail);
        Assert.DoesNotContain("NotificationLanding.Chat", detail);
        Assert.DoesNotContain("NotificationLanding.Space", detail);
    }

    private static List<string> CoreBizTypes()
    {
        var source = File.ReadAllText(FindRepoFile(
            "Core/modules/System/Hui.Core.System.Domain.Shared/Notifications/NotificationTypes.cs"));
        var match = Regex.Match(source, @"class NotificationBizTypes\s*\{([\s\S]*?)\n\}");
        Assert.True(match.Success, "未能解析 class NotificationBizTypes");
        return Regex.Matches(match.Groups[1].Value, @"public const string \w+ = ""([^""]+)"";")
            .Select(item => item.Groups[1].Value)
            .ToList();
    }

    private static string FindRepoFile(string relativePath)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory != null)
        {
            var candidate = Path.Combine(directory.FullName, relativePath.Replace('/', Path.DirectorySeparatorChar));
            if (File.Exists(candidate)) return candidate;
            directory = directory.Parent;
        }

        throw new FileNotFoundException(relativePath);
    }
}
