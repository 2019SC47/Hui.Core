namespace Hui.Core.Identifiers;

public static class IdGenerator
{
    public static Guid New() => Guid.CreateVersion7();
}

