namespace Hui.Core.Storage.Files;

public sealed class StorageFtpOptions
{
    public const string SectionName = "Storage:Ftp";

    public string ServerCode { get; set; } = "default";
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 21;
    public string UserName { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string RootPath { get; set; } = "/aster";
    public bool EnableSsl { get; set; }
    public int MaxFileSizeMb { get; set; } = 200;
}
