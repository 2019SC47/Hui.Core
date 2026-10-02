using System.Windows;
using System.Windows.Input;

namespace Hui.Wpf;

public partial class LoginWindow : Window
{
    private readonly AuthApiClient _auth;

    public LoginWindow(AuthApiClient auth)
    {
        _auth = auth;
        InitializeComponent();
        AccountBox.Focus();
    }

    private async void LoginButton_Click(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(AccountBox.Text) || string.IsNullOrWhiteSpace(PasswordBox.Password))
        {
            ErrorText.Text = "请输入账号和密码。";
            return;
        }

        LoginButton.IsEnabled = false;
        LoginButton.Content = "登录中…";
        ErrorText.Text = string.Empty;
        try
        {
            await _auth.LoginAsync(AccountBox.Text.Trim(), PasswordBox.Password);
            DialogResult = true;
        }
        catch
        {
            ErrorText.Text = "登录失败，请检查账号、密码或服务状态。";
        }
        finally
        {
            LoginButton.IsEnabled = true;
            LoginButton.Content = "登录";
        }
    }

    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed) DragMove();
    }

    private void MinButton_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void CloseButton_Click(object sender, RoutedEventArgs e) => Close();
}
