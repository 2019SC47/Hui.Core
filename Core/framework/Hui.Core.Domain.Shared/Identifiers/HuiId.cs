namespace Hui.Core.Identifiers;

public static class HuiId
{
    public static Guid New()
    {
        return Guid.CreateVersion7();
    }
}

