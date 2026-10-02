using System.Collections.ObjectModel;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace Hui.Wpf;

public enum PlaybackKind
{
    Video,
    Podcast
}

public enum PlayMode
{
    Sequence,
    Loop,
    Shuffle
}

public sealed class PlaybackTrack
{
    public Guid Id { get; init; }

    public string Title { get; init; } = string.Empty;

    public string SubTitle { get; init; } = string.Empty;

    public string SourceUrl { get; init; } = string.Empty;

    public PlaybackKind Kind { get; init; }

    public int DurationSeconds { get; init; }

    [JsonIgnore]
    public string KindText => Kind == PlaybackKind.Video ? "视频" : "播客";
}

public sealed class PlayerSnapshot
{
    public List<PlaybackTrack> Queue { get; set; } = [];

    public int CurrentIndex { get; set; } = -1;

    public double PositionSeconds { get; set; }

    public PlayMode Mode { get; set; }

    public double Volume { get; set; } = 0.8;
}

/// <summary>
/// 跨页播放队列：播客由服务内 MediaPlayer 承载，视频委托给视频页 MediaElement。
/// </summary>
public sealed class PlayerService : IDisposable
{
    public const int MaxQueue = 100;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly string StatePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Hui", "player-queue.json");

    private readonly MediaPlayer _audio = new();
    private readonly Random _random = new();
    private readonly DispatcherTimer _saveTimer;

    private int _currentIndex = -1;
    private PlayMode _mode = PlayMode.Sequence;
    private double _pendingSeekSeconds;
    private bool _audioOpened;
    private bool _isPlaying;
    private MediaElement? _videoHost;
    private TimeSpan _videoPosition;
    private TimeSpan _videoDuration;

    public ObservableCollection<PlaybackTrack> Queue { get; } = [];

    public event Action? StateChanged;

    public event Action<PlaybackTrack>? VideoRequested;

