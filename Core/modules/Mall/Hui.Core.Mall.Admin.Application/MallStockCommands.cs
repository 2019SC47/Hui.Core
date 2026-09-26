using SqlSugar;

namespace Hui.Core.Mall.Admin;

internal static class MallStockCommands
{
    public static Task<int> ReleaseAsync(ISqlSugarClient db, IReadOnlyDictionary<Guid, int> quantities) =>
        ExecuteAsync(db, quantities, """
            update mall_sku as sku
            set locked_stock = sku.locked_stock - request.quantity
            from (values {0}) as request(id, quantity)
            where sku.id = request.id
              and sku.locked_stock >= request.quantity
            """);

    public static Task<int> ConsumeAsync(ISqlSugarClient db, IReadOnlyDictionary<Guid, int> quantities)
        => ExecuteAsync(db, quantities, """
            update mall_sku as sku
            set stock = sku.stock - request.quantity,
                locked_stock = sku.locked_stock - request.quantity,
                sold_count = sku.sold_count + request.quantity
            from (values {0}) as request(id, quantity)
            where sku.id = request.id
              and sku.stock >= request.quantity
              and sku.locked_stock >= request.quantity
            """);

    public static Task<int> RestockAsync(ISqlSugarClient db, IReadOnlyDictionary<Guid, int> quantities) =>
        ExecuteAsync(db, quantities, """
            update mall_sku as sku
            set stock = sku.stock + request.quantity,
                sold_count = sku.sold_count - request.quantity
            from (values {0}) as request(id, quantity)
            where sku.id = request.id
              and sku.sold_count >= request.quantity
            """);

    private static Task<int> ExecuteAsync(ISqlSugarClient db, IReadOnlyDictionary<Guid, int> quantities, string sqlTemplate)
    {
        if (quantities.Count == 0) return Task.FromResult(0);
        var values = new List<string>(quantities.Count);
        var parameters = new List<SugarParameter>(quantities.Count * 2);
        var index = 0;
        foreach (var item in quantities.OrderBy(x => x.Key))
        {
            values.Add($"(cast(@id{index} as uuid), cast(@quantity{index} as integer))");
            parameters.Add(new SugarParameter($"@id{index}", item.Key));
            parameters.Add(new SugarParameter($"@quantity{index}", item.Value));
            index++;
        }
        return db.Ado.ExecuteCommandAsync(string.Format(sqlTemplate, string.Join(",", values)), parameters);
    }
}
