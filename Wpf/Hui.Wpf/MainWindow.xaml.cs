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
    private readonly Stack<string> _history = new();
    private readonly Forms.NotifyIcon _tray = new();
    private readonly Dictionary<string, UserControl> _pageCache = new();
    private string _current = "首页";

    public MainWindow(ThemeService theme, SocialApiClient social, NotificationApiClient notifications, AuthApiClient auth, ChatApiClient chat, ChatRealtimeService chatRealtime)
    {
        _theme = theme;
        _social = social;
        _notifications = notifications;
        _auth = auth;
        _chat = chat;
        _chatRealtime = chatRealtime;
        InitializeComponent();

        _tray.Text = "Hui";
        _tray.Visible = true;
        _tray.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        _tray.DoubleClick += (_, _) => Dispatcher.Invoke(() =>
        {
            Show();
            WindowState = WindowState.Normal;
            Activate();
        });
        Closing += (_, _) => _tray.Visible = false;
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
            "联系人" => new Views.ContactsView(_social),
            "通知" => new Views.NotificationsView(_notifications),
            "我的" => new Views.ProfileView(_auth),
            "消息" => new Views.ChatView(_chat, _chatRealtime, new SessionService()),
            _ => null
        };
        if (view != null) _pageCache[page] = view;
        return view;
    }

    private void ThemeButton_Click(object sender, RoutedEventArgs e) => _theme.Toggle();
    private void MinButton_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void CloseButton_Click(object sender, RoutedEventArgs e) => Close();
    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed) DragMove();
    }
}
