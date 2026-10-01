using System.Reflection;
using System.Text.RegularExpressions;
using SqlSugar;

namespace Hui.Core.Infrastructure.Data;

// SqlSugar 对 PostgreSQL jsonb 列的字符串参数按 text 发送，PostgreSQL 拒绝隐式 text→jsonb 赋值（42804）。
// 这里在执行前把已知 jsonb 列的参数包上 CAST(参数 AS jsonb)，只改写 INSERT / UPDATE 语句，读路径不受影响。
// jsonb 列清单在首次执行时通过反射从实体特性收集，新增 jsonb 字段自动纳入，不维护手工清单。
public static class JsonbWriteCaster
{
    private static readonly Lazy<IReadOnlyDictionary<string, IReadOnlySet<string>>> JsonbColumns = new(LoadJsonbColumns);

    private static readonly Lazy<IReadOnlySet<string>> AllJsonbColumns = new(() =>
        JsonbColumns.Value.Values.SelectMany(x => x).ToHashSet(StringComparer.OrdinalIgnoreCase));

    public static KeyValuePair<string, SugarParameter[]> Rewrite(string sql, SugarParameter[] parameters)
    {
        if (string.IsNullOrEmpty(sql))
        {
            return new KeyValuePair<string, SugarParameter[]>(sql, parameters);
        }

        var rewritten = TryRewriteInsert(sql) ?? TryRewriteComparisons(sql);
        return rewritten == null
            ? new KeyValuePair<string, SugarParameter[]>(sql, parameters)
            : new KeyValuePair<string, SugarParameter[]>(rewritten, parameters);
    }

    private static string? TryRewriteInsert(string sql)
    {
        var match = Regex.Match(
            sql,
            @"INSERT\s+INTO\s+[""[\]]?(?<table>[\w.]+)[""[\]]?\s*\((?<columns>[^)]*)\)\s*VALUES\s*(?<values>\(.+\))\s*;?\s*$",
            RegexOptions.IgnoreCase | RegexOptions.Singleline);
        if (!match.Success) return null;

        var jsonbColumns = GetJsonbColumns(match.Groups["table"].Value);
        if (jsonbColumns.Count == 0) return null;

        var columns = match.Groups["columns"].Value
            .Split(',')
            .Select(x => x.Trim().Trim('"', '[', ']'))
            .ToArray();
        var jsonbIndexes = columns
            .Select((column, index) => (column, index))
            .Where(x => jsonbColumns.Contains(x.column))
            .Select(x => x.index)
            .ToArray();
        if (jsonbIndexes.Length == 0) return null;

        var values = match.Groups["values"].Value;
        var parameterCount = 0;
        var rewritten = Regex.Replace(values, "(@[A-Za-z0-9_]+)", item =>
        {
            var columnPosition = parameterCount++ % columns.Length;
            return jsonbIndexes.Contains(columnPosition)
                ? $"CAST({item.Value} AS jsonb)"
                : item.Value;
        });
        if (rewritten == values) return null;

        return sql[..match.Groups["values"].Index] + rewritten + sql[(match.Groups["values"].Index + values.Length)..];
    }

    private static string? TryRewriteComparisons(string sql)
    {
        // 覆盖 UPDATE SET / SELECT WHERE / DELETE WHERE 中的 "jsonb列" = @参数 或 '字面量'。
        // jsonb 列名在当前 schema 内唯一且语义明确，直接按列名全语句匹配，不再解析表名。
        var rewritten = sql;
        foreach (var column in AllJsonbColumns.Value)
        {
            var columnPattern = Regex.Escape(column);
            rewritten = Regex.Replace(
                rewritten,
                $@"((""{columnPattern}""|\[{columnPattern}\]|{columnPattern})\s*=\s*)(@\w+)",
                "$1CAST($3 AS jsonb)",
                RegexOptions.IgnoreCase);
            rewritten = Regex.Replace(
                rewritten,
                $@"((""{columnPattern}""|\[{columnPattern}\]|{columnPattern})\s*=\s*)('(?:[^']|'')*')",
                "$1CAST($3 AS jsonb)",
                RegexOptions.IgnoreCase);
        }

        return rewritten == sql ? null : rewritten;
    }

    private static IReadOnlySet<string> GetJsonbColumns(string tableName) =>
        JsonbColumns.Value.TryGetValue(tableName, out var columns)
            ? columns
            : new HashSet<string>(StringComparer.OrdinalIgnoreCase);

    private static Dictionary<string, IReadOnlySet<string>> LoadJsonbColumns()
    {
        var map = new Dictionary<string, IReadOnlySet<string>>(StringComparer.OrdinalIgnoreCase);
        foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
        {
            if (assembly.FullName?.StartsWith("Hui.Core", StringComparison.Ordinal) != true) continue;

            Type[] types;
            try
            {
                types = assembly.GetTypes();
            }
            catch (ReflectionTypeLoadException ex)
            {
                types = ex.Types.Where(x => x != null).ToArray()!;
            }

            foreach (var type in types)
            {
                var tableName = type.GetCustomAttribute<SugarTable>()?.TableName;
                if (string.IsNullOrWhiteSpace(tableName)) continue;

                var columns = type.GetProperties(BindingFlags.Public | BindingFlags.Instance)
                    .Select(x => x.GetCustomAttribute<SugarColumn>())
                    .Where(x => x?.ColumnDataType?.Equals("jsonb", StringComparison.OrdinalIgnoreCase) == true &&
                                !string.IsNullOrWhiteSpace(x.ColumnName))
                    .Select(x => x!.ColumnName!)
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);
                if (columns.Count == 0) continue;

                map[tableName] = columns;
            }
        }

        return map;
    }
}
