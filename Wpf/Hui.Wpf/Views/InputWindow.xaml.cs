using System.Windows;

namespace Hui.Wpf;

public partial class InputWindow : Window
{
    private InputWindow(string title, string prompt, string initial)
    {
        InitializeComponent();
        Title = title;
        PromptText.Text = prompt;
        ValueBox.Text = initial;
        Loaded += (_, _) => { ValueBox.Focus(); ValueBox.SelectAll(); };
    }

    public string Value => ValueBox.Text.Trim();

    private void Confirm_Click(object sender, RoutedEventArgs e) => DialogResult = true;

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;

    private void ValueBox_KeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == System.Windows.Input.Key.Enter) DialogResult = true;
    }

    /// <summary>弹出单行输入；取消返回 null，确定返回去空白的文本（可为空串，用于清除备注）。</summary>
    public static string? Prompt(string title, string prompt, string initial = "")
    {
        var window = new InputWindow(title, prompt, initial)
        {
            Owner = System.Windows.Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        return window.ShowDialog() == true ? window.Value : null;
    }
}
