using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Forms = System.Windows.Forms;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf;

public partial class MainWindow : Window
{
    private readonly ThemeService _theme;
    private readonly SocialApiClient _social;
    private readonly NotificationApiClient _notifications;
    private readonly AuthApiClient _auth;
    private readonly ChatApiClient _chat;
    private readonly ChatRealtimeService _chatRealtime;
    private readonly SessionService _session;
    private readonly BlogApiClient _blog;
    private readonly ForumApiClient _forum;
    private readonly SpaceApiClient _space;
    private readonly UserApiClient _users;
    private readonly VideoApiClient _video;
    private readonly PodcastApiClient _podcast;
    private readonly MeApiClient _me;
    private readonly DiskApiClient _disk;
    private readonly MallApiClient _mall;
    private readonly PlayerService _player;
    private readonly Stack<string> _history = new();
    private readonly Forms.NotifyIcon _tray = new();
    private readonly Dictionary<string, UserControl> _pageCache = new();
    private string _current = "首页";

    public MainWindow(ThemeService theme, SocialApiClient social, NotificationApiClient notifications, AuthApiClient auth, ChatApiClient chat, ChatRealtimeService chatRealtime, SessionService session, BlogApiClient blog, ForumApiClient forum, SpaceApiClient space, UserApiClient users, VideoApiClient video, PodcastApiClient podcast, MeApiClient me, DiskApiClient disk, MallApiClient mall, PlayerService player)
    {
        _theme = theme;
        _social = social;
        _notifications = notifications;
        _auth = auth;
        _chat = chat;
        _chatRealtime = chatRealtime;
        _session = session;
        _blog = blog;
        _forum = forum;
        _space = space;
        _users = users;
        _video = video;
        _podcast = podcast;
        _me = me;
        _disk = disk;
        _mall = mall;
        _player = player;
        InitializeComponent();

        PlayerBarHost.Content = new Views.PlayerBarView(_player);
        _player.VideoRequested += track =>
        {
            if (_current != "视频") Navigate("视频");
            if (GetOrCreatePage("视频") is Views.VideoView view)
            {
                _ = view.PlayFromQueueAsync(track);
            }
        };

        _tray.Text = "Hui";
        _tray.Visible = true;
        _tray.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        _tray.DoubleClick += (_, _) => Dispatcher.Invoke(() =>
        {
            Show();
            WindowState = WindowState.Normal;
            Activate();
        });
        Closing += (_, _) =>
        {
            _tray.Visible = false;
            _tray.Dispose();
        };
    }

    public bool SignOutRequestedFlag { get; private set; }

    private Views.SettingsView CreateSettingsView()
    {
        var view = new Views.SettingsView(_theme, _auth);
        view.SignOutRequested += SignOutAsync;
        return view;
    }

    private async Task SignOutAsync()
    {
        await _auth.LogoutAsync();
        await _chatRealtime.StopForSignOutAsync();
        _player.ClearQueue();
        SignOutRequestedFlag = true;
        Close();
    }

    private void NavButton_Click(object sender, RoutedEventArgs e)
    {
        var page = (sender as System.Windows.Controls.Button)?.Tag?.ToString();
        if (string.IsNullOrWhiteSpace(page) || page == _current) return;
        _history.Push(_current);
        Navigate(page);
    }

    private void BackButton_Click(object sender, RoutedEventArgs e)
    {
        if (_history.Count == 0) return;
        Navigate(_history.Pop());
    }

    private void Navigate(string page)
    {
        _current = page;
        PageTitle.Text = page;
        UpdateNavSelection(page);

        var view = GetOrCreatePage(page);
        if (view != null)
        {
            PageContent.Visibility = Visibility.Collapsed;
            PageHost.Visibility = Visibility.Visible;
            PageHost.Content = view;
        }
        else
        {
            PageHost.Visibility = Visibility.Collapsed;
            PageHost.Content = null;
            PageContent.Visibility = Visibility.Visible;
            PageContent.Text = page == "首页"
                ? "桌面壳已就绪。聊天与内容页面将按 N2/N3 阶段接入。"
                : $"{page}模块将在下一阶段接入真实 Core API。";
        }
        BackButton.IsEnabled = _history.Count > 0;
    }

