using System.Windows;

using Application = System.Windows.Application;
using MessageBox = System.Windows.MessageBox;
using Window = System.Windows.Window;

namespace Hui.Wpf.Views;

public partial class TopicEditWindow : Window
{
    private TopicEditWindow(string boardName, string? title, string? content)
    {
        InitializeComponent();
        BoardHint.Text = title is null ? $"发布到版块：{boardName}" : $"编辑版块「{boardName}」下的主题";
        TitleBox.Text = title ?? string.Empty;
        ContentBox.Text = content ?? string.Empty;
        Loaded += (_, _) => TitleBox.Focus();
    }

    public string TopicTitle => TitleBox.Text.Trim();
    public string TopicContent => ContentBox.Text.Trim();

    private void Confirm_Click(object sender, RoutedEventArgs e)
    {
        if (TopicTitle.Length == 0)
        {
            MessageBox.Show("请填写标题。", "Hui", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (TopicContent.Length == 0)
        {
            MessageBox.Show("请填写正文。", "Hui", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        DialogResult = true;
    }

    /// <summary>在当前版块下新建主题；title/content 传入时为编辑回填。取消返回 null。</summary>
    public static (string Title, string Content)? Create(string boardName, string? title = null, string? content = null)
    {
        var window = new TopicEditWindow(boardName, title, content)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        return window.ShowDialog() == true ? (window.TopicTitle, window.TopicContent) : null;
    }
}
