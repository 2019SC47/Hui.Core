namespace Hui.Core.Chat;

public static class ChatMessageTypes
{
    public const string Text = "text";
    public const string Image = "image";
    public const string File = "file";
    public const string Voice = "voice";
    public const string Recalled = "recalled";
    public const string System = "system";
}

public static class ChatLimits
{
    public const int MessageRecallMinutes = 2;
}
