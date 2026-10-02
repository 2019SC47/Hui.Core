using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class CategoryOption
{
    public Guid? Id { get; init; }
    public string Name { get; init; } = string.Empty;
}

public sealed class VideoRow
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string MetaText { get; init; } = string.Empty;
}

public partial class VideoView : UserControl
{
    private const int PageSize = 20;

    private readonly VideoApiClient _video;
    private readonly ObservableCollection<VideoRow> _videos = [];
    private readonly DispatcherTimer _progressTimer;
    private Guid? _categoryId;
    private string? _keyword;
    private int _pageIndex;
    private bool _hasMore;
    private VideoDetailDto? _current;

    public VideoView(VideoApiClient video)
    {
        _video = video;
        InitializeComponent();
        VideoList.ItemsSource = _videos;
        _progressTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(10) };
        _progressTimer.Tick += async (_, _) => await ReportProgressAsync();
        Loaded += async (_, _) =>
        {
            await LoadCategoriesAsync();
            await ReloadAsync();
        };
        // 离开页面必须停掉播放与上报计时器，否则媒体资源不会释放
        Unloaded += async (_, _) => await StopPlaybackAsync();
    }

    private async Task LoadCategoriesAsync()
    {
        try
        {
            var categories = await _video.GetCategoriesAsync();
            var options = new List<CategoryOption> { new() { Id = null, Name = "全部分类" } };
            options.AddRange(categories.Select(item => new CategoryOption { Id = item.Id, Name = item.Name }));
            CategoryBox.ItemsSource = options;
            CategoryBox.SelectedIndex = 0;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "分类加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task ReloadAsync()
    {
        _pageIndex = 1;
        _videos.Clear();
        await LoadPageAsync();
    }

    private async Task LoadPageAsync()
    {
        try
        {
            var sort = (SortBox.SelectedItem as ComboBoxItem)?.Tag?.ToString();
            var page = await _video.GetVideosAsync(_categoryId, _keyword, sort, _pageIndex, PageSize);
            foreach (var item in page.Items)
            {
                _videos.Add(new VideoRow
                {
                    Id = item.Id,
                    Title = item.Title,
                    MetaText = $"{item.AuthorName ?? "用户"} · {item.PlayCount} 播放 · {FormatDuration(item.DurationSeconds)}"
                });
            }
            _hasMore = _videos.Count < page.TotalCount;
            LoadMoreButton.Visibility = _hasMore ? Visibility.Visible : Visibility.Collapsed;
            EmptyHint.Visibility = _videos.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "视频加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private static string FormatDuration(int seconds)
    {
        var span = TimeSpan.FromSeconds(seconds);
        return span.TotalHours >= 1 ? span.ToString(@"h\:mm\:ss") : span.ToString(@"mm\:ss");
    }

    private async Task LoadDetailAsync(Guid id)
    {
        try
        {
            _current = await _video.GetVideoAsync(id);
            DetailTitle.Text = _current.Title;
            DetailMeta.Text = $"{_current.AuthorName ?? "用户"} · {$"{_current.PlayCount} 播放 · {FormatDuration(_current.DurationSeconds)}"}";
            DetailDescription.Text = _current.Description ?? string.Empty;
            UpdateActionText();

            Placeholder.Visibility = Visibility.Collapsed;
            DetailPanel.Visibility = Visibility.Visible;
            Player.Source = new Uri(_current.VideoUrl);
            await _video.AddPlayAsync(id);
            _progressTimer.Start();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "视频加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        catch (UriFormatException)
        {
            MessageBox.Show("视频地址无效，无法播放。", "Hui", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void UpdateActionText()
    {
        if (_current is null) return;
        LikeText.Text = _current.Liked ? $"已赞 {_current.LikeCount}" : $"点赞 {_current.LikeCount}";
        FavoriteText.Text = _current.Favorited ? $"已收藏 {_current.FavoriteCount}" : $"收藏 {_current.FavoriteCount}";
    }

    private void Player_MediaOpened(object sender, RoutedEventArgs e)
    {
        // 服务端小于 5 秒按未看过处理，客户端同口径跳过续播
        var progress = _current?.ProgressSeconds;
        if (progress is >= 5)
        {
            Player.Position = TimeSpan.FromSeconds(progress.Value);
        }
        UpdateTimeText();
    }

    private void Player_MediaFailed(object sender, ExceptionRoutedEventArgs e)
    {
        TimeText.Text = "播放失败";
    }

    private void UpdateTimeText()
    {
        if (Player.NaturalDuration.HasTimeSpan)
        {
            TimeText.Text = $@"{Player.Position:hh\:mm\:ss} / {Player.NaturalDuration.TimeSpan:hh\:mm\:ss}";
        }
    }

    private async Task ReportProgressAsync()
    {
        if (_current is null || Player.Source is null || !Player.NaturalDuration.HasTimeSpan) return;
        try
        {
            await _video.SaveProgressAsync(_current.Id, Player.Position.TotalSeconds, Player.NaturalDuration.TimeSpan.TotalSeconds);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            // 进度上报失败不影响播放，只记日志
            System.Diagnostics.Trace.TraceWarning("Save video progress failed: " + error.Message);
        }
    }

    private async Task StopPlaybackAsync()
    {
        _progressTimer.Stop();
        await ReportProgressAsync();
        Player.Stop();
        Player.Source = null;
    }

    private void CategoryBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (CategoryBox.SelectedItem is not CategoryOption option) return;
        _categoryId = option.Id;
        _ = ReloadAsync();
    }

    private void SortBox_SelectionChanged(object sender, SelectionChangedEventArgs e) => _ = ReloadAsync();

    private void SearchBox_KeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == System.Windows.Input.Key.Enter) ApplySearch();
    }

    private void Search_Click(object sender, RoutedEventArgs e) => ApplySearch();

    private void ApplySearch()
    {
        var keyword = SearchBox.Text.Trim();
        _keyword = keyword.Length == 0 ? null : keyword;
        _ = ReloadAsync();
    }

    private async void VideoList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (VideoList.SelectedItem is not VideoRow row) return;
        await LoadDetailAsync(row.Id);
    }

    private async void LoadMore_Click(object sender, RoutedEventArgs e)
    {
        if (!_hasMore) return;
        _pageIndex++;
        await LoadPageAsync();
    }

    private void Play_Click(object sender, RoutedEventArgs e)
    {
        if (Player.Source is null) return;
        Player.Play();
        _progressTimer.Start();
    }

    private void Pause_Click(object sender, RoutedEventArgs e)
    {
        Player.Pause();
        UpdateTimeText();
    }

    private async void Stop_Click(object sender, RoutedEventArgs e)
    {
        _progressTimer.Stop();
        await ReportProgressAsync();
        Player.Stop();
    }

    private async void Like_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        try
        {
            var result = await _video.ToggleLikeAsync(_current.Id);
            _current.Liked = result.Active;
            _current.LikeCount = result.Count;
            UpdateActionText();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Favorite_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        try
        {
            var result = await _video.ToggleFavoriteAsync(_current.Id);
            _current.Favorited = result.Active;
            _current.FavoriteCount = result.Count;
            UpdateActionText();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
