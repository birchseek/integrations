using BirchSeek.Receiver.Media;
using Xunit;

namespace BirchSeek.Receiver.Tests;

public class ImageLibraryTests
{
    [Theory]
    [InlineData("https://api.birchseek.com/m/a.webp", true)]
    [InlineData("http://api.birchseek.com/m/a.webp", false)]
    [InlineData("https://api.birchseek.com:8443/m/a.webp", false)]
    [InlineData("https://user@api.birchseek.com/m/a.webp", false)]
    [InlineData("https://api.birchseek.com@example.com/a.webp", false)]
    [InlineData("https://api.birchseek.com.example.com/a.webp", false)]
    [InlineData("file:///etc/passwd", false)]
    [InlineData("", false)]
    public void Allows_the_BirchSeek_host_only(string url, bool expected) => Assert.Equal(expected, ImageLibrary.IsAllowed(url));

    [Fact]
    public void Reads_the_type_from_the_bytes()
    {
        Assert.Equal("webp", ImageLibrary.ExtensionOf("RIFF0000WEBPVP8 "u8));
        Assert.Equal("avif", ImageLibrary.ExtensionOf("0000ftypavif"u8));
        Assert.Equal("png", ImageLibrary.ExtensionOf([0x89, 0x50, 0x4E, 0x47, 0x0D]));
        Assert.Null(ImageLibrary.ExtensionOf("<svg xmlns="u8));
        Assert.Null(ImageLibrary.ExtensionOf([]));
    }
}
