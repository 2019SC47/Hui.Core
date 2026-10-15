namespace Hui.Core.AI;

public static class AiGovernanceConstants
{
    public const string ManagePermission = "ai.platform.manage";
    public const string UsagePermission = "ai.platform.audit";

    public static readonly string[] DataLevels = ["PUBLIC", "INTERNAL", "CONFIDENTIAL", "RESTRICTED"];
    public static readonly string[] ProviderTypes = ["ollama", "openai_compatible", "cloud"];
    public static readonly string[] PromptStatuses = ["draft", "published", "frozen"];

    public static bool IsDataLevel(string value) => DataLevels.Contains(value, StringComparer.Ordinal);
    public static bool IsProviderType(string value) => ProviderTypes.Contains(value, StringComparer.Ordinal);
}
