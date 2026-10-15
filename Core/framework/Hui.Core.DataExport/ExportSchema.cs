using System.ComponentModel.DataAnnotations;
using System.Linq.Expressions;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Hui.Core.DataExport;

public static class ExportSchema
{
    public static IReadOnlyList<ExportColumnInfoDto> Describe<T>(IReadOnlyList<ExportColumnDefinition<T>> columns) =>
        columns.Select(x => new ExportColumnInfoDto(x.Id, x.Kind switch
        {
            ExportCellKind.Text => "text", ExportCellKind.Number => "number", ExportCellKind.DateTime => "dateTime",
            _ => throw new ExportValidationException("未知导出列类型。")
        }, x.Kind == ExportCellKind.DateTime ? ["dateTimeMinute", "dateTimeSecond", "date"] : [])).ToArray();

    public static IReadOnlyList<ExportColumnDefinition<T>> Create<T>(params ExportColumnDefinition<T>[] overrides)
    {
        var defaults = SchemaCache<T>.Columns.Value;
        if (overrides.Length == 0) return defaults;
        var ids = defaults.Select(x => x.Id).ToHashSet(StringComparer.Ordinal);
        var replacements = new Dictionary<string, ExportColumnDefinition<T>>(StringComparer.Ordinal);
        foreach (var column in overrides)
        {
            if (!ids.Contains(column.Id) || !replacements.TryAdd(column.Id, column))
                throw new ExportValidationException("特殊导出配置必须对应已登记的非重复业务列。");
        }
        return Array.AsReadOnly(defaults.Select(x => replacements.GetValueOrDefault(x.Id) ?? x).ToArray());
    }

    private static class SchemaCache<T>
    {
        internal static readonly Lazy<IReadOnlyList<ExportColumnDefinition<T>>> Columns = new(Build);

        private static IReadOnlyList<ExportColumnDefinition<T>> Build()
        {
            if (!typeof(T).IsDefined(typeof(ExportModelAttribute), inherit: false))
                throw new ExportValidationException("导出类型必须显式声明为 ExportModel，不能自动扫描任意实体。");
            var columns = new List<ExportColumnDefinition<T>>();
            var ids = new HashSet<string>(StringComparer.Ordinal);
            foreach (var property in typeof(T).GetProperties(BindingFlags.Instance | BindingFlags.Public))
            {
                if (property.GetMethod?.IsPublic != true || property.GetIndexParameters().Length != 0 ||
                    property.IsDefined(typeof(ExportIgnoreAttribute)) ||
                    property.GetCustomAttribute<JsonIgnoreAttribute>()?.Condition == JsonIgnoreCondition.Always)
                    continue;
                var type = Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType;
                if (type == typeof(Guid) || property.Name.Equals("Id", StringComparison.OrdinalIgnoreCase)) continue;
                var kind = GetKind(type);
                if (!kind.HasValue) continue;
                var attribute = property.GetCustomAttribute<ExportColumnAttribute>();
                var id = attribute?.Id ?? property.GetCustomAttribute<JsonPropertyNameAttribute>()?.Name ??
                    JsonNamingPolicy.CamelCase.ConvertName(property.Name);
                if (IsSensitive(property.Name) || IsSensitive(id))
                    throw new ExportValidationException("导出类型含敏感字段，请通过 ExportIgnore 排除后再登记。");
                if (string.IsNullOrWhiteSpace(id) || !ids.Add(id))
                    throw new ExportValidationException("自动导出列标识不能为空或重复。");
                if (attribute?.NumberFormat != null && kind != ExportCellKind.Number)
                    throw new ExportValidationException("只有数值列可以配置 NumberFormat。");
                var item = Expression.Parameter(typeof(T), "item");
                var getter = Expression.Lambda<Func<T, object?>>(Expression.Convert(
                    Expression.Property(item, property), typeof(object)), item).Compile();
                Func<T, object?> value = getter;
                if (typeof(IEnumerable<string>).IsAssignableFrom(type))
                    value = row => getter(row) is IEnumerable<string> texts ? string.Join(" / ", texts) : null;
                else if (type == typeof(bool))
                    value = row => getter(row) is bool flag ? (flag ? "是" : "否") : null;
                else if (type.IsEnum)
                {
                    var labels = new Dictionary<object, string>();
                    foreach (var enumValue in Enum.GetValues(type))
                    {
                        var name = Enum.GetName(type, enumValue)!;
                        labels.TryAdd(enumValue, type.GetField(name)!.GetCustomAttribute<DisplayAttribute>()?.GetName() ?? name);
                    }
                    value = row => getter(row) is { } enumValue
                        ? labels.TryGetValue(enumValue, out var label) ? label
                            : throw new ExportValidationException("导出数据包含未定义的枚举值。")
                        : null;
                }
                columns.Add(new ExportColumnDefinition<T>
                    { Id = id, Kind = kind.Value, Value = value, NumberFormat = attribute?.NumberFormat });
            }
            return columns.AsReadOnly();
        }
    }

    private static ExportCellKind? GetKind(Type type)
    {
        if (type == typeof(string) || type == typeof(char) || type == typeof(bool) || type.IsEnum ||
            typeof(IEnumerable<string>).IsAssignableFrom(type)) return ExportCellKind.Text;
        if (type == typeof(DateTime) || type == typeof(DateTimeOffset)) return ExportCellKind.DateTime;
        if (type == typeof(byte) || type == typeof(sbyte) || type == typeof(short) || type == typeof(ushort) ||
            type == typeof(int) || type == typeof(uint) || type == typeof(long) || type == typeof(ulong) ||
            type == typeof(float) || type == typeof(double) || type == typeof(decimal)) return ExportCellKind.Number;
        return null;
    }

    private static bool IsSensitive(string name) =>
        new[] { "password", "token", "secret", "credential", "privatekey", "apikey" }
            .Any(word => name.Contains(word, StringComparison.OrdinalIgnoreCase));
}
