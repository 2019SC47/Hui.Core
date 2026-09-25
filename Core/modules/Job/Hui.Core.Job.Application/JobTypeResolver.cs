namespace Hui.Core.Job;

public static class JobTypeResolver
{
    public static Type? Resolve(string jobClass)
    {
        if (string.IsNullOrWhiteSpace(jobClass))
        {
            return null;
        }

        var type = Type.GetType(jobClass, throwOnError: false);
        if (type != null)
        {
            return type;
        }

        return AppDomain.CurrentDomain.GetAssemblies()
            .Select(x => x.GetType(jobClass, throwOnError: false))
            .FirstOrDefault(x => x != null);
    }

    public static bool IsValid(string jobClass)
    {
        var type = Resolve(jobClass);
        return type != null &&
               !type.IsAbstract &&
               typeof(ScheduledJobBase).IsAssignableFrom(type);
    }
}
