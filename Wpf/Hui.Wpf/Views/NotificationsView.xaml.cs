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
    private int _pageIndex;
    private int _totalCount;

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
        await LoadPageAsync(reset: true);
        try
        {
            var unread = await _notifications.GetUnreadCountAsync();
            UnreadText.Text = unread > 0 ? $"{unread} 条未读" : "没有未读";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            UnreadText.Text = string.Empty;
            MessageBox.Show(error.Message, "未读数获取失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task LoadPageAsync(bool reset)
    {
        try
        {
            var page = await _notifications.GetListAsync(SelectedReadFilter, _pageIndex);
            if (reset) _rows.Clear();
            foreach (var item in page.Items)
            {
                _rows.Add(new NotificationRow
                {
                    Id = item.Id,
                    Title = item.Title,
                    ContentText = item.Content,
                    IsRead = item.IsRead,
                    CreatedAtText = item.CreatedAt.ToString("MM-dd HH:mm")
                });
            }
            _totalCount = page.TotalCount;
            EmptyHint.Visibility = _rows.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
            LoadMoreButton.Visibility = _rows.Count < _totalCount ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "通知加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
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

    private async void MarkRead_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not NotificationRow row || row.IsRead) return;
        try
        {
            await _notifications.MarkReadAsync(row.Id);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "标记已读失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void MarkAllRead_Click(object sender, RoutedEventArgs e)
    {
        try
        {
            await _notifications.MarkAllReadAsync();
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "全部已读失败", MessageBoxButton.OK, MessageBoxImage.Warning);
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
