using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class SpacePostRow : INotifyPropertyChanged
{
    public Guid Id { get; init; }
    public string AuthorName { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string MetaText { get; init; } = string.Empty;
    public string LikeText => Liked ? $"已赞 {LikeCount}" : $"点赞 {LikeCount}";

    public bool Liked { get; set; }
    public int LikeCount { get; set; }

    public event PropertyChangedEventHandler? PropertyChanged;

    public void NotifyLikeChanged()
    {
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(LikeText)));
    }
}

public partial class SpaceView : UserControl
{
    private const int PageSize = 20;

    private readonly SpaceApiClient _space;
    private readonly UserApiClient _users;
    private readonly ObservableCollection<SpacePostRow> _posts = [];
    private readonly Dictionary<Guid, string> _userNames = [];
    private int _pageIndex;
    private bool _hasMore;

    public SpaceView(SpaceApiClient space, UserApiClient users)
    {
        _space = space;
        _users = users;
        InitializeComponent();
        PostList.ItemsSource = _posts;
        Loaded += async (_, _) => await ReloadAsync();
    }

    private async Task ReloadAsync()
    {
        _pageIndex = 1;
        _posts.Clear();
        await LoadPageAsync();
    }

    private async Task LoadPageAsync()
    {
        try
        {
            var page = await _space.GetPostsAsync(_pageIndex, PageSize);
            await FillAuthorNamesAsync(page.Items);
            foreach (var post in page.Items)
            {
                _posts.Add(new SpacePostRow
                {
                    Id = post.Id,
                    AuthorName = _userNames.TryGetValue(post.UserId, out var name) ? name : post.UserId.ToString("N")[..6],
                    Content = post.Content,
                    MetaText = $" · {VisibilityText(post.Visibility)} · {post.CreatedAt:MM-dd HH:mm}",
                    LikeCount = post.LikeCount
                });
            }
            _hasMore = _posts.Count < page.TotalCount;
            LoadMoreButton.Visibility = _hasMore ? Visibility.Visible : Visibility.Collapsed;
            EmptyHint.Visibility = _posts.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "动态加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    /// <summary>SpacePostDto 不含作者资料，按当前页缺失的 userId 一次性批量补。</summary>
    private async Task FillAuthorNamesAsync(IEnumerable<SpacePostDto> posts)
    {
        var missing = posts.Select(post => post.UserId).Where(id => !_userNames.ContainsKey(id)).Distinct().ToList();
        if (missing.Count == 0) return;
        try
        {
            var briefs = await _users.GetUserBriefsAsync(missing);
            foreach (var brief in briefs)
            {
                _userNames[brief.Id] = string.IsNullOrWhiteSpace(brief.Nickname) ? brief.Account ?? "用户" : brief.Nickname;
            }
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            // 取不到资料时列表按 userId 短码展示，不阻断动态本身
            System.Diagnostics.Trace.TraceWarning("Load user briefs failed: " + error.Message);
        }
    }

    private static string VisibilityText(int visibility) => visibility switch
    {
        1 => "仅自己",
        2 => "好友可见",
        _ => "公开"
    };

    private async void Publish_Click(object sender, RoutedEventArgs e)
    {
        var content = ComposeBox.Text.Trim();
        if (content.Length == 0)
        {
            MessageBox.Show("请输入动态内容。", "Hui", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        try
        {
            await _space.SavePostAsync(new SaveSpacePostInput
            {
                Content = content,
                Visibility = VisibilityBox.SelectedIndex,
                Images = []
            });
            ComposeBox.Clear();
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "发表失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Like_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.Tag is not SpacePostRow row) return;
        try
        {
            var result = await _space.ToggleLikeAsync(row.Id);
            row.Liked = result.Active;
            row.LikeCount = result.Count;
            row.NotifyLikeChanged();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Delete_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.Tag is not SpacePostRow row) return;
        var confirm = MessageBox.Show("删除这条动态？删除后不可恢复。", "Hui",
            MessageBoxButton.YesNo, MessageBoxImage.Question);
        if (confirm != MessageBoxResult.Yes) return;
        try
        {
            await _space.DeletePostAsync(row.Id);
            _posts.Remove(row);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "删除失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void LoadMore_Click(object sender, RoutedEventArgs e)
    {
        if (!_hasMore) return;
        _pageIndex++;
        await LoadPageAsync();
    }
}
