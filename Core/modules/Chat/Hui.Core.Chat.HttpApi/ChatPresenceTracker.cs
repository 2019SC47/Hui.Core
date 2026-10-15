using System.Collections.Concurrent;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Chat;

[ExposeServices(typeof(IChatPresenceTracker))]
public sealed class ChatPresenceTracker : IChatPresenceTracker, ISingletonDependency
{
    private readonly ConcurrentDictionary<string, Guid> connections = new();
    private readonly ConcurrentDictionary<Guid, ConcurrentDictionary<string, byte>> userConnections = new();
    private readonly ConcurrentDictionary<Guid, ConcurrentDictionary<string, byte>> sessionConnections = new();
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<Guid, byte>> connectionSessions = new();

    public void Connected(Guid userId, string connectionId)
    {
        connections[connectionId] = userId;
        userConnections.GetOrAdd(userId, _ => new ConcurrentDictionary<string, byte>())[connectionId] = 0;
        connectionSessions.TryAdd(connectionId, new ConcurrentDictionary<Guid, byte>());
    }

    public void Disconnected(string connectionId)
    {
        if (connections.TryRemove(connectionId, out var userId) &&
            userConnections.TryGetValue(userId, out var userMap))
        {
            userMap.TryRemove(connectionId, out _);
            if (userMap.IsEmpty)
            {
                userConnections.TryRemove(userId, out _);
            }
        }

        if (connectionSessions.TryRemove(connectionId, out var sessions))
        {
            foreach (var sessionId in sessions.Keys)
            {
                if (!sessionConnections.TryGetValue(sessionId, out var connectionMap))
                {
                    continue;
                }
                connectionMap.TryRemove(connectionId, out _);
                if (connectionMap.IsEmpty)
                {
                    sessionConnections.TryRemove(sessionId, out _);
                }
            }
        }
    }

    public void JoinSession(Guid userId, string connectionId, Guid sessionId)
    {
        Connected(userId, connectionId);
        sessionConnections.GetOrAdd(sessionId, _ => new ConcurrentDictionary<string, byte>())[connectionId] = 0;
        connectionSessions.GetOrAdd(connectionId, _ => new ConcurrentDictionary<Guid, byte>())[sessionId] = 0;
    }

    public void LeaveSession(string connectionId, Guid sessionId)
    {
        if (sessionConnections.TryGetValue(sessionId, out var connectionMap))
        {
            connectionMap.TryRemove(connectionId, out _);
            if (connectionMap.IsEmpty)
            {
                sessionConnections.TryRemove(sessionId, out _);
            }
        }

        if (connectionSessions.TryGetValue(connectionId, out var sessionMap))
        {
            sessionMap.TryRemove(sessionId, out _);
        }
    }

    public bool IsUserOnline(Guid userId) =>
        userConnections.TryGetValue(userId, out var connectionMap) && !connectionMap.IsEmpty;

    public int GetSessionOnlineCount(Guid sessionId)
    {
        if (!sessionConnections.TryGetValue(sessionId, out var connectionMap) || connectionMap.IsEmpty)
        {
            return 0;
        }

        return connectionMap.Keys
            .Select(connectionId => connections.TryGetValue(connectionId, out var userId) ? userId : Guid.Empty)
            .Where(userId => userId != Guid.Empty)
            .Distinct()
            .Count();
    }
}
