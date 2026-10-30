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

public sealed class BlogCommentRow
{
    public string AuthorName { get; init; } = string.Empty;
    public string CreatedAtText { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string ReplyMark { get; init; } = string.Empty;
    public string LikeText { get; init; } = string.Empty;
}

public partial class ContentView : UserControl
{
    private const int PageSize = 20;

    private readonly BlogApiClient _blog;
    private readonly ObservableCollection<BlogPostRow> _posts = [];
    private readonly ObservableCollection<BlogCommentRow> _comments = [];
    private int _pageIndex;
    private bool _hasMore;
    private bool _searchDirty;
    private BlogPostDetailDto? _currentDetail;

    public ContentView(BlogApiClient blog)
    {
        _blog = blog;
        InitializeComponent();
        PostList.ItemsSource = _posts;
        CommentsList.ItemsSource = _comments;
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

    public Task OpenPostAsync(Guid postId) => LoadPostAsync(postId);

    private async void PostList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (PostList.SelectedItem is not BlogPostRow row) return;
        await LoadPostAsync(row.Id);
    }

    private async Task LoadPostAsync(Guid postId)
    {
        try
        {
            var detail = await _blog.GetPostAsync(postId);
            _currentDetail = detail;
            DetailPanel.Visibility = Visibility.Visible;
            DetailEmpty.Visibility = Visibility.Collapsed;
            DetailTitle.Text = detail.Title;
            DetailMeta.Text = $"{detail.AuthorName ?? "作者"} · {(detail.PublishedAt ?? detail.CreatedAt):yyyy-MM-dd HH:mm} · {detail.ViewCount} 阅读";
            // 正文当前按纯文本呈现；富文本/Markdown 渲染待 N3 媒体批次统一引入
            DetailContent.Text = detail.Content;
            UpdateActionButtons();
            await ReloadCommentsAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "内容详情加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void UpdateActionButtons()
    {
        if (_currentDetail is null) return;
        LikeText.Text = _currentDetail.Liked ? "已赞" : "点赞";
        LikeText.Text += $" {_currentDetail.LikeCount}";
        FavoriteText.Text = _currentDetail.Favorited ? "已收藏" : "收藏";
        FavoriteText.Text += $" {_currentDetail.FavoriteCount}";
        // 激活态用强调色文字，未激活回落中性
        var accent = (System.Windows.Media.Brush)FindResource("AccentBrush");
        var muted = (System.Windows.Media.Brush)FindResource("MutedTextBrush");
        LikeText.Foreground = _currentDetail.Liked ? accent : muted;
        FavoriteText.Foreground = _currentDetail.Favorited ? accent : muted;
    }

    private async void Like_Click(object sender, RoutedEventArgs e)
    {
        if (_currentDetail is null) return;
        try
        {
            var result = await _blog.ToggleLikeAsync(_currentDetail.Id);
            _currentDetail.Liked = result.Active;
            _currentDetail.LikeCount = result.Count;
            UpdateActionButtons();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Favorite_Click(object sender, RoutedEventArgs e)
    {
        if (_currentDetail is null) return;
        try
        {
            var result = await _blog.ToggleFavoriteAsync(_currentDetail.Id);
            _currentDetail.Favorited = result.Active;
            _currentDetail.FavoriteCount = result.Count;
            UpdateActionButtons();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task ReloadCommentsAsync()
    {
        if (_currentDetail is null) return;
        try
        {
            var page = await _blog.GetCommentsAsync(_currentDetail.Id, 1);
            _comments.Clear();
            foreach (var comment in page.Items)
            {
                _comments.Add(new BlogCommentRow
                {
                    AuthorName = comment.AuthorName ?? "用户",
                    CreatedAtText = comment.CreatedAt.ToString("MM-dd HH:mm"),
                    Content = comment.Content,
                    ReplyMark = comment.ReplyCount > 0 ? $"{comment.ReplyCount} 回复 · " : string.Empty,
                    LikeText = $"{comment.LikeCount} 赞"
                });
            }
            CommentsHeader.Text = $"评论（{page.TotalCount}）";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "评论加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void AddComment_Click(object sender, RoutedEventArgs e)
    {
        var content = CommentBox.Text.Trim();
        if (content.Length == 0 || _currentDetail is null) return;
        try
        {
            await _blog.AddCommentAsync(_currentDetail.Id, content);
            CommentBox.Clear();
            _currentDetail.CommentCount++;
            await ReloadCommentsAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "评论失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
