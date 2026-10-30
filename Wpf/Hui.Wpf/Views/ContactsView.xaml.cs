using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Data;

using UserControl = System.Windows.Controls.UserControl;
using MessageBox = System.Windows.MessageBox;
using MenuItem = System.Windows.Controls.MenuItem;
using ContextMenu = System.Windows.Controls.ContextMenu;

namespace Hui.Wpf.Views;

public sealed class RequestRow
{
    public Guid Id { get; init; }
    public string Account { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
    public string AccountPart { get; init; } = string.Empty;
    public string? Message { get; init; }
    public Visibility MessageVisibility => string.IsNullOrWhiteSpace(Message) ? Visibility.Collapsed : Visibility.Visible;
}

public sealed class FriendRow
{
    public Guid FriendId { get; init; }
    public string Account { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
    public string RemarkText { get; init; } = string.Empty;
    public string GroupName { get; init; } = string.Empty;
}

public sealed class SearchUserRow
{
    public Guid UserId { get; init; }
    public string Account { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
    public string AccountPart { get; init; } = string.Empty;
}

public partial class ContactsView : UserControl
{
    private readonly SocialApiClient _social;
    private readonly ChatApiClient _chat;

    /// <summary>请求主窗口切到消息页并打开指定会话。</summary>
    public event Action<Guid>? OpenChatRequested;
    private readonly List<ContactGroupDto> _groups = [];
    private readonly ObservableCollection<RequestRow> _requests = [];
    private readonly ObservableCollection<FriendRow> _friends = [];

    public ContactsView(SocialApiClient social, ChatApiClient chat)
    {
        _social = social;
        _chat = chat;
        InitializeComponent();
        RequestsList.ItemsSource = _requests;
        Loaded += async (_, _) => await ReloadAsync();
    }

    public async Task ShowFriendRequestsAsync()
    {
        await ReloadAsync();
        RequestsExpander.Visibility = Visibility.Visible;
        RequestsExpander.IsExpanded = true;
    }

