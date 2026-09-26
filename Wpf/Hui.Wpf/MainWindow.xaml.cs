using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Forms = System.Windows.Forms;

namespace Hui.Wpf;

public partial class MainWindow : Window
{
    private readonly ThemeService _theme;
    private readonly Stack<string> _history = new();
    private readonly Forms.NotifyIcon _tray = new();
    private string _current = "首页";

    public MainWindow(ThemeService theme)
    {
        _theme = theme;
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
        PageContent.Text = page == "首页"
            ? "桌面壳已就绪。后续社交、聊天、内容页面直接接入这里。"
            : $"{page}模块将在下一阶段接入真实 Core API。";
        BackButton.IsEnabled = _history.Count > 0;
    }

    private void ThemeButton_Click(object sender, RoutedEventArgs e) => _theme.Toggle();
    private void MinButton_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void CloseButton_Click(object sender, RoutedEventArgs e) => Close();
    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed) DragMove();
    }
}
