using System.Net.Http;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public partial class SettingsView : UserControl
{
    private readonly ThemeService _theme;
    private readonly AuthApiClient _auth;

    public SettingsView(ThemeService theme, AuthApiClient auth)
    {
        _theme = theme;
        _auth = auth;
        InitializeComponent();
        Loaded += async (_, _) => await LoadAsync();
    }

    private async Task LoadAsync()
    {
        DarkToggle.IsChecked = _theme.IsDark;
        VersionText.Text = (Assembly.GetExecutingAssembly().GetName().Version?.ToString(3)) ?? "1.0.0";
        ServerText.Text = _auth.Http.BaseAddress?.ToString() ?? "—";
        try
        {
            var me = await _auth.GetMeAsync();
            AccountText.Text = me.Account;
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            AccountText.Text = "—";
        }
    }

    private void DarkToggle_Changed(object sender, RoutedEventArgs e)
    {
        // 事件在初始化赋值时也会触发；仅当与当前主题不一致才切换
        if (_theme.IsDark != (DarkToggle.IsChecked == true))
        {
            _theme.Toggle();
        }
    }
}
