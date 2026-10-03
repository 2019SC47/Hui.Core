using System.Windows;
using System.Windows.Controls;

using Application = System.Windows.Application;
using ComboBox = System.Windows.Controls.ComboBox;
using MessageBox = System.Windows.MessageBox;
using Window = System.Windows.Window;

namespace Hui.Wpf.Views;

public partial class PodcastEpisodeEditWindow : Window
{
    private static readonly (string Name, short Value)[] StatusOptions =
    [
        ("草稿", 0),
        ("已发布", 1),
        ("隐藏", 2)
    ];

    private SavePodcastEpisodeInput? _result;

    private readonly Guid? _existingId;

    private PodcastEpisodeEditWindow(Guid podcastId, string podcastTitle, SavePodcastEpisodeInput? existing)
    {
        _existingId = existing?.Id;
        InitializeComponent();
        Hint.Text = existing is null
            ? $"在「{podcastTitle}」下新增单集"
            : $"编辑「{podcastTitle}」的单集";
        Title = existing is null ? "新增单集" : "编辑单集";
        TitleBox.Text = existing?.Title ?? string.Empty;
        AudioBox.Text = existing?.AudioUrl ?? string.Empty;
        DescriptionBox.Text = existing?.Description ?? string.Empty;
        DurationBox.Text = existing is null ? string.Empty : FormatDuration(existing.DurationSeconds);
        SortBox.Text = existing is null ? "0" : existing.Sort.ToString();
        StatusBox.ItemsSource = StatusOptions;
        StatusBox.SelectedValue = existing?.Status ?? (short)0;
        Loaded += (_, _) => TitleBox.Focus();
    }

    public SavePodcastEpisodeInput? Result => _result;

    private void Confirm_Click(object sender, RoutedEventArgs e)
    {
        var title = TitleBox.Text.Trim();
        if (title.Length == 0)
        {
            MessageBox.Show("请填写单集标题。", "Hui", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        var audio = AudioBox.Text.Trim();
        if (audio.Length == 0)
        {
            MessageBox.Show("请填写音频地址。", "Hui", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (!TryParseDuration(DurationBox.Text.Trim(), out var durationSeconds))
        {
            MessageBox.Show("时长格式不正确，请填写 mm:ss 或纯秒数。", "Hui", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (!int.TryParse(SortBox.Text.Trim(), out var sort)) sort = 0;
        _result = new SavePodcastEpisodeInput
        {
            Id = _existingId,
            Title = title,
            Description = string.IsNullOrWhiteSpace(DescriptionBox.Text) ? null : DescriptionBox.Text.Trim(),
            AudioUrl = audio,
            DurationSeconds = durationSeconds,
            Sort = sort,
            Status = StatusBox.SelectedValue is short status ? status : (short)0
        };
        DialogResult = true;
    }

    private static bool TryParseDuration(string text, out int seconds)
    {
        seconds = 0;
        if (text.Length == 0) return true;
        if (int.TryParse(text, out var plain))
        {
            seconds = plain;
            return plain >= 0;
        }
        if (TimeSpan.TryParseExact(text, @"mm\:ss", null, out var span))
        {
            seconds = (int)span.TotalSeconds;
            return true;
        }
        if (TimeSpan.TryParseExact(text, @"h\:mm\:ss", null, out var longSpan))
        {
            seconds = (int)longSpan.TotalSeconds;
            return true;
        }
        return false;
    }

    private static string FormatDuration(int seconds)
    {
        var span = TimeSpan.FromSeconds(seconds);
        return span.TotalHours >= 1 ? span.ToString(@"h\:mm\:ss") : span.ToString(@"mm\:ss");
    }

    /// <summary>新增或编辑单集；existing 传单集当前值，取消返回 null。</summary>
    public static SavePodcastEpisodeInput? Edit(Guid podcastId, string podcastTitle, SavePodcastEpisodeInput? existing)
    {
        var window = new PodcastEpisodeEditWindow(podcastId, podcastTitle, existing)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        if (window.ShowDialog() == true)
        {
            return window.Result;
        }
        return null;
    }
}
