using System.Data;
using SqlSugar;

namespace Hui.Core.School.Entities;

// 业务日期不含时区，显式传 date，避免驱动把 SqlSugar 转换后的 DateTime 视为 timestamptz。
public sealed class SchoolDateOnlyConverter : ISugarDataConverter
{
    public SugarParameter ParameterConverter<T>(object value, int index) =>
        new("@schoolDate" + index, value) { DbType = System.Data.DbType.Date };

    public T QueryConverter<T>(IDataRecord record, int index)
    {
        var value = record.GetValue(index);
        var date = value is DateOnly dateOnly ? dateOnly : DateOnly.FromDateTime((DateTime)value);
        return (T)(object)date;
    }
}
