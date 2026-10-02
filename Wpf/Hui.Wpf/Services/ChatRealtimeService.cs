using Microsoft.AspNetCore.SignalR.Client;

namespace Hui.Wpf;

/// <summary>
/// /hubs/chat 实时连接：access_token 走查询串（与 Core JwtBearer OnMessageReceived 对应），
/// 自动重连；连接建立后由 UI 侧按当前会话 JoinSession。
/// </summary>
public sealed class ChatRealtimeService : IAsyncDisposable
{
    private readonly SessionService _session;
    private HubConnection? _connection;
    private string? _baseUrl;

    /// <summary>收到新消息（含本人其他端发送的）。</summary>
    public event Action<ChatMessageDto>? MessageCreated;
    public event Action<ChatMessageDto>? MessageRecalled;
    public event Action<Guid>? SessionChanged;
    public event Action<Exception>? ConnectionFailed;

    public bool IsConnected => _connection?.State == HubConnectionState.Connected;

    public void Configure(string baseUrl)
    {
        if (_baseUrl == baseUrl && _connection != null) return;
        _baseUrl = baseUrl;
        _connection = new HubConnectionBuilder()
            .WithUrl($"{baseUrl.TrimEnd('/')}/hubs/chat", options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(_session.AccessToken);
            })
            .WithAutomaticReconnect()
            .Build();

        _connection.On<ChatMessageDto>("MessageCreated", message => MessageCreated?.Invoke(message));
        _connection.On<ChatMessageDto>("MessageRecalled", message => MessageRecalled?.Invoke(message));
        _connection.On<Guid>("SessionChanged", sessionId => SessionChanged?.Invoke(sessionId));

        _connection.Closed += error =>
        {
            if (error != null) ConnectionFailed?.Invoke(error);
            return Task.CompletedTask;
        };
    }

    public async Task StartAsync(CancellationToken cancellationToken = default)
    {
        if (_connection == null) throw new InvalidOperationException("先调用 Configure 设置服务端地址。");
        if (_connection.State == HubConnectionState.Disconnected)
        {
            await _connection.StartAsync(cancellationToken);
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

    public async ValueTask DisposeAsync()
    {
        if (_connection != null) await _connection.DisposeAsync();
    }
}
