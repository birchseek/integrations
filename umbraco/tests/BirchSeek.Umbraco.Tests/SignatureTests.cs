using System.Security.Cryptography;
using System.Text;
using BirchSeek.Receiver.Webhook;
using Xunit;

namespace BirchSeek.Receiver.Tests;

public class SignatureTests
{
    private const string Secret = "whsec_test";
    private const long Now = 1800000000;
    private static readonly byte[] Body = "{\"event\":\"ping\"}"u8.ToArray();

    [Theory]
    [InlineData(0, true)]
    [InlineData(-300, true)]
    [InlineData(-301, false)]
    [InlineData(301, false)]
    public void Accepts_five_minutes(long offset, bool expected) =>
        Assert.Equal(expected, Signature.IsValid(Header(Now + offset, Secret), Body, Secret, Now));

    [Fact]
    public void Accepts_one_of_two_signatures() =>
        Assert.True(Signature.IsValid(Header(Now, Secret).Replace("v1=", "v1=00,v1=", StringComparison.Ordinal), Body, Secret, Now));

    [Theory]
    [InlineData("")]
    [InlineData("t,v1")]
    [InlineData("t=1800000000")]
    [InlineData("t=1800000000,v1=é")]
    [InlineData("t=-1800000000,v1=00")]
    public void Refuses_a_bad_header(string header) => Assert.False(Signature.IsValid(header, Body, Secret, Now));

    [Fact]
    public void Refuses_another_time_body_or_secret()
    {
        var header = Header(Now, Secret);
        Assert.False(Signature.IsValid(header.Replace($"{Now}", $"{Now - 1}", StringComparison.Ordinal), Body, Secret, Now));
        Assert.False(Signature.IsValid(header, [.. Body, 32], Secret, Now));
        Assert.False(Signature.IsValid(header, Body, "whsec_other", Now));
    }

    [Fact]
    public void Refuses_each_request_when_no_secret_is_saved() =>
        Assert.False(Signature.IsValid(Header(Now, string.Empty), Body, string.Empty, Now));

    private static string Header(long time, string secret)
    {
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{time}.").Concat(Body).ToArray());
        return $"t={time},v1={Convert.ToHexStringLower(hash)}";
    }
}
