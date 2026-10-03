using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class PodcastRow
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string MetaText { get; init; } = string.Empty;
}

public sealed class EpisodeRow
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string AudioUrl { get; init; } = string.Empty;
    public int DurationSeconds { get; init; }
    public short Status { get; init; }
    public int Sort { get; init; }
    public string MetaText { get; init; } = string.Empty;
}

public partial class PodcastView : UserControl
{
    private const int PageSize = 20;
    private const string StatusPublishedText = " · 已发布";

    private readonly PodcastApiClient _podcast;
    private readonly PlayerService _player;
    private readonly ObservableCollection<PodcastRow> _podcasts = [];
    private readonly ObservableCollection<EpisodeRow> _episodes = [];
    private readonly DispatcherTimer _ticker;
    private Guid? _categoryId;
    private string? _keyword;
    private int _pageIndex;
    private int _subPageIndex;
    private bool _hasMore;
    private bool _subHasMore;
    private bool _subscriptionsMode;
    private PodcastDetailDto? _current;

    public PodcastView(PodcastApiClient podcast, PlayerService player)
    {
        _podcast = podcast;
        _player = player;
        InitializeComponent();
        PodcastList.ItemsSource = _podcasts;
        EpisodeList.ItemsSource = _episodes;
        _ticker = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
        _ticker.Tick += (_, _) => RefreshPlaying();
        Loaded += async (_, _) =>
        {
            await LoadCategoriesAsync();
            await ReloadAsync();
            _ticker.Start();
        };
        // 音频在共享服务里继续播，离页只停刷新计时器
        Unloaded += (_, _) => _ticker.Stop();
    }

