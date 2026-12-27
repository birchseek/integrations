namespace BirchSeek.Receiver.Settings;

/// <summary>The settings do not fit the site. The message is safe to send back and tells the admin what to change.</summary>
internal sealed class SetupException(string message) : Exception(message);
