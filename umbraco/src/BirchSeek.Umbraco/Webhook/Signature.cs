using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace BirchSeek.Receiver.Webhook;

internal static class Signature
{
    private const long ToleranceSeconds = 300;

    /// <summary>Checks a "t=&lt;unix seconds&gt;,v1=&lt;hex&gt;" header against HMAC-SHA256(secret, "{t}." + body).</summary>
    public static bool IsValid(string header, ReadOnlySpan<byte> body, string secret, long now)
    {
        var time = string.Empty;
        var signatures = new List<string>();
        foreach (var part in header.Split(','))
        {
            var pair = part.Trim().Split('=', 2);
            if (pair is ["t", var value])
            {
                time = value;
            }
            else if (pair is ["v1", var signature])
            {
                signatures.Add(signature);
            }
        }

        if (secret.Length == 0
            || !long.TryParse(time, NumberStyles.None, CultureInfo.InvariantCulture, out var seconds)
            || Math.Abs(now - seconds) > ToleranceSeconds)
        {
            return false;
        }

        using var hmac = IncrementalHash.CreateHMAC(HashAlgorithmName.SHA256, Encoding.UTF8.GetBytes(secret));
        hmac.AppendData(Encoding.UTF8.GetBytes(time + "."));
        hmac.AppendData(body);
        var expected = Encoding.ASCII.GetBytes(Convert.ToHexStringLower(hmac.GetHashAndReset()));
        return signatures.Any(signature => CryptographicOperations.FixedTimeEquals(expected, Encoding.ASCII.GetBytes(signature)));
    }
}