    private UserControl? GetOrCreatePage(string page)
    {
        if (_pageCache.TryGetValue(page, out var cached)) return cached;
        UserControl? view = page switch
        {
            "联系人" => new Views.ContactsView(_social, _chat),
            "通知" => CreateNotificationsView(),
            "我的" => new Views.ProfileView(_auth),
            "消息" => new Views.ChatView(_chat, _chatRealtime, _session),
            "内容" => new Views.ContentView(_blog),
            "论坛" => new Views.ForumView(_forum),
            "动态" => new Views.SpaceView(_space, _users),
            "视频" => new Views.VideoView(_video, _player),
            "播客" => new Views.PodcastView(_podcast, _player),
            "收藏" => new Views.LibraryView(_me),
            "网盘" => new Views.DiskView(_disk),
            "商城" => new Views.MallView(_mall),
            "设置" => CreateSettingsView(),
            _ => null
        };
        if (view != null)
        {
            if (view is Views.ContactsView contacts)
            {
                contacts.OpenChatRequested += async sessionId =>
                {
                    Navigate("消息");
                    if (GetOrCreatePage("消息") is Views.ChatView chatView)
                    {
                        await chatView.OpenSessionByIdAsync(sessionId);
                    }
                };
            }
            _pageCache[page] = view;
        }
        return view;
    }

    private Views.NotificationsView CreateNotificationsView()
    {
        var view = new Views.NotificationsView(_notifications);
        view.OpenRequested += OpenNotificationAsync;
        return view;
    }

    private async Task OpenNotificationAsync(NotificationTarget target)
    {
        var page = target.Landing switch
        {
            NotificationLanding.Blog => "内容",
            NotificationLanding.Forum => "论坛",
            NotificationLanding.Video => "视频",
            NotificationLanding.Space => "动态",
            NotificationLanding.Contacts => "联系人",
            NotificationLanding.Chat => "消息",
            _ => null
        };
        if (page is null) return;
        if (_current != page)
        {
            _history.Push(_current);
            Navigate(page);
        }

        switch (target.Landing)
        {
            case NotificationLanding.Blog when target.ContentId is Guid postId && GetOrCreatePage("内容") is Views.ContentView blog:
                await blog.OpenPostAsync(postId);
                break;
            case NotificationLanding.Forum when target.ContentId is Guid topicId && GetOrCreatePage("论坛") is Views.ForumView forum:
                await forum.OpenTopicAsync(topicId);
                break;
            case NotificationLanding.Video when target.ContentId is Guid videoId && GetOrCreatePage("视频") is Views.VideoView video:
                await video.OpenVideoAsync(videoId);
                break;
            case NotificationLanding.Contacts when GetOrCreatePage("联系人") is Views.ContactsView contacts:
                await contacts.ShowFriendRequestsAsync();
                break;
        }
    }

    /// <summary>导航轨选中态：选中项强调淡底 + 强调色文字，其余回落中性。</summary>
    private void UpdateNavSelection(string page)
    {
        foreach (var button in new System.Windows.Controls.Button[] {
            NavHome, NavChat, NavContacts, NavNotifications, NavContent, NavForum, NavSpace, NavVideo, NavPodcast, NavLibrary, NavMall, NavDisk, NavProfile, NavSettings })
        {
            var selected = button.Tag?.ToString() == page;
            button.Background = selected ? FindResource("AccentSubtleBrush") as System.Windows.Media.Brush : null;
            button.Foreground = selected
                ? FindResource("AccentBrush") as System.Windows.Media.Brush
                : FindResource("MutedTextBrush") as System.Windows.Media.Brush;
        }
    }

    private void ThemeButton_Click(object sender, RoutedEventArgs e) => _theme.Toggle();
    private void MinButton_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void CloseButton_Click(object sender, RoutedEventArgs e) => Close();
    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed) DragMove();
    }
}