    private async Task ReloadAsync()
    {
        try
        {
            var (groups, friends, received) = (
                await _social.GetGroupsAsync(),
                await _social.GetFriendsAsync(),
                await _social.GetReceivedRequestsAsync());
            _groups.Clear();
            _groups.AddRange(groups.OrderBy(group => group.Sort));

            _requests.Clear();
            foreach (var request in received.Where(item => item.Status == 0)
                         .OrderByDescending(item => item.CreatedAt))
            {
                _requests.Add(new RequestRow
                {
                    Id = request.Id,
                    Account = request.Account,
                    DisplayName = request.Nickname ?? request.Name ?? request.Account,
                    AccountPart = $"（{request.Account}）",
                    Message = request.Message
                });
            }
            RequestsExpander.Header = $"好友申请（{_requests.Count}）";
            RequestsExpander.Visibility = _requests.Count > 0 ? Visibility.Visible : Visibility.Collapsed;

            var groupNameById = _groups.ToDictionary(group => group.Id, group => group.Name);
            _friends.Clear();
            foreach (var friend in friends.OrderBy(friend => friend.Remark ?? friend.Nickname ?? friend.Name ?? friend.Account))
            {
                _friends.Add(new FriendRow
                {
                    FriendId = friend.UserId,
                    Account = friend.Account,
                    DisplayName = friend.Remark ?? friend.Nickname ?? friend.Name ?? friend.Account,
                    RemarkText = string.IsNullOrWhiteSpace(friend.Remark) ? string.Empty : $"（备注 {friend.Remark}）",
                    GroupName = friend.GroupId.HasValue && groupNameById.TryGetValue(friend.GroupId.Value, out var name)
                        ? name : "未分组"
                });
            }

            var view = new ListCollectionView(_friends)
            {
                GroupDescriptions = { new PropertyGroupDescription(nameof(FriendRow.GroupName)) }
            };
            FriendsList.ItemsSource = view;
            EmptyHint.Visibility = _friends.Count == 0 && _requests.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "联系人加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private FriendRow? SelectedFriend => FriendsList.SelectedItem as FriendRow;

    private async void AddGroup_Click(object sender, RoutedEventArgs e)
    {
        var name = NewGroupNameBox.Text.Trim();
        if (name.Length == 0)
        {
            MessageBox.Show("请填写分组名称。", "新建分组", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        try
        {
            await _social.SaveGroupAsync(name);
            NewGroupNameBox.Clear();
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "新建分组失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Refresh_Click(object sender, RoutedEventArgs e) => await ReloadAsync();

    private async void SearchBox_KeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == System.Windows.Input.Key.Enter) await SearchUsersAsync();
    }

    private async void SearchUsers_Click(object sender, RoutedEventArgs e) => await SearchUsersAsync();

    private async Task SearchUsersAsync()
    {
        var keyword = SearchBox.Text.Trim();
        if (keyword.Length == 0) return;
        try
        {
            var page = await _social.SearchUsersAsync(keyword);
            SearchExpander.Header = $"搜索结果（{page.TotalCount}）";
            SearchExpander.IsExpanded = true;
            SearchResults.ItemsSource = page.Items.Select(user => new SearchUserRow
            {
                UserId = user.UserId,
                Account = user.Account,
                DisplayName = user.Nickname ?? user.Name ?? user.Account,
                AccountPart = $"（{user.Account}）"
            }).ToList();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "搜索失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void SendRequest_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not SearchUserRow row) return;
        var message = InputWindow.Prompt("加为好友", $"向「{row.DisplayName}」发送好友申请，附言（可空）：", "");
        if (message == null) return;
        try
        {
            await _social.SendRequestAsync(row.UserId, message);
            MessageBox.Show("申请已发送。", "加为好友", MessageBoxButton.OK, MessageBoxImage.Information);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "发送申请失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void GroupHeader_Menu(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        if ((sender as FrameworkElement)?.Tag is not string groupName) return;
        var group = _groups.FirstOrDefault(item => item.Name == groupName);
        if (group == null) return;

        var menu = new ContextMenu();
        var rename = new MenuItem { Header = "重命名分组" };
        rename.Click += async (_, _) =>
        {
            var name = InputWindow.Prompt("重命名分组", $"将「{group.Name}」重命名为：", group.Name);
            if (string.IsNullOrWhiteSpace(name)) return;
            try
            {
                await _social.SaveGroupAsync(name, group.Id);
                await ReloadAsync();
            }
            catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
            {
                MessageBox.Show(error.Message, "重命名失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        };
        var delete = new MenuItem { Header = "删除分组" };
        delete.Click += async (_, _) =>
        {
            var confirm = MessageBox.Show($"确认删除分组「{group.Name}」？组内好友将回到未分组。", "删除分组",
                MessageBoxButton.YesNo, MessageBoxImage.Question);
            if (confirm != MessageBoxResult.Yes) return;
            try
            {
                await _social.DeleteGroupAsync(group.Id);
                await ReloadAsync();
            }
            catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
            {
                MessageBox.Show(error.Message, "删除分组失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        };
        menu.Items.Add(rename);
        menu.Items.Add(delete);
        menu.IsOpen = true;
    }

    private async void AcceptRequest_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not RequestRow row) return;
        try
        {
            await _social.AcceptRequestAsync(row.Id);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "同意申请失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void RejectRequest_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not RequestRow row) return;
        try
        {
            await _social.RejectRequestAsync(row.Id);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "拒绝申请失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void ChatFriend_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not FriendRow row) return;
        try
        {
            var sessionId = await _chat.CreatePrivateSessionAsync(row.FriendId);
            OpenChatRequested?.Invoke(sessionId);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "打开会话失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void RemarkFriend_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not FriendRow row) return;
        var remark = InputWindow.Prompt("设置备注", $"为「{row.DisplayName}」设置备注（留空清除）：", "");
        if (remark is null) return;
        try
        {
            await _social.UpdateFriendAsync(row.FriendId, remark, null);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "设置备注失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void DeleteFriend_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not FriendRow row) return;
        var confirm = MessageBox.Show($"确认删除好友「{row.DisplayName}」？", "删除好友",
            MessageBoxButton.YesNo, MessageBoxImage.Question);
        if (confirm != MessageBoxResult.Yes) return;
        try
        {
            await _social.DeleteFriendAsync(row.FriendId);
            await ReloadAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "删除好友失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