    public PlayerService()
    {
        _audio.Volume = 0.8;
        _audio.MediaOpened += (_, _) =>
        {
            _audioOpened = true;
            if (_pendingSeekSeconds > 0)
            {
                _audio.Position = TimeSpan.FromSeconds(_pendingSeekSeconds);
                _pendingSeekSeconds = 0;
            }
            StateChanged?.Invoke();
        };
        _audio.MediaEnded += (_, _) => Advance();
        _saveTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(3) };
        _saveTimer.Tick += (_, _) => SaveState();
        LoadState();
    }

    public PlaybackTrack? Current => _currentIndex >= 0 && _currentIndex < Queue.Count ? Queue[_currentIndex] : null;

    public int CurrentIndex => _currentIndex;

    public PlayMode Mode => _mode;

    public bool IsPlaying => _isPlaying;

    public double Volume
    {
        get => _audio.Volume;
        set
        {
            _audio.Volume = value;
            if (_videoHost != null) _videoHost.Volume = value;
        }
    }

    public TimeSpan Position => Current?.Kind == PlaybackKind.Video
        ? _videoPosition
        : _audioOpened ? _audio.Position : TimeSpan.Zero;

    public TimeSpan Duration => Current?.Kind == PlaybackKind.Video
        ? _videoDuration
        : _audio.NaturalDuration.HasTimeSpan ? _audio.NaturalDuration.TimeSpan : TimeSpan.Zero;

    public int Enqueue(PlaybackTrack track)
    {
        var existing = IndexOf(track.Id, track.Kind);
        if (existing >= 0) return existing;
        if (Queue.Count >= MaxQueue) return -1;
        Queue.Add(track);
        SaveState();
        return Queue.Count - 1;
    }

    public void EnqueueRange(IEnumerable<PlaybackTrack> tracks)
    {
        foreach (var track in tracks)
        {
            if (IndexOf(track.Id, track.Kind) >= 0 || Queue.Count >= MaxQueue) continue;
            Queue.Add(track);
        }
        SaveState();
    }

    public void RemoveAt(int index)
    {
        if (index < 0 || index >= Queue.Count) return;
        var removingCurrent = index == _currentIndex;
        Queue.RemoveAt(index);
        if (removingCurrent || Queue.Count == 0)
        {
            _currentIndex = -1;
            Stop();
            return;
        }
        if (index < _currentIndex) _currentIndex--;
        SaveState();
        StateChanged?.Invoke();
    }

    public void ClearQueue()
    {
        Queue.Clear();
        _currentIndex = -1;
        Stop();
        StateChanged?.Invoke();
    }

    public void PlayAt(int index)
    {
        if (index < 0 || index >= Queue.Count) return;
        var track = Queue[index];
        _currentIndex = index;
        _pendingSeekSeconds = 0;
        _videoPosition = TimeSpan.Zero;
        _videoDuration = TimeSpan.Zero;

        if (track.Kind == PlaybackKind.Podcast)
        {
            StopVideoHost();
            if (!OpenAudio(track)) return;
            _audio.Play();
        }
        else
        {
            StopAudio();
            if (_videoHost is null)
            {
                // 视频必须有宿主画面，队列里轮到视频时请主窗口切到视频页
                _isPlaying = true;
                VideoRequested?.Invoke(track);
                StateChanged?.Invoke();
                return;
            }
            if (!Uri.TryCreate(track.SourceUrl, UriKind.Absolute, out var uri)) return;
            _videoHost.Source = uri;
            _videoHost.Play();
        }

        _isPlaying = true;
        _saveTimer.Start();
        StateChanged?.Invoke();
        SaveState();
    }

    public void Resume()
    {
        var track = Current;
        if (track is null) return;
        if (track.Kind == PlaybackKind.Podcast)
        {
            if (!_audioOpened && !OpenAudio(track)) return;
            _audio.Play();
        }
        else
        {
            if (_videoHost is null)
            {
                _isPlaying = true;
                VideoRequested?.Invoke(track);
                StateChanged?.Invoke();
                return;
            }
            if (_videoHost.Source is null && Uri.TryCreate(track.SourceUrl, UriKind.Absolute, out var uri))
            {
                _videoHost.Source = uri;
            }
            _videoHost.Play();
        }
        _isPlaying = true;
        _saveTimer.Start();
        StateChanged?.Invoke();
    }

    public void Pause()
    {
        if (Current?.Kind == PlaybackKind.Video) _videoHost?.Pause();
        else if (_audioOpened) _audio.Pause();
        _isPlaying = false;
        SaveState();
        StateChanged?.Invoke();
    }

    public void Stop()
    {
        StopAudio();
        StopVideoHost();
        _videoPosition = TimeSpan.Zero;
        _isPlaying = false;
        _saveTimer.Stop();
        SaveState();
        StateChanged?.Invoke();
    }

    public void TogglePlay()
    {
        if (_isPlaying) Pause();
        else Resume();
    }

    public void Seek(TimeSpan position)
    {
        if (Current?.Kind == PlaybackKind.Video)
        {
            if (_videoHost != null) _videoHost.Position = position;
            _videoPosition = position;
        }
        else if (_audioOpened)
        {
            _audio.Position = position;
        }
    }

    public void SetMode(PlayMode mode)
    {
        _mode = mode;
        SaveState();
        StateChanged?.Invoke();
    }

    public void Next() => Step(1);

    public void Prev() => Step(-1);

    public void Advance()
    {
        if (Queue.Count == 0) return;
        if (_mode == PlayMode.Loop)
        {
            Seek(TimeSpan.Zero);
            Resume();
            return;
        }
        Step(1);
    }

    public void AttachVideo(MediaElement host)
    {
        _videoHost = host;
        host.Volume = _audio.Volume;
        var track = Current;
        if (track?.Kind != PlaybackKind.Video) return;
        if (!Uri.TryCreate(track.SourceUrl, UriKind.Absolute, out var uri)) return;
        host.Source = uri;
        if (_isPlaying) host.Play();
    }

    public void DetachVideo()
    {
        if (_videoHost != null)
        {
            _videoHost.Stop();
            _videoHost.Source = null;
        }
        _videoHost = null;
        if (Current?.Kind == PlaybackKind.Video) _isPlaying = false;
        SaveState();
        StateChanged?.Invoke();
    }

    public void NotifyVideoState(TimeSpan position, TimeSpan duration)
    {
        _videoPosition = position;
        _videoDuration = duration;
    }

    public void SetPendingSeekSeconds(double seconds) => _pendingSeekSeconds = seconds;

    public double ConsumePendingSeekSeconds()
    {
        var value = _pendingSeekSeconds;
        _pendingSeekSeconds = 0;
        return value;
    }

    public void Dispose()
    {
        _saveTimer.Stop();
        SaveState();
        _audio.Close();
    }

    private void Step(int delta)
    {
        if (Queue.Count == 0) return;
        var index = _mode == PlayMode.Shuffle && Queue.Count > 1
            ? RandomIndex(_currentIndex)
            : _currentIndex < 0 ? 0 : (_currentIndex + delta + Queue.Count) % Queue.Count;
        PlayAt(index);
    }

    private int RandomIndex(int exclude)
    {
        for (var attempt = 0; attempt < 8; attempt++)
        {
            var candidate = _random.Next(Queue.Count);
            if (candidate != exclude) return candidate;
        }
        return _random.Next(Queue.Count);
    }

    private int IndexOf(Guid id, PlaybackKind kind)
    {
        for (var i = 0; i < Queue.Count; i++)
        {
            if (Queue[i].Id == id && Queue[i].Kind == kind) return i;
        }
        return -1;
    }

    private bool OpenAudio(PlaybackTrack track)
    {
        if (!Uri.TryCreate(track.SourceUrl, UriKind.Absolute, out var uri)) return false;
        _audioOpened = false;
        _audio.Open(uri);
        return true;
    }

    private void StopAudio()
    {
        _audio.Stop();
        _audio.Close();
        _audioOpened = false;
    }

    private void StopVideoHost()
    {
        if (_videoHost is null) return;
        _videoHost.Stop();
        _videoHost.Source = null;
    }

    private void LoadState()
    {
        if (!File.Exists(StatePath)) return;
        try
        {
            var snapshot = JsonSerializer.Deserialize<PlayerSnapshot>(File.ReadAllText(StatePath), JsonOptions);
            if (snapshot is null) return;
            foreach (var track in snapshot.Queue.Take(MaxQueue)) Queue.Add(track);
            _mode = snapshot.Mode;
            if (snapshot.Volume is > 0 and <= 1) _audio.Volume = snapshot.Volume;
            if (snapshot.CurrentIndex < 0 || snapshot.CurrentIndex >= Queue.Count) return;
            _currentIndex = snapshot.CurrentIndex;
            // 与 Electron 一致：恢复曲目与位置，但不自动播放
            if (snapshot.PositionSeconds >= 5) _pendingSeekSeconds = snapshot.PositionSeconds;
            var resumed = Queue[_currentIndex];
            if (resumed.Kind == PlaybackKind.Podcast) OpenAudio(resumed);
        }
        catch (JsonException)
        {
        }
        catch (IOException)
        {
        }
    }

    private void SaveState()
    {
        try
        {
            var directory = Path.GetDirectoryName(StatePath);
            if (!string.IsNullOrEmpty(directory)) Directory.CreateDirectory(directory);
            var snapshot = new PlayerSnapshot
            {
                Queue = Queue.ToList(),
                CurrentIndex = _currentIndex,
                PositionSeconds = Position.TotalSeconds,
                Mode = _mode,
                Volume = _audio.Volume
            };
            File.WriteAllText(StatePath, JsonSerializer.Serialize(snapshot, JsonOptions));
        }
        catch (IOException)
        {
        }
        catch (UnauthorizedAccessException)
        {
        }
    }
}
