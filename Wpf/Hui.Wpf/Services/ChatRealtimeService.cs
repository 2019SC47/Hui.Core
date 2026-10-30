using Microsoft.AspNetCore.SignalR.Client;

namespace Hui.Wpf;

/// <summary>
/// /hubs/chat 实时连接：access_token 走查询串（与 Core JwtBearer OnMessageReceived 对应）。
/// SignalR 自带重连只试 0/2/10/30 秒四回就彻底关闭，所以这里在 Closed 后继续按 15 秒重建；
/// 唤醒（<see cref="ResumeFromSleepAsync"/>）直接重建连接。两条路都是新连接，
/// 服务端会话组不会自动带回，统一用 <see cref="Reconnected"/> 让 UI 重新入组并补拉。
/// </summary>
public sealed class ChatRealtimeService(SessionService session) : IAsyncDisposable
{
    /// <summary>放弃自动重连后的轻量重试间隔，与 Electron 客户端同口径。</summary>
    private const int ReconnectDelaySeconds = 15;

    private readonly SessionService _session = session;
    private HubConnection? _connection;
    private string? _baseUrl;
    private CancellationTokenSource? _reconnectCts;
    private bool _disposed;
    private bool _suppressReconnect;

    /// <summary>收到新消息（含本人其他端发送的）。</summary>
    public event Action<ChatMessageDto>? MessageCreated;
    public event Action<ChatMessageDto>? MessageRecalled;
    public event Action<Guid>? SessionChanged;
    public event Action<Exception>? ConnectionFailed;

    /// <summary>连接重建成功，含 SignalR 自动重连与本地接管重建；两条路都是新连接，会话组订阅需由 UI 侧重新 JoinSession。</summary>
    public event Action? Reconnected;

    public bool IsConnected => _connection?.State == HubConnectionState.Connected;

    public void Configure(string baseUrl)
    {
        if (_baseUrl == baseUrl && _connection != null) return;
        _baseUrl = baseUrl;
        _connection = new HubConnectionBuilder()
            .WithUrl($"{baseUrl.TrimEnd('/')}/hubs/chat", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult<string?>(_session.AccessToken);
            })
            .WithAutomaticReconnect()
            .Build();

        _connection.On<ChatMessageDto>("MessageCreated", message => MessageCreated?.Invoke(message));
        _connection.On<ChatMessageDto>("MessageRecalled", message => MessageRecalled?.Invoke(message));
        _connection.On<Guid>("SessionChanged", sessionId => SessionChanged?.Invoke(sessionId));

        _connection.Reconnected += _ =>
        {
            Reconnected?.Invoke();
            return Task.CompletedTask;
        };

        _connection.Closed += error =>
        {
            if (_suppressReconnect || _disposed) return Task.CompletedTask;
            if (error != null) ConnectionFailed?.Invoke(error);
            // 自动重连策略耗尽后只会走到这里，不再续期就再也收不到消息
            ScheduleReconnect(TimeSpan.FromSeconds(ReconnectDelaySeconds));
            return Task.CompletedTask;
        };
    }

    public async Task StartAsync(CancellationToken cancellationToken = default)
    {
        if (_connection == null) throw new InvalidOperationException("先调用 Configure 设置服务端地址。");
        _suppressReconnect = false;
        if (_connection.State == HubConnectionState.Disconnected)
        {
            await _connection.StartAsync(cancellationToken);
        }
    }

    /// <summary>退出登录时停掉连接，并禁止 Closed 再排重连。停失败就丢掉连接，避免下一个账号复用上一个 Hub。</summary>
    public async Task StopForSignOutAsync()
    {
        _suppressReconnect = true;
        CancelScheduledReconnect();
        if (_connection == null || _connection.State == HubConnectionState.Disconnected) return;
        try
        {
            await _connection.StopAsync();
        }
        catch (Exception)
        {
            await DropConnectionAsync();
        }
    }

    private async Task DropConnectionAsync()
    {
        var connection = _connection;
        _connection = null;
        if (connection == null) return;
        try
        {
            await connection.DisposeAsync();
        }
        catch (Exception)
        {
        }
    }

    public async Task JoinSessionAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        if (IsConnected) await _connection!.InvokeAsync("JoinSession", sessionId, cancellationToken);
    }

    public async Task LeaveSessionAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        if (IsConnected) await _connection!.InvokeAsync("LeaveSession", sessionId, cancellationToken);
    }

    /// <summary>
    /// 系统唤醒后重建连接：睡过去的 socket 多半已被 NAT 丢弃，停在"看似已连接"状态没有意义。
    /// 先停再起，成功后按重连语义通知 UI 重新入组补拉。
    /// </summary>
    public async Task ResumeFromSleepAsync()
    {
        // 登录窗还开着时会话已清空，唤醒不能拿空令牌把旧连接拉起来
        if (_disposed || _suppressReconnect || _connection == null || string.IsNullOrWhiteSpace(_session.AccessToken)) return;
        CancelScheduledReconnect();
        try
        {
            await _connection.StopAsync();
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            // 停不动也继续重建
        }

        try
        {
            await _connection.StartAsync();
            Reconnected?.Invoke();
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            ConnectionFailed?.Invoke(error);
            ScheduleReconnect(TimeSpan.FromSeconds(ReconnectDelaySeconds));
        }
    }

    /// <summary>同一时刻只保留一轮重试，多次 Closed 不叠成并发重连。</summary>
    private void ScheduleReconnect(TimeSpan delay)
    {
        // 刷新被服务端拒绝后会话已清空，空令牌重连只会每 15 秒空转一次
        if (_disposed || _suppressReconnect || _connection == null || string.IsNullOrWhiteSpace(_session.AccessToken)) return;
        CancelScheduledReconnect();
        var source = new CancellationTokenSource();
        _reconnectCts = source;
        _ = ReconnectAfterDelayAsync(source, delay);
    }

    private void CancelScheduledReconnect()
    {
        _reconnectCts?.Cancel();
        _reconnectCts?.Dispose();
        _reconnectCts = null;
    }

    private async Task ReconnectAfterDelayAsync(CancellationTokenSource source, TimeSpan delay)
    {
        try
        {
            await Task.Delay(delay, source.Token);
            if (source.IsCancellationRequested || _disposed || _suppressReconnect || _connection == null) return;
            if (string.IsNullOrWhiteSpace(_session.AccessToken)) return;
            if (_connection.State != HubConnectionState.Disconnected) return;

            await _connection.StartAsync(source.Token);
            Reconnected?.Invoke();
        }
        catch (OperationCanceledException)
        {
            // 已被新一轮重连或唤醒流程取代
        }
        catch (Exception error)
        {
            if (_disposed) return;
            ConnectionFailed?.Invoke(error);
            ScheduleReconnect(TimeSpan.FromSeconds(ReconnectDelaySeconds));
        }
    }

    public async ValueTask DisposeAsync()
    {
        _disposed = true;
        CancelScheduledReconnect();
        if (_connection != null) await _connection.DisposeAsync();
    }
}
