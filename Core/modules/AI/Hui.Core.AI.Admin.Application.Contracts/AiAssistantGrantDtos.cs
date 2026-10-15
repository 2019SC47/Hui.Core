namespace Hui.Core.AI.Admin;

public sealed record AiAssistantGrantDto(Guid RoleId, Guid? OrgId);
public sealed record AiAssistantGrantOptionDto(Guid Id, string Name);
public sealed record AiAssistantGrantOptionsDto(
    List<AiAssistantGrantOptionDto> Roles, List<AiAssistantGrantOptionDto> Orgs);

public sealed class SaveAiAssistantGrantsInput
{
    public List<AiAssistantGrantDto> Grants { get; set; } = [];
}
