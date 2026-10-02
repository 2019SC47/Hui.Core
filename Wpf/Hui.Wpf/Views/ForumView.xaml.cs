using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class ForumTopicRow
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string MetaText { get; init; } = string.Empty;
}

public sealed class ForumReplyRow
{
    public string AuthorName { get; init; } = string.Empty;
    public string CreatedAtText { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
}

public partial class ForumView : UserControl
{
    private const int PageSize = 20;

    private readonly ForumApiClient _forum;
    private readonly ObservableCollection<ForumTopicRow> _topics = [];
    private readonly ObservableCollection<ForumReplyRow> _replies = [];
    private Guid? _boardId;
    private int _pageIndex;
    private bool _hasMore;
    private ForumTopicDetailDto? _current;

    public ForumView(ForumApiClient forum)
    {
        _forum = forum;
        InitializeComponent();
        TopicList.ItemsSource = _topics;
        ReplyList.ItemsSource = _replies;
        Loaded += async (_, _) =>
        {
            await LoadBoardsAsync();
            await ReloadTopicsAsync();
        };
    }

    private async Task LoadBoardsAsync()
    {
        try
        {
            BoardTree.ItemsSource = await _forum.GetBoardTreeAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "版块加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task ReloadTopicsAsync()
    {
        _pageIndex = 1;
        _topics.Clear();
        await LoadTopicsPageAsync();
    }

    private async Task LoadTopicsPageAsync()
    {
        try
        {
            var page = await _forum.GetTopicsAsync(_boardId, null, _pageIndex, PageSize);
            foreach (var topic in page.Items)
            {
                _topics.Add(new ForumTopicRow
                {
                    Id = topic.Id,
                    Title = topic.Title,
                    MetaText = $"{(topic.IsTop ? "[置顶] " : string.Empty)}{topic.AuthorName ?? "用户"} · {topic.ReplyCount} 回复 · {topic.ViewCount} 浏览 · {topic.CreatedAt:MM-dd HH:mm}"
                });
            }
            _hasMore = _topics.Count < page.TotalCount;
            LoadMoreButton.Visibility = _hasMore ? Visibility.Visible : Visibility.Collapsed;
            EmptyHint.Visibility = _topics.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "主题加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task LoadDetailAsync(Guid topicId)
    {
        try
        {
            _current = await _forum.GetTopicAsync(topicId);
            DetailTitle.Text = _current.Title;
            DetailMeta.Text = $"{_current.AuthorName ?? "用户"} · {$"{_current.ViewCount} 浏览 · {_current.ReplyCount} 回复 · {_current.CreatedAt:yyyy-MM-dd HH:mm}"}";
            DetailContent.Text = _current.Content;
            UpdateActionButtons();
            UpdateReplyAvailability();

            Placeholder.Visibility = Visibility.Collapsed;
            DetailPanel.Visibility = Visibility.Visible;
            await LoadRepliesAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "主题加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task LoadRepliesAsync()
    {
        if (_current is null) return;
        try
        {
            var page = await _forum.GetRepliesAsync(_current.Id, 1, PageSize);
            _replies.Clear();
            foreach (var reply in page.Items)
            {
                _replies.Add(new ForumReplyRow
                {
                    AuthorName = reply.AuthorName ?? "用户",
                    CreatedAtText = $" · {reply.CreatedAt:MM-dd HH:mm}",
                    Content = reply.Content
                });
            }
            RepliesHeader.Text = $"回复（{page.TotalCount}）";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "回复加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void UpdateActionButtons()
    {
        if (_current is null) return;
        LikeText.Text = _current.Liked ? $"已赞 {_current.LikeCount}" : $"点赞 {_current.LikeCount}";
        FavoriteText.Text = _current.Favorited ? $"已收藏 {_current.FavoriteCount}" : $"收藏 {_current.FavoriteCount}";
    }

    private void UpdateReplyAvailability()
    {
        // 状态 3=已关闭：仍可查看，但禁止继续回复
        var closed = _current?.Status == 3;
        ReplyBox.IsEnabled = !closed;
        SendReplyButton.IsEnabled = !closed;
        ClosedHint.Visibility = closed ? Visibility.Visible : Visibility.Collapsed;
    }

    private async void BoardTree_SelectedItemChanged(object sender, RoutedPropertyChangedEventArgs<object> e)
    {
        if (e.NewValue is not ForumBoardTreeDto board) return;
        _boardId = board.Id;
        await ReloadTopicsAsync();
    }

    private async void AllBoards_Click(object sender, RoutedEventArgs e)
    {
        ClearTreeSelection();
        _boardId = null;
        await ReloadTopicsAsync();
    }

    private void ClearTreeSelection()
    {
        foreach (var item in BoardTree.Items)
        {
            if (BoardTree.ItemContainerGenerator.ContainerFromItem(item) is TreeViewItem node)
            {
                ClearNodeSelection(node);
            }
        }
    }

    private static void ClearNodeSelection(TreeViewItem node)
    {
        node.IsSelected = false;
        foreach (var child in node.Items)
        {
            if (node.ItemContainerGenerator.ContainerFromItem(child) is TreeViewItem childNode)
            {
                ClearNodeSelection(childNode);
            }
        }
    }

    private async void TopicList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (TopicList.SelectedItem is not ForumTopicRow row) return;
        await LoadDetailAsync(row.Id);
    }

    private async void LoadMore_Click(object sender, RoutedEventArgs e)
    {
        if (!_hasMore) return;
        _pageIndex++;
        await LoadTopicsPageAsync();
    }

    private async void Like_Click(object sender, RoutedEventArgs e)
    {
        if (_current is null) return;
        try
        {
            var result = await _forum.ToggleLikeAsync(_current.Id);
            _current.Liked = result.Active;
            _current.LikeCount = result.Count;
            UpdateActionButtons();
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
            var result = await _forum.ToggleFavoriteAsync(_current.Id);
            _current.Favorited = result.Active;
            _current.FavoriteCount = result.Count;
            UpdateActionButtons();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "操作失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void SendReply_Click(object sender, RoutedEventArgs e)
    {
        var content = ReplyBox.Text.Trim();
        if (content.Length == 0 || _current is null) return;
        try
        {
            await _forum.AddReplyAsync(_current.Id, content);
            ReplyBox.Clear();
            _current.ReplyCount++;
            await LoadRepliesAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "回复失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
