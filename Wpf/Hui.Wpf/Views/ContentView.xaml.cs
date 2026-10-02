using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class BlogPostRow
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Summary { get; init; } = string.Empty;
    public string AuthorName { get; init; } = string.Empty;
    public string MetaText { get; init; } = string.Empty;
}

public partial class ContentView : UserControl
{
    private const int PageSize = 20;

    private readonly BlogApiClient _blog;
    private readonly ObservableCollection<BlogPostRow> _posts = [];
    private int _pageIndex;
    private bool _hasMore;
    private bool _searchDirty;

    public ContentView(BlogApiClient blog)
    {
        _blog = blog;
        InitializeComponent();
        PostList.ItemsSource = _posts;
        Loaded += async (_, _) =>
        {
            if (_posts.Count == 0) await ReloadAsync();
        };
    }

    private async Task ReloadAsync()
    {
        _pageIndex = 1;
        _searchDirty = false;
        await LoadPageAsync(reset: true);
    }

    private async Task LoadPageAsync(bool reset)
    {
        try
        {
            var keyword = _searchDirty ? SearchBox.Text.Trim() : null;
            var page = await _blog.GetPostsAsync(keyword, _pageIndex, PageSize);
            if (reset) _posts.Clear();
            foreach (var post in page.Items)
            {
                _posts.Add(new BlogPostRow
                {
                    Id = post.Id,
                    Title = post.Title,
                    Summary = post.Summary ?? string.Empty,
                    AuthorName = post.AuthorName ?? "作者",
                    MetaText = $" · {post.ViewCount} 阅读 · {post.CommentCount} 评论 · {post.LikeCount} 赞"
                });
            }
            _hasMore = _posts.Count < page.TotalCount;
            LoadMoreButton.Visibility = _hasMore ? Visibility.Visible : Visibility.Collapsed;
            EmptyHint.Visibility = _posts.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "内容加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void SearchBox_KeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == System.Windows.Input.Key.Enter)
        {
            _searchDirty = true;
            await ReloadAsync();
        }
    }

    private async void Search_Click(object sender, RoutedEventArgs e)
    {
        _searchDirty = true;
        await ReloadAsync();
    }

    private async void LoadMore_Click(object sender, RoutedEventArgs e)
    {
        if (!_hasMore) return;
        _pageIndex++;
        await LoadPageAsync(reset: false);
    }

    private async void PostList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (PostList.SelectedItem is not BlogPostRow row) return;
        try
        {
            var detail = await _blog.GetPostAsync(row.Id);
            DetailHeader.Visibility = Visibility.Visible;
            DetailBodyHost.Visibility = Visibility.Visible;
            DetailEmpty.Visibility = Visibility.Collapsed;
            DetailTitle.Text = detail.Title;
            DetailMeta.Text = $"{detail.AuthorName ?? "作者"} · {(detail.PublishedAt ?? detail.CreatedAt):yyyy-MM-dd HH:mm} · {detail.ViewCount} 阅读";
            // 正文当前按纯文本呈现；富文本/Markdown 渲染待 N3 媒体批次统一引入
            DetailContent.Text = detail.Content;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "内容详情加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