    private async Task LoadCategoriesAsync()
    {
        try
        {
            var categories = await _podcast.GetCategoriesAsync();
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

    private void ShowMode(bool subscriptions)
    {
        _subscriptionsMode = subscriptions;
        CategoryBox.Visibility = subscriptions ? Visibility.Collapsed : Visibility.Visible;
        SearchStack.Visibility = subscriptions ? Visibility.Collapsed : Visibility.Visible;
        SubscriptionsButton.Visibility = subscriptions ? Visibility.Collapsed : Visibility.Visible;
        BackToAllButton.Visibility = subscriptions ? Visibility.Visible : Visibility.Collapsed;
        EmptyHint.Text = subscriptions ? "暂无订阅" : "暂无播客";
    }

    private async Task ReloadAsync()
    {
        _pageIndex = 1;
        _subPageIndex = 1;
        _podcasts.Clear();
        await LoadPageAsync();
    }

    private async Task LoadPageAsync()
    {
        try
        {
            PagedResult<PodcastDto> page;
            if (_subscriptionsMode)
            {
                page = await _podcast.GetSubscriptionsAsync(_subPageIndex, PageSize);
                _subHasMore = _podcasts.Count + page.Items.Count < page.TotalCount;
            }
            else
            {
                page = await _podcast.GetPodcastsAsync(_categoryId, _keyword, _pageIndex, PageSize);
                _hasMore = _podcasts.Count + page.Items.Count < page.TotalCount;
            }
            foreach (var item in page.Items)
            {
                _podcasts.Add(new PodcastRow
                {
                    Id = item.Id,
                    Title = item.Title,
                    MetaText = $"{item.Author} · {item.EpisodeCount} 集 · {item.SubscribeCount} 订阅"
                });
            }
            LoadMoreButton.Visibility = (_subscriptionsMode ? _subHasMore : _hasMore)
                ? Visibility.Visible
                : Visibility.Collapsed;
            EmptyHint.Visibility = _podcasts.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "播客加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task LoadDetailAsync(Guid id)
    {
        try
        {
            _current = await _podcast.GetPodcastAsync(id);
            DetailTitle.Text = _current.Title;
            DetailMeta.Text = $"{_current.Author} · {$"{_current.EpisodeCount} 集 · {_current.SubscribeCount} 订阅"}";
            DetailDescription.Text = _current.Description ?? string.Empty;
            UpdateSubscribeText();

            Placeholder.Visibility = Visibility.Collapsed;
            DetailPanel.Visibility = Visibility.Visible;
            await LoadEpisodesAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "播客加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task LoadEpisodesAsync()
    {
        if (_current is null) return;
        try
        {
            var page = await _podcast.GetEpisodesAsync(_current.Id, 1);
            _episodes.Clear();
            foreach (var episode in page.Items)
            {
                _episodes.Add(new EpisodeRow
                {
                    Id = episode.Id,
                    Title = episode.Title,
                    Description = episode.Description,
                    AudioUrl = episode.AudioUrl,
                    DurationSeconds = episode.DurationSeconds,
                    Status = episode.Status,
                    Sort = episode.Sort,
                    MetaText = $"{FormatDuration(episode.DurationSeconds)} · {episode.PlayCount} 播放"
                        + (episode.Status == 1 ? StatusPublishedText : episode.Status == 0 ? " · 草稿" : " · 隐藏")
                });
            }
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "单集加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void UpdateSubscribeText()
    {
        if (_current is null) return;
        SubscribeText.Text = _current.Subscribed ? $"已订阅 {_current.SubscribeCount}" : $"订阅 {_current.SubscribeCount}";
    }

    private static string FormatDuration(int seconds)
    {
        var span = TimeSpan.FromSeconds(seconds);
        return span.TotalHours >= 1 ? span.ToString(@"h\:mm\:ss") : span.ToString(@"mm\:ss");
    }

    private static string Format(TimeSpan value) =>
        value.TotalHours >= 1 ? value.ToString(@"h\:mm\:ss") : value.ToString(@"mm\:ss");

    private void RefreshPlaying()
    {
        var track = _player.Current;
        if (track is null || track.Kind != PlaybackKind.Podcast) return;
        NowPlayingText.Text = track.Title;
        var duration = _player.Duration;
        TimeText.Text = duration > TimeSpan.Zero ? $"{Format(_player.Position)} / {Format(duration)}" : string.Empty;
    }

    private PlaybackTrack ToTrack(EpisodeRow row) => new()
    {
        Id = row.Id,
        Title = row.Title,
        SubTitle = _current?.Title ?? string.Empty,
        SourceUrl = row.AudioUrl,
        Kind = PlaybackKind.Podcast,
        DurationSeconds = row.DurationSeconds
    };

    private void CategoryBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (CategoryBox.SelectedItem is not CategoryOption option) return;
        _categoryId = option.Id;
        if (!_subscriptionsMode) _ = ReloadAsync();
    }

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

    private async void PodcastList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (PodcastList.SelectedItem is not PodcastRow row) return;
        await LoadDetailAsync(row.Id);
    }

    private void PlayEpisode_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is not EpisodeRow row) return;
        if (string.IsNullOrWhiteSpace(row.AudioUrl))
        {
            MessageBox.Show("该单集没有音频地址，无法播放。", "Hui", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }
        _player.PlayAt(_player.Enqueue(ToTrack(row)));
        NowPlayingText.Text = row.Title;
        _ = CountPlayAsync(row.Id);
    }

    private async Task CountPlayAsync(Guid episodeId)
    {
        try
        {
            await _podcast.AddEpisodePlayAsync(episodeId);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            // 播放计数失败不影响收听
            System.Diagnostics.Trace.TraceWarning("Add episode play failed: " + error.Message);
        }
    }

    private async void AddEpisode_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        var input = PodcastEpisodeEditWindow.Edit(_current.Id, _current.Title, null);
        if (input is null) return;
        try
        {
            await _podcast.SaveEpisodeAsync(_current.Id, input);
            await LoadEpisodesAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "保存失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void EditEpisode_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        if ((sender as System.Windows.Controls.Button)?.DataContext is not EpisodeRow row) return;
        var existing = new SavePodcastEpisodeInput
        {
            Id = row.Id,
            Title = row.Title,
            Description = row.Description,
            AudioUrl = row.AudioUrl,
            DurationSeconds = row.DurationSeconds,
            Sort = row.Sort,
            Status = row.Status
        };
        var input = PodcastEpisodeEditWindow.Edit(_current.Id, _current.Title, existing);
        if (input is null) return;
        try
        {
            await _podcast.SaveEpisodeAsync(_current.Id, input);
            await LoadEpisodesAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "保存失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void DeleteEpisode_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        if ((sender as System.Windows.Controls.Button)?.DataContext is not EpisodeRow row) return;
        if (MessageBox.Show($"将删除单集「{row.Title}」，此操作不可恢复。", "删除单集",
                MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        try
        {
            await _podcast.DeleteEpisodeAsync(_current.Id, row.Id);
            await LoadEpisodesAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "删除失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void EnqueueAll_Click(object sender, RoutedEventArgs e)
    {
        if (_episodes.Count == 0) return;
        _player.EnqueueRange(_episodes.Select(ToTrack));
    }

    private async void LoadMore_Click(object sender, RoutedEventArgs e)
    {
        if (_subscriptionsMode)
        {
            if (!_subHasMore) return;
            _subPageIndex++;
        }
        else
        {
            if (!_hasMore) return;
            _pageIndex++;
        }
        await LoadPageAsync();
    }

    private async void Play_Click(object sender, RoutedEventArgs e) => _player.Resume();

    private void Pause_Click(object sender, RoutedEventArgs e) => _player.Pause();

    private void Stop_Click(object sender, RoutedEventArgs e)
    {
        _player.Stop();
        TimeText.Text = string.Empty;
        NowPlayingText.Text = "未选择单集";
    }

    private async void Subscribe_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        try
        {
            var result = await _podcast.ToggleSubscribeAsync(_current.Id);
            _current.Subscribed = result.Active;
            _current.SubscribeCount = result.Count;
            UpdateSubscribeText();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void ShowSubscriptions_Click(object sender, RoutedEventArgs e)
    {
        ShowMode(true);
        await ReloadAsync();
    }

    private async void BackToAll_Click(object sender, RoutedEventArgs e)
    {
        ShowMode(false);
        await ReloadAsync();
    }
}
