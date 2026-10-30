using System.Windows;
using Hui.Wpf;
using Hui.Wpf.Views;
using Xunit;

namespace Hui.Wpf.Tests;

/// <summary>
/// 页面 code-behind 的迟到响应与重复提交守卫，无法脱离 WPF 消息循环直接驱动，
/// 这里锁定「请求版本判定」和「在途守卫」仍在源码中，并覆盖可纯测的行状态。
/// </summary>
public class ViewConcurrencyTests
{
    [Fact]
    public void DiskViewDropsStaleLoadsAndGuardsMutations()
    {
        var disk = ReadView("DiskView.xaml.cs");

        Assert.Contains("private int _loadVersion;", disk);
        Assert.Contains("if (version != _loadVersion) return;", disk);
        Assert.Contains("if (_busy) return;", disk);
        Assert.Contains("if (_navigating) return;", disk);
    }

    [Fact]
    public void DiskViewPagesThroughRecycleBinAndShares()
    {
        var disk = ReadView("DiskView.xaml.cs");

        Assert.Contains("private const int PageSize = 20;", disk);
        Assert.Contains("GetRecycleBinPageAsync(Math.Max(page, 1), PageSize)", disk);
        Assert.Contains("GetSharesPageAsync(Math.Max(page, 1), PageSize)", disk);
        Assert.Contains("UpdateRecyclePager();", disk);
        Assert.Contains("UpdateSharePager();", disk);
        Assert.Contains("LoadRecycleAsync(_recyclePage)", disk);
        Assert.Contains("LoadSharesAsync(_sharePage)", disk);

        var xaml = ReadView("DiskView.xaml");
        Assert.Contains("x:Name=\"RecycleNextButton\"", xaml);
        Assert.Contains("x:Name=\"ShareNextButton\"", xaml);
    }

    [Fact]
    public void MallViewAddsOntoExistingCartQuantity()
    {
        var mall = ReadView("MallView.xaml.cs");

        Assert.Contains("var cart = await _mall.GetCartAsync();", mall);
        Assert.Contains("await _mall.SaveCartAsync(sku.Id, next);", mall);
        Assert.DoesNotContain("SaveCartAsync(_selectedSku.Id, quantity)", mall);
        Assert.Contains("if (_addingCart) return;", mall);
    }

    [Fact]
    public void MallViewUsesPerListVersionsAndInFlightGuards()
    {
        var mall = ReadView("MallView.xaml.cs");

        Assert.Contains("if (version != _productsVersion) return;", mall);
        Assert.Contains("if (version != _ordersVersion) return;", mall);
        Assert.Contains("if (version != _afterSalesVersion) return;", mall);
        Assert.Contains("if (!reset && _productsLoading) return;", mall);
        Assert.Contains("|| _favoriteBusy) return;", mall);
        Assert.Contains("if (_checkoutOpening) return;", mall);
    }

    [Fact]
    public void NotificationsViewDropsStalePagesAndGuardsMarking()
    {
        var notifications = ReadView("NotificationsView.xaml.cs");

        Assert.Contains("if (version != _loadVersion) return version;", notifications);
        Assert.Contains("if (!reset && _loadingPage) return _loadVersion;", notifications);
        Assert.Contains("|| _marking) return;", notifications);
        Assert.Contains("_marking = true;", notifications);
        Assert.Contains("if (_markingAll) return;", notifications);
        Assert.Contains("if (_opening) return;", notifications);
    }

    [Fact]
    public void UnreadNotificationExposesReadActionAndReadRowDoesNot()
    {
        var unread = new NotificationRow { Id = Guid.NewGuid(), Title = "未读" };
        Assert.Equal(Visibility.Visible, unread.UnreadDotVisibility);
        Assert.Equal(Visibility.Visible, unread.MarkReadVisibility);

        var read = new NotificationRow { Id = Guid.NewGuid(), Title = "已读", IsRead = true };
        Assert.Equal(Visibility.Collapsed, read.UnreadDotVisibility);
        Assert.Equal(Visibility.Collapsed, read.MarkReadVisibility);
    }

    [Fact]
    public void TransferCancelSignalsItsToken()
    {
        var item = new TransferItem { Direction = "上传", FileName = "a.txt" };
        Assert.False(item.Cancellation.IsCancellationRequested);

        item.Cancel();

        Assert.True(item.Cancellation.IsCancellationRequested);
    }

    [Fact]
    public void DiskMoveUsesCoreEndpointAndBlocksInvalidTargets()
    {
        var api = ReadService("DiskApiClient.cs");
        Assert.Contains("api/v1/disk/entries/{id}/move", api);
        Assert.Contains("new { parentId }", api);

        var xaml = ReadView("DiskView.xaml");
        Assert.Contains("Header=\"移动到…\"", xaml);
        Assert.Contains("Click=\"MoveEntry_Click\"", xaml);

        var disk = ReadView("DiskView.xaml.cs");
        Assert.Contains("await _disk.MoveEntryAsync(row.Id, dialog.TargetParentId);", disk);
        Assert.Contains("if (dialog.ShowDialog() != true) return;", disk);

        var move = ReadView("DiskMoveWindow.xaml.cs");
        Assert.Contains("currentId == _sourceParentId", move);
        Assert.Contains("_path.Any(item => item.Id == _entryId)", move);
        Assert.Contains("ConfirmButton.IsEnabled = !invalid;", move);
        Assert.Contains("item.EntryType == \"folder\"", move);
    }

    private static string ReadView(string fileName)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory != null)
        {
            var candidate = Path.Combine(directory.FullName, "Wpf", "Hui.Wpf", "Views", fileName);
            if (File.Exists(candidate)) return File.ReadAllText(candidate);
            directory = directory.Parent;
        }

        throw new FileNotFoundException(Path.Combine("Wpf", "Hui.Wpf", "Views", fileName));
    }

    private static string ReadService(string fileName)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory != null)
        {
            var candidate = Path.Combine(directory.FullName, "Wpf", "Hui.Wpf", "Services", fileName);
            if (File.Exists(candidate)) return File.ReadAllText(candidate);
            directory = directory.Parent;
        }

        throw new FileNotFoundException(Path.Combine("Wpf", "Hui.Wpf", "Services", fileName));
    }
}
