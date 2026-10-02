using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class ActivityRow
{
    public string ContentType { get; init; } = string.Empty;
    public Guid ContentId { get; init; }
    public string HeadText { get; init; } = string.Empty;
    public string SubText { get; init; } = string.Empty;
    public string UnavailableText { get; init; } = string.Empty;
    public Visibility UnavailableVisibility { get; init; } = Visibility.Collapsed;
}

public partial class LibraryView : UserControl
{
    private const int PageSize = 20;

    private readonly MeApiClient _me;
    private readonly ObservableCollection<ActivityRow> _favorites = [];
    private readonly ObservableCollection<ActivityRow> _history = [];
    private int _favoritePage = 1;
    private int _historyPage = 1;
    private bool _favoriteHasMore;
    private bool _historyHasMore;

    public LibraryView(MeApiClient me)
    {
        _me = me;
        InitializeComponent();
        FavoriteList.ItemsSource = _favorites;
        HistoryList.ItemsSource = _history;
        Loaded += async (_, _) => await ReloadAsync();
    }

    private static string TypeText(string contentType) => contentType switch
    {
        "blog" => "博客",
        "forum" => "论坛",
        "space" => "动态",
        "video" => "视频",
        "podcast" => "播客",
        _ => contentType
    };

    private static ActivityRow ToRow(UserContentActivityDto item)
    {
        var progress = item.ProgressSeconds is > 0 && item.DurationSeconds is > 0
            ? $" · 看到 {TimeSpan.FromSeconds(item.ProgressSeconds.Value):mm\\:ss}/{TimeSpan.FromSeconds(item.DurationSeconds.Value):mm\\:ss}"
            : string.Empty;
        var sub = $"{TypeText(item.ContentType)} · {item.AuthorName ?? "用户"} · {item.At:MM-dd HH:mm}{progress}";
        return new ActivityRow
        {
            ContentType = item.ContentType,
            ContentId = item.ContentId,
            HeadText = string.IsNullOrWhiteSpace(item.Title) ? "(无标题)" : item.Title,
            SubText = sub,
            UnavailableText = "内容已删除或不可见",
            UnavailableVisibility = item.Available ? Visibility.Collapsed : Visibility.Visible
        };
    }

    private async Task ReloadAsync()
    {
        _favoritePage = 1;
        _historyPage = 1;
        _favorites.Clear();
        _history.Clear();
        await LoadFavoritesAsync();
        await LoadHistoryAsync();
        await LoadCountsAsync();
    }

    private async Task LoadCountsAsync()
    {
        try
        {
            var counts = CurrentTabIsHistory()
                ? await _me.GetHistoryCountsAsync()
                : await _me.GetFavoriteCountsAsync();
            var detail = counts.ByType.Count == 0
                ? string.Empty
                : " · " + string.Join(" / ", counts.ByType.Select(item => $"{TypeText(item.Key)} {item.Value}"));
            CountText.Text = $"共 {counts.TotalCount}{detail}";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            CountText.Text = string.Empty;
        }
    }

    private bool CurrentTabIsHistory() => (Tabs.SelectedItem as TabItem)?.Tag?.ToString() == "history";

    private async Task LoadFavoritesAsync()
    {
        try
        {
            var page = await _me.GetFavoritesAsync(CurrentContentType(), _favoritePage, PageSize);
            foreach (var item in page.Items) _favorites.Add(ToRow(item));
            _favoriteHasMore = _favorites.Count < page.TotalCount;
            FavoriteMoreButton.Visibility = _favoriteHasMore ? Visibility.Visible : Visibility.Collapsed;
            FavoriteEmpty.Visibility = _favorites.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "收藏加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task LoadHistoryAsync()
    {
        try
        {
            var page = await _me.GetHistoryAsync(CurrentContentType(), _historyPage, PageSize);
            foreach (var item in page.Items) _history.Add(ToRow(item));
            _historyHasMore = _history.Count < page.TotalCount;
            HistoryMoreButton.Visibility = _historyHasMore ? Visibility.Visible : Visibility.Collapsed;
            HistoryEmpty.Visibility = _history.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "历史加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private string? CurrentContentType()
    {
        var tag = (TypeBox.SelectedItem as ComboBoxItem)?.Tag?.ToString();
        return string.IsNullOrWhiteSpace(tag) ? null : tag;
    }

    private void TypeBox_SelectionChanged(object sender, SelectionChangedEventArgs e) => _ = ReloadAsync();

    private async void Tabs_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!IsLoaded) return;
        ClearHistoryButton.Visibility = CurrentTabIsHistory() ? Visibility.Visible : Visibility.Collapsed;
        await LoadCountsAsync();
    }

    private async void RemoveHistoryItem_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.Tag is not ActivityRow row) return;
        try
        {
            await _me.RemoveHistoryAsync(row.ContentType, row.ContentId);
            _history.Remove(row);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "移除失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void ClearHistory_Click(object sender, RoutedEventArgs e)
    {
        var confirm = MessageBox.Show("清空全部观看历史？", "Hui", MessageBoxButton.YesNo, MessageBoxImage.Question);
        if (confirm != MessageBoxResult.Yes) return;
        try
        {
            await _me.ClearHistoryAsync();
            _history.Clear();
            HistoryEmpty.Visibility = Visibility.Visible;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "清空失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void FavoriteMore_Click(object sender, RoutedEventArgs e)
    {
        if (!_favoriteHasMore) return;
        _favoritePage++;
        await LoadFavoritesAsync();
    }

    private async void HistoryMore_Click(object sender, RoutedEventArgs e)
    {
        if (!_historyHasMore) return;
        _historyPage++;
        await LoadHistoryAsync();
    }
}
