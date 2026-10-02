using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;

using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public partial class PlayerBarView : UserControl
{
    private readonly PlayerService _player;
    private readonly DispatcherTimer _timer;
    private bool _dragging;

    public PlayerBarView(PlayerService player)
    {
        _player = player;
        InitializeComponent();
        QueueList.ItemsSource = _player.Queue;
        _player.StateChanged += Refresh;
        _timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
        _timer.Tick += (_, _) => RefreshProgress();
        _timer.Start();
        Refresh();
    }

    private void Refresh()
    {
        var track = _player.Current;
        TitleText.Text = track is null ? "未在播放" : $"{track.Title} · {track.SubTitle}";
        PlayButton.Content = _player.IsPlaying ? "\uE769" : "\uE768";
        ModeButton.Content = _player.Mode switch
        {
            PlayMode.Loop => "单曲循环",
            PlayMode.Shuffle => "随机播放",
            _ => "顺序播放"
        };
        RefreshProgress();
    }

    private void RefreshProgress()
    {
        var duration = _player.Duration;
        var position = _player.Position;
        if (_dragging) return;
        TimeText.Text = duration > TimeSpan.Zero ? $"{Format(position)} / {Format(duration)}" : string.Empty;
        if (duration <= TimeSpan.Zero) return;
        SeekBar.Maximum = duration.TotalSeconds;
        SeekBar.Value = position.TotalSeconds;
    }

    private static string Format(TimeSpan value) =>
        value.TotalHours >= 1 ? value.ToString(@"h\:mm\:ss") : value.ToString(@"mm\:ss");

    private void Play_Click(object sender, RoutedEventArgs e) => _player.TogglePlay();

    private void Prev_Click(object sender, RoutedEventArgs e) => _player.Prev();

    private void Next_Click(object sender, RoutedEventArgs e) => _player.Next();

    private void Mode_Click(object sender, RoutedEventArgs e)
    {
        _player.SetMode(_player.Mode switch
        {
            PlayMode.Sequence => PlayMode.Loop,
            PlayMode.Loop => PlayMode.Shuffle,
            _ => PlayMode.Sequence
        });
    }

    private void VolumeBar_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e) =>
        _player.Volume = VolumeBar.Value / 100;

    private void SeekBar_PreviewMouseDown(object sender, System.Windows.Input.MouseButtonEventArgs e) => _dragging = true;

    private void SeekBar_PreviewMouseUp(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        if (!_dragging) return;
        _dragging = false;
        _player.Seek(TimeSpan.FromSeconds(SeekBar.Value));
    }

    private void SeekBar_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
    {
        if (_dragging) TimeText.Text = Format(TimeSpan.FromSeconds(SeekBar.Value));
    }

    private void Queue_Click(object sender, RoutedEventArgs e)
    {
        QueuePanel.Visibility = QueuePanel.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;
        if (QueuePanel.Visibility != Visibility.Visible || _player.CurrentIndex < 0) return;
        QueueList.SelectedIndex = _player.CurrentIndex;
        QueueList.ScrollIntoView(QueueList.SelectedItem);
    }

    private void QueueList_MouseDoubleClick(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        if (QueueList.SelectedIndex >= 0) _player.PlayAt(QueueList.SelectedIndex);
    }

    private void Remove_Click(object sender, RoutedEventArgs e)
    {
        if (QueueList.SelectedIndex >= 0) _player.RemoveAt(QueueList.SelectedIndex);
    }

    private void Clear_Click(object sender, RoutedEventArgs e) => _player.ClearQueue();
}
