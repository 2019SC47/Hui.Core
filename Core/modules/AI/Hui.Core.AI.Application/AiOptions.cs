namespace Hui.Core.AI;

public sealed class AiOptions
{
    public const string SectionName = "AI";
    public string OllamaBaseUrl { get; set; } = "http://127.0.0.1:11434/";
    public string FastModel { get; set; } = "qwen3:8b";
    public string SmartModel { get; set; } = "qwen3:14b";
    public bool DeepSeekEnabled { get; set; }
    public string DeepSeekModel { get; set; } = "deepseek-flash";
    public int RequestTimeoutSeconds { get; set; } = 180;
    public int ContextLength { get; set; } = 4096;
    public int MaxInputCharacters { get; set; } = 6000;
}
