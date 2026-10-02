using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using UserControl = System.Windows.Controls.UserControl;
using MessageBox = System.Windows.MessageBox;

namespace Hui.Wpf.Views;

public partial class ProfileView : UserControl
{
    private readonly AuthApiClient _auth;

    public ProfileView(AuthApiClient auth)
    {
        _auth = auth;
        InitializeComponent();
        Loaded += async (_, _) => await LoadProfileAsync();
    }

    private async Task LoadProfileAsync()
    {
        try
        {
            var me = await _auth.GetMeAsync();
            AccountText.Text = me.Account;
            NameText.Text = me.Name ?? "—";
            NicknameText.Text = me.Nickname ?? "—";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "账号信息加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void ChangePassword_Click(object sender, RoutedEventArgs e)
    {
        var current = CurrentPasswordBox.Password;
        var next = NewPasswordBox.Password;
        if (current.Length == 0 || next.Length < 6)
        {
            MessageBox.Show("请填写当前密码，新密码不少于 6 位。", "修改密码", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (next != ConfirmPasswordBox.Password)
        {
            MessageBox.Show("两次输入的新密码不一致。", "修改密码", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        try
        {
            await _auth.ChangePasswordAsync(current, next);
            MessageBox.Show("密码已修改。", "修改密码", MessageBoxButton.OK, MessageBoxImage.Information);
            CurrentPasswordBox.Clear();
            NewPasswordBox.Clear();
            ConfirmPasswordBox.Clear();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "修改密码失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
