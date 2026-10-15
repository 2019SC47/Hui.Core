using System.Security.Cryptography;
using System.Text;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

public interface IAiSecretProtector
{
    bool IsConfigured { get; }
    string Protect(string plaintext);
    string Unprotect(string ciphertext);
    string? Resolve(string? encryptedValue, string? secretRef);
}

public sealed class AiSecretProtector : IAiSecretProtector, ITransientDependency
{
    private const string EnvironmentKey = "ASTER_AI_SECRET_KEY";
    private const string Prefix = "v1:";
    private readonly byte[]? key = LoadKey();

    public bool IsConfigured => key is { Length: 32 };

    public string Protect(string plaintext)
    {
        if (!IsConfigured) throw new UserFriendlyException($"未配置 {EnvironmentKey}，无法安全保存 Provider 密钥。");
        if (string.IsNullOrWhiteSpace(plaintext)) throw new UserFriendlyException("Provider 密钥不能为空。");

        var nonce = RandomNumberGenerator.GetBytes(12);
        var input = Encoding.UTF8.GetBytes(plaintext);
        var cipher = new byte[input.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(key!, 16);
        aes.Encrypt(nonce, input, cipher, tag);

        var payload = new byte[nonce.Length + tag.Length + cipher.Length];
        Buffer.BlockCopy(nonce, 0, payload, 0, nonce.Length);
        Buffer.BlockCopy(tag, 0, payload, nonce.Length, tag.Length);
        Buffer.BlockCopy(cipher, 0, payload, nonce.Length + tag.Length, cipher.Length);
        CryptographicOperations.ZeroMemory(input);
        return Prefix + Convert.ToBase64String(payload);
    }

    public string Unprotect(string ciphertext)
    {
        if (!IsConfigured) throw new UserFriendlyException($"未配置 {EnvironmentKey}，无法读取 Provider 密钥。");
        if (string.IsNullOrWhiteSpace(ciphertext) || !ciphertext.StartsWith(Prefix, StringComparison.Ordinal))
            throw new UserFriendlyException("Provider 密钥密文格式无效。");

        try
        {
            var payload = Convert.FromBase64String(ciphertext[Prefix.Length..]);
            if (payload.Length < 29) throw new CryptographicException();
            var nonce = payload.AsSpan(0, 12);
            var tag = payload.AsSpan(12, 16);
            var cipher = payload.AsSpan(28);
            var plain = new byte[cipher.Length];
            using var aes = new AesGcm(key!, 16);
            aes.Decrypt(nonce, cipher, tag, plain);
            var value = Encoding.UTF8.GetString(plain);
            CryptographicOperations.ZeroMemory(plain);
            return value;
        }
        catch (Exception exception) when (exception is FormatException or CryptographicException)
        {
            throw new UserFriendlyException("Provider 密钥无法解密，请检查部署主密钥。");
        }
    }

    public string? Resolve(string? encryptedValue, string? secretRef)
    {
        if (!string.IsNullOrWhiteSpace(encryptedValue)) return Unprotect(encryptedValue);
        if (string.IsNullOrWhiteSpace(secretRef)) return null;
        var value = secretRef.Trim();
        if (value.StartsWith("env:", StringComparison.OrdinalIgnoreCase))
            return Environment.GetEnvironmentVariable(value[4..].Trim());
        return null;
    }

    private static byte[]? LoadKey()
    {
        var raw = Environment.GetEnvironmentVariable(EnvironmentKey);
        if (string.IsNullOrWhiteSpace(raw)) return null;
        return SHA256.HashData(Encoding.UTF8.GetBytes(raw));
    }
}
