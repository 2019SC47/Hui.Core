using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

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
    public string MetaText { get; init; } = string.Empty;
    public string AudioUrl { get; init; } = string.Empty;
}

public partial class PodcastView : UserControl
{
    private const int PageSize = 20;

    private readonly PodcastApiClient _podcast;
    private readonly ObservableCollection<PodcastRow> _podcasts = [];
    private readonly ObservableCollection<EpisodeRow> _episodes = [];
    private Guid? _categoryId;
    private string? _keyword;
    private int _pageIndex;
    private bool _hasMore;
    private PodcastDetailDto? _current;

    public PodcastView(PodcastApiClient podcast)
    {
        _podcast = podcast;
        InitializeComponent();
        PodcastList.ItemsSource = _podcasts;
        EpisodeList.ItemsSource = _episodes;
        Loaded += async (_, _) =>
        {
            await LoadCategoriesAsync();
            await ReloadAsync();
        };
        // 音频没有进度上报接口，离开页面只需停止播放释放媒体资源
        Unloaded += (_, _) =>
        {
            Player.Stop();
            Player.Source = null;
        };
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

    private async Task ReloadAsync()
    {
        _pageIndex = 1;
        _podcasts.Clear();
        await LoadPageAsync();
    }

    private async Task LoadPageAsync()
    {
        try
        {
            var page = await _podcast.GetPodcastsAsync(_categoryId, _keyword, _pageIndex, PageSize);
            foreach (var item in page.Items)
            {
                _podcasts.Add(new PodcastRow
                {
                    Id = item.Id,
                    Title = item.Title,
                    MetaText = $"{item.Author} · {item.EpisodeCount} 集 · {item.SubscribeCount} 订阅"
                });
            }
            _hasMore = _podcasts.Count < page.TotalCount;
            LoadMoreButton.Visibility = _hasMore ? Visibility.Visible : Visibility.Collapsed;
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
                    MetaText = $"{FormatDuration(episode.DurationSeconds)} · {episode.PlayCount} 播放",
                    AudioUrl = episode.AudioUrl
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

    private void CategoryBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (CategoryBox.SelectedItem is not CategoryOption option) return;
        _categoryId = option.Id;
        _ = ReloadAsync();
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

    private async void EpisodeList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (EpisodeList.SelectedItem is not EpisodeRow row) return;
        if (string.IsNullOrWhiteSpace(row.AudioUrl))
        {
            MessageBox.Show("该单集没有音频地址，无法播放。", "Hui", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }
        try
        {
            Player.Source = new Uri(row.AudioUrl);
            NowPlayingText.Text = row.Title;
            Player.Play();
            await _podcast.AddEpisodePlayAsync(row.Id);
        }
        catch (UriFormatException)
        {
            MessageBox.Show("音频地址无效，无法播放。", "Hui", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            // 播放计数失败不影响收听
            System.Diagnostics.Trace.TraceWarning("Add episode play failed: " + error.Message);
        }
    }

    private void Player_MediaOpened(object sender, RoutedEventArgs e)
    {
        if (Player.NaturalDuration.HasTimeSpan)
        {
            TimeText.Text = $@"00:00:00 / {Player.NaturalDuration.TimeSpan:hh\:mm\:ss}";
        }
    }

    private void Player_MediaFailed(object sender, ExceptionRoutedEventArgs e)
    {
        TimeText.Text = "播放失败";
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
    }

    private void Pause_Click(object sender, RoutedEventArgs e) => Player.Pause();

    private void Stop_Click(object sender, RoutedEventArgs e)
    {
        Player.Stop();
        TimeText.Text = string.Empty;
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
}
