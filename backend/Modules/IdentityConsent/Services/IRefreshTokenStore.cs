using System.Security.Cryptography;

namespace FaydHealth.Api.Modules.IdentityConsent.Services;

public sealed record RefreshTokenSession(Guid SubjectId, string SubjectKind, DateTimeOffset ExpiresAt);

/// <summary>
/// Single-use refresh tokens for staff and patient sessions. Tokens are opaque random
/// values; only a hash is kept in memory. Rotated on every refresh.
/// </summary>
public interface IRefreshTokenStore
{
    string Issue(Guid subjectId, string subjectKind);
    bool TryConsume(string token, out RefreshTokenSession session);
}

public sealed class InMemoryRefreshTokenStore(TimeProvider timeProvider) : IRefreshTokenStore
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);
    private readonly object _sync = new();
    private readonly Dictionary<string, RefreshTokenSession> _tokens = new(StringComparer.Ordinal);

    public string Issue(Guid subjectId, string subjectKind)
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48))
            .Replace('+', '-').Replace('/', '_').TrimEnd('=');
        var now = timeProvider.GetUtcNow();
        lock (_sync)
        {
            foreach (var expired in _tokens.Where(pair => pair.Value.ExpiresAt <= now).Select(pair => pair.Key).ToList())
                _tokens.Remove(expired);
            _tokens[token] = new RefreshTokenSession(subjectId, subjectKind, now.Add(Lifetime));
        }
        return token;
    }

    public bool TryConsume(string token, out RefreshTokenSession session)
    {
        lock (_sync)
        {
            if (_tokens.Remove(token, out var stored) && stored.ExpiresAt > timeProvider.GetUtcNow())
            {
                session = stored;
                return true;
            }
        }
        session = default!;
        return false;
    }
}
