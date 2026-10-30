using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using UserControl = System.Windows.Controls.UserControl;
using MessageBox = System.Windows.MessageBox;

namespace Hui.Wpf.Views;

public sealed class NotificationRow
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string? ContentText { get; init; }
    public string CreatedAtText { get; init; } = string.Empty;
    public string? BizType { get; init; }
    public Guid? BizId { get; init; }
    public bool IsRead { get; init; }

    public Visibility UnreadDotVisibility => IsRead ? Visibility.Collapsed : Visibility.Visible;
    public Visibility ContentVisibility => string.IsNullOrWhiteSpace(ContentText) ? Visibility.Collapsed : Visibility.Visible;
    public Visibility MarkReadVisibility => IsRead ? Visibility.Collapsed : Visibility.Visible;
}

public partial class NotificationsView : UserControl
{
    private const int PageSize = 30;

    private readonly NotificationApiClient _notifications;
    private readonly ObservableCollection<NotificationRow> _rows = [];

    /// <summary>主窗口按业务类型打开已有页面。</summary>
    public event Func<NotificationTarget, Task>? OpenRequested;
    private int _pageIndex;
    private int _totalCount;
    private int _loadVersion;
    private bool _loadingPage;
    private bool _marking;
    private bool _markingAll;
    private bool _opening;

    public NotificationsView(NotificationApiClient notifications)
    {
        _notifications = notifications;
        InitializeComponent();
        NotificationList.ItemsSource = _rows;
        Loaded += async (_, _) => await ReloadAsync();
    }

    private bool? SelectedReadFilter => ReadFilter.SelectedIndex switch
    {
        1 => false,
        2 => true,
        _ => null
    };

    private async Task ReloadAsync()
    {
        _pageIndex = 1;
        var version = await LoadPageAsync(reset: true);
        try
        {
            var unread = await _notifications.GetUnreadCountAsync();
            if (version != _loadVersion) return;
            UnreadText.Text = unread > 0 ? $"{unread} 条未读" : "没有未读";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            if (version != _loadVersion) return;
            UnreadText.Text = string.Empty;
            MessageBox.Show(error.Message, "未读数获取失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task<int> LoadPageAsync(bool reset)
    {
        if (!reset && _loadingPage) return _loadVersion;
        var version = ++_loadVersion;
        _loadingPage = true;
        try
        {
            var pageIndex = _pageIndex;
            var page = await _notifications.GetListAsync(SelectedReadFilter, pageIndex);
            if (version != _loadVersion) return version;
            if (reset) _rows.Clear();
            foreach (var item in page.Items)
            {
                _rows.Add(new NotificationRow
                {
                    Id = item.Id,
                    Title = item.Title,
                    ContentText = item.Content,
                    BizType = item.BizType,
                    BizId = item.BizId,
                    IsRead = item.IsRead,
                    CreatedAtText = item.CreatedAt.ToString("MM-dd HH:mm")
                });
            }
            _totalCount = page.TotalCount;
            _pageIndex = pageIndex + 1;
            EmptyHint.Visibility = _rows.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
            LoadMoreButton.Visibility = _rows.Count < _totalCount ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            if (version == _loadVersion)
            {
                MessageBox.Show(error.Message, "通知加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }
        finally
        {
            if (version == _loadVersion) _loadingPage = false;
        }
        return version;
    }

    private async void ReadFilter_Changed(object sender, SelectionChangedEventArgs e)
    {
        if (!IsLoaded) return;
        await ReloadAsync();
    }

    private async void Refresh_Click(object sender, RoutedEventArgs e) => await ReloadAsync();

    private async void LoadMore_Click(object sender, RoutedEventArgs e)
    {
        _pageIndex++;
        await LoadPageAsync(reset: false);
    }

    private async void Open_Click(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not NotificationRow row) return;
        await HandleOpenRowAsync(row);
    }

    private async void OpenFromMenu_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not NotificationRow row) return;
        await HandleOpenRowAsync(row);
    }

    private async Task HandleOpenRowAsync(NotificationRow row)
    {
        if (_opening) return;
        _opening = true;
        try
        {
            if (!row.IsRead)
            {
                try
                {
                    await _notifications.MarkReadAsync(row.Id);
                }
                catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
                {
                    MessageBox.Show(error.Message, "标记已读失败", MessageBoxButton.OK, MessageBoxImage.Warning);
                    return;
                }
            }

            var target = NotificationNavigation.Resolve(row.BizType, row.BizId);
            if (target.Landing == NotificationLanding.None)
            {
                MessageBox.Show(NotificationNavigation.FallbackMessage, "通知", MessageBoxButton.OK, MessageBoxImage.Information);
                if (!row.IsRead) await ReloadAsync();
                return;
            }

            if (OpenRequested != null)
            {
                await OpenRequested(target);
            }
        }
        finally
        {
            _opening = false;
        }
    }

    private async void MarkRead_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not NotificationRow row || row.IsRead || _marking) return;
        _marking = true;
        try
        {
            await _notifications.MarkReadAsync(row.Id);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "标记已读失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _marking = false;
        }
    }

    private async void MarkAllRead_Click(object sender, RoutedEventArgs e)
    {
        if (_markingAll) return;
        _markingAll = true;
        try
        {
            await _notifications.MarkAllReadAsync();
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "全部已读失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _markingAll = false;
        }
    }

    private async void DeleteNotification_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not NotificationRow row) return;
        try
        {
            await _notifications.DeleteAsync(row.Id);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "删除通知失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
