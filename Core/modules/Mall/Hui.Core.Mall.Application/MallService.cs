using Hui.Core.Identifiers;
using Hui.Core.Mall.Entities;
using Hui.Core.Member;
using Hui.Core.Member.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Mall;

public sealed class MallService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public Task<List<MallCategoryDto>> GetCategoriesAsync() => db.Queryable<MallCategory>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new MallCategoryDto
        {
            Id = x.Id,
            ParentId = x.ParentId,
            Name = x.Name,
            Icon = x.Icon,
            Sort = x.Sort
        }).ToListAsync();

    public Task<List<MallIpDto>> GetIpsAsync() => db.Queryable<MallIp>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new MallIpDto
        {
            Id = x.Id,
            Name = x.Name,
            Cover = x.Cover,
            Description = x.Description
        }).ToListAsync();

    public Task<List<MallCountryDto>> GetCountriesAsync() => db.Queryable<MallCountry>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new MallCountryDto
        {
            Id = x.Id, Code = x.Code, Name = x.Name, PhoneCode = x.PhoneCode, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public Task<List<MallRegionDto>> GetRegionsAsync(Guid? countryId, Guid? parentId) => db.Queryable<MallRegion>()
        .Where(x => x.Enabled)
        .WhereIF(countryId.HasValue, x => x.CountryId == countryId)
        .WhereIF(parentId.HasValue, x => x.ParentId == parentId)
        .WhereIF(!parentId.HasValue, x => x.ParentId == null)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new MallRegionDto
        {
            Id = x.Id, CountryId = x.CountryId, ParentId = x.ParentId, Code = x.Code,
            Name = x.Name, Level = x.Level, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public Task<List<MallDeliveryCompanyDto>> GetDeliveryCompaniesAsync() => db.Queryable<MallDeliveryCompany>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new MallDeliveryCompanyDto
        {
            Id = x.Id, Code = x.Code, Name = x.Name, Website = x.Website,
            TrackingUrlTemplate = x.TrackingUrlTemplate, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<PageResult<MallProductDto>> GetProductsAsync(MallProductQuery input, Guid? userId)
    {
        var keyword = input.Keyword?.Trim();
        var currentUserId = userId ?? Guid.Empty;
        var hasUser = userId.HasValue;
        var query = db.Queryable<MallProduct, MallCategory, MallIp>((product, category, ip) => new object[]
            {
                JoinType.Inner, product.CategoryId == category.Id,
                JoinType.Left, product.IpId == ip.Id
            })
            .Where((product, category, ip) => product.Status == MallProductStatuses.OnSale && category.Enabled)
            .WhereIF(input.CategoryId.HasValue, (product, category, ip) => product.CategoryId == input.CategoryId)
            .WhereIF(input.IpId.HasValue, (product, category, ip) => product.IpId == input.IpId)
            .WhereIF(input.Recommend.HasValue, (product, category, ip) => product.IsRecommend == input.Recommend)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (product, category, ip) =>
                product.Name.Contains(keyword!) || product.Subtitle!.Contains(keyword!) || ip.Name.Contains(keyword!))
            .OrderBy((product, category, ip) => product.Sort, OrderByType.Desc)
            .OrderBy((product, category, ip) => product.IsRecommend, OrderByType.Desc)
            .OrderBy((product, category, ip) => product.CreatedAt, OrderByType.Desc)
            .Select((product, category, ip) => new MallProductDto
            {
                Id = product.Id,
                CategoryId = product.CategoryId,
                CategoryName = category.Name,
                IpId = product.IpId,
                IpName = ip.Name,
                Name = product.Name,
                Subtitle = product.Subtitle,
                Cover = product.Cover,
                SaleType = product.SaleType,
                MinPrice = SqlFunc.Subqueryable<MallSku>()
                    .Where(s => s.ProductId == product.Id && s.Enabled)
                    .Min(s => s.Price),
                MinDepositAmount = SqlFunc.Subqueryable<MallSku>()
                    .Where(s => s.ProductId == product.Id && s.Enabled && s.DepositAmount.HasValue)
                    .Min(s => s.DepositAmount),
                SoldCount = SqlFunc.Subqueryable<MallSku>()
                    .Where(s => s.ProductId == product.Id && s.Enabled)
                    .Sum(s => s.SoldCount),
                IsRecommend = product.IsRecommend,
                IsNew = product.IsNew,
                Favorited = false
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0 && userId.HasValue)
        {
            var productIds = items.Select(x => x.Id).ToList();
            var favoriteList = await db.Queryable<MallFavorite>()
                .Where(f => productIds.Contains(f.ProductId) && f.UserId == userId.Value)
                .Select(f => f.ProductId)
                .ToListAsync();
            var favoriteSet = new HashSet<Guid>(favoriteList);
            foreach (var item in items)
            {
                if (favoriteSet.Contains(item.Id))
                {
                    item.Favorited = true;
                }
            }
        }
        var benefit = await GetMemberBenefitAsync(userId);
        foreach (var item in items)
        {
            item.MemberDiscountRate = benefit.DiscountRate;
            item.MinMemberPrice = CalculateMemberPrice(item.MinPrice, item.MinDepositAmount, item.SaleType, benefit.DiscountRate);
        }
        return new PageResult<MallProductDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<MallProductDetailDto?> GetProductAsync(Guid id, Guid? userId)
    {
        var product = await db.Queryable<MallProduct, MallCategory, MallIp>((item, category, ip) => new object[]
            {
                JoinType.Inner, item.CategoryId == category.Id,
                JoinType.Left, item.IpId == ip.Id
            })
            .Where((item, category, ip) => item.Id == id && item.Status == MallProductStatuses.OnSale && category.Enabled)
            .Select((item, category, ip) => new MallProductDetailDto
            {
                Id = item.Id,
                CategoryId = item.CategoryId,
                CategoryName = category.Name,
                IpId = item.IpId,
                IpName = ip.Name,
                Name = item.Name,
                Subtitle = item.Subtitle,
                Cover = item.Cover,
                DetailContent = item.DetailContent,
                SaleType = item.SaleType,
                MinPrice = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == item.Id && s.Enabled).Min(s => s.Price),
                MinDepositAmount = SqlFunc.Subqueryable<MallSku>()
                    .Where(s => s.ProductId == item.Id && s.Enabled && s.DepositAmount.HasValue).Min(s => s.DepositAmount),
                SoldCount = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == item.Id && s.Enabled).Sum(s => s.SoldCount),
                IsRecommend = item.IsRecommend,
                IsNew = item.IsNew,
                Favorited = false
            }).FirstAsync();
        if (product == null) return null;
        if (userId.HasValue)
        {
            product.Favorited = await db.Queryable<MallFavorite>()
                .AnyAsync(f => f.ProductId == id && f.UserId == userId.Value);
        }
        var benefit = await GetMemberBenefitAsync(userId);
        product.MemberDiscountRate = benefit.DiscountRate;
        product.MinMemberPrice = CalculateMemberPrice(product.MinPrice, product.MinDepositAmount, product.SaleType, benefit.DiscountRate);
        product.Skus = await db.Queryable<MallSku>()
            .Where(x => x.ProductId == id && x.Enabled)
            .OrderBy(x => x.Sort)
            .Select(x => new MallSkuDto
            {
                Id = x.Id,
                SkuName = x.SkuName,
                SpecValuesJson = x.SpecValuesJson,
                Price = x.Price,
                MemberPrice = x.Price,
                MemberDiscountRate = 1m,
                OriginalPrice = x.OriginalPrice,
                AvailableStock = x.Stock - x.LockedStock,
                SoldCount = x.SoldCount,
                DepositAmount = x.DepositAmount,
                FinalAmount = x.FinalAmount,
                FinalPayStart = x.FinalPayStart,
                FinalPayEnd = x.FinalPayEnd
            }).ToListAsync();
        foreach (var sku in product.Skus)
        {
            sku.MemberDiscountRate = benefit.DiscountRate;
            sku.MemberPrice = CalculateMemberPrice(sku.Price, sku.DepositAmount, product.SaleType, benefit.DiscountRate);
        }
        return product;
    }

    public async Task<List<MallCartDto>> GetCartAsync(Guid userId)
    {
        var items = await db.Queryable<MallCart, MallSku, MallProduct>((cart, sku, product) => new object[]
            {
                JoinType.Inner, cart.SkuId == sku.Id,
                JoinType.Inner, sku.ProductId == product.Id
            })
            .Where((cart, sku, product) => cart.UserId == userId)
            .OrderBy((cart, sku, product) => cart.UpdatedAt, OrderByType.Desc)
            .OrderBy((cart, sku, product) => cart.CreatedAt, OrderByType.Desc)
            .Select((cart, sku, product) => new MallCartDto
            {
                Id = cart.Id,
                ProductId = product.Id,
                SkuId = sku.Id,
                ProductName = product.Name,
                SkuName = sku.SkuName,
                Cover = product.Cover,
                Price = sku.Price,
                MemberPrice = sku.Price,
                MemberDiscountRate = 1m,
                Quantity = cart.Quantity,
                AvailableStock = sku.Stock - sku.LockedStock,
                SaleType = product.SaleType,
                DepositAmount = sku.DepositAmount
            }).ToListAsync();
        var benefit = await GetMemberBenefitAsync(userId);
        foreach (var item in items)
        {
            item.MemberDiscountRate = benefit.DiscountRate;
            item.MemberPrice = CalculateMemberPrice(item.Price, item.DepositAmount, item.SaleType, benefit.DiscountRate);
        }
        return items;
    }

    public async Task SaveCartAsync(SaveMallCartInput input, Guid userId)
    {
        var sku = await GetSaleSkuAsync(input.SkuId);
        if (sku.Stock - sku.LockedStock < input.Quantity) throw new UserFriendlyException("商品库存不足。");
        var now = DateTime.UtcNow;
        var current = await db.Queryable<MallCart>().Where(x => x.UserId == userId && x.SkuId == input.SkuId).FirstAsync();
        if (current == null)
        {
            await db.Insertable(new MallCart
            {
                Id = IdGenerator.New(), UserId = userId, SkuId = input.SkuId,
                Quantity = input.Quantity, CreatedAt = now
            }).ExecuteCommandAsync();
            return;
        }
        await db.Updateable<MallCart>()
            .SetColumns(x => new MallCart { Quantity = input.Quantity, UpdatedAt = now })
            .Where(x => x.Id == current.Id).ExecuteCommandAsync();
    }

    public Task RemoveCartAsync(Guid skuId, Guid userId) => db.Deleteable<MallCart>()
        .Where(x => x.UserId == userId && x.SkuId == skuId).ExecuteCommandAsync();

    public async Task<ToggleMallFavoriteDto> ToggleFavoriteAsync(Guid productId, Guid userId)
    {
        if (!await db.Queryable<MallProduct>().AnyAsync(x => x.Id == productId && x.Status == MallProductStatuses.OnSale))
            throw new UserFriendlyException("商品不存在或已下架。");
        var row = await db.Queryable<MallFavorite>().Where(x => x.UserId == userId && x.ProductId == productId).FirstAsync();
        if (row != null)
        {
            await db.Deleteable<MallFavorite>().Where(x => x.Id == row.Id).ExecuteCommandAsync();
            return new ToggleMallFavoriteDto { Active = false };
        }
        await db.Insertable(new MallFavorite
        {
            Id = IdGenerator.New(), UserId = userId, ProductId = productId, CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return new ToggleMallFavoriteDto { Active = true };
    }

    public async Task<PageResult<MallProductDto>> GetFavoritesAsync(PageRequest input, Guid userId)
    {
        var query = db.Queryable<MallFavorite, MallProduct, MallCategory, MallIp>((favorite, product, category, ip) => new object[]
            {
                JoinType.Inner, favorite.ProductId == product.Id,
                JoinType.Inner, product.CategoryId == category.Id,
                JoinType.Left, product.IpId == ip.Id
            })
            .Where((favorite, product, category, ip) => favorite.UserId == userId && product.Status == MallProductStatuses.OnSale)
            .OrderBy((favorite, product, category, ip) => favorite.CreatedAt, OrderByType.Desc)
            .Select((favorite, product, category, ip) => new MallProductDto
            {
                Id = product.Id,
                CategoryId = product.CategoryId,
                CategoryName = category.Name,
                IpId = product.IpId,
                IpName = ip.Name,
                Name = product.Name,
                Subtitle = product.Subtitle,
                Cover = product.Cover,
                SaleType = product.SaleType,
                MinPrice = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == product.Id && s.Enabled).Min(s => s.Price),
                MinDepositAmount = SqlFunc.Subqueryable<MallSku>()
                    .Where(s => s.ProductId == product.Id && s.Enabled && s.DepositAmount.HasValue).Min(s => s.DepositAmount),
                SoldCount = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == product.Id && s.Enabled).Sum(s => s.SoldCount),
                IsRecommend = product.IsRecommend,
                IsNew = product.IsNew,
                Favorited = true
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var benefit = await GetMemberBenefitAsync(userId);
        foreach (var item in items)
        {
            item.MemberDiscountRate = benefit.DiscountRate;
            item.MinMemberPrice = CalculateMemberPrice(item.MinPrice, item.MinDepositAmount, item.SaleType, benefit.DiscountRate);
        }
        return new PageResult<MallProductDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<List<MallAddressDto>> GetAddressesAsync(Guid userId) => db.Queryable<MallAddress>()
        .Where(x => x.UserId == userId)
        .OrderBy(x => x.IsDefault, OrderByType.Desc)
        .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
        .OrderBy(x => x.CreatedAt, OrderByType.Desc)
        .Select(x => new MallAddressDto
        {
            Id = x.Id,
            ReceiverName = x.ReceiverName,
            Phone = x.Phone,
            CountryId = x.CountryId,
            Country = x.Country,
            ProvinceRegionId = x.ProvinceRegionId,
            CityRegionId = x.CityRegionId,
            DistrictRegionId = x.DistrictRegionId,
            Province = x.Province,
            City = x.City,
            District = x.District,
            Detail = x.Detail,
            PostalCode = x.PostalCode,
            IsDefault = x.IsDefault
        }).ToListAsync();

    public async Task<Guid> SaveAddressAsync(SaveMallAddressInput input, Guid userId)
    {
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var addressRegion = await ResolveAddressAsync(input);
        var current = input.Id.HasValue
            ? await db.Queryable<MallAddress>().Where(x => x.Id == id && x.UserId == userId).FirstAsync()
            : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("收货地址不存在。");
        await unitOfWork.BeginAsync();
        try
        {
            if (input.IsDefault)
            {
                await db.Updateable<MallAddress>().SetColumns(x => x.IsDefault == false)
                    .Where(x => x.UserId == userId && x.Id != id).ExecuteCommandAsync();
            }
            if (current == null)
            {
                await db.Insertable(new MallAddress
                {
                    Id = id, UserId = userId, ReceiverName = input.ReceiverName.Trim(), Phone = input.Phone.Trim(),
                    CountryId = addressRegion.CountryId, Country = addressRegion.Country,
                    ProvinceRegionId = addressRegion.ProvinceRegionId, CityRegionId = addressRegion.CityRegionId,
                    DistrictRegionId = addressRegion.DistrictRegionId,
                    Province = addressRegion.Province, City = addressRegion.City, District = addressRegion.District,
                    Detail = input.Detail.Trim(), PostalCode = Normalize(input.PostalCode), IsDefault = input.IsDefault,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<MallAddress>().SetColumns(x => new MallAddress
                {
                    ReceiverName = input.ReceiverName.Trim(), Phone = input.Phone.Trim(),
                    CountryId = addressRegion.CountryId, Country = addressRegion.Country,
                    ProvinceRegionId = addressRegion.ProvinceRegionId, CityRegionId = addressRegion.CityRegionId,
                    DistrictRegionId = addressRegion.DistrictRegionId,
                    Province = addressRegion.Province, City = addressRegion.City, District = addressRegion.District,
                    Detail = input.Detail.Trim(),
                    PostalCode = Normalize(input.PostalCode), IsDefault = input.IsDefault, UpdatedAt = now
                }).Where(x => x.Id == id && x.UserId == userId).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task DeleteAddressAsync(Guid id, Guid userId) => db.Deleteable<MallAddress>()
        .Where(x => x.Id == id && x.UserId == userId).ExecuteCommandAsync();

    public async Task<MallOrderPreviewDto> PreviewOrderAsync(PreviewMallOrderInput input, Guid userId)
    {
        var itemInputs = input.Items.GroupBy(x => x.SkuId).Select(x => new CreateMallOrderItemInput
        {
            SkuId = x.Key,
            Quantity = x.Sum(v => v.Quantity)
        }).ToList();
        if (itemInputs.Count == 0) throw new UserFriendlyException("订单商品不能为空。");

        var skuIds = itemInputs.Select(x => x.SkuId).ToList();
        var rows = await db.Queryable<MallSku, MallProduct>((sku, product) => new object[] { JoinType.Inner, sku.ProductId == product.Id })
            .Where((sku, product) => skuIds.Contains(sku.Id) && sku.Enabled && product.Status == MallProductStatuses.OnSale)
            .Select((sku, product) => new MallOrderSourceRow
            {
                SkuId = sku.Id, ProductId = product.Id, ProductName = product.Name, SkuName = sku.SkuName,
                Cover = product.Cover, SpecJson = sku.SpecValuesJson, Price = sku.Price, Stock = sku.Stock,
                LockedStock = sku.LockedStock, SaleType = product.SaleType, DepositAmount = sku.DepositAmount,
                FinalAmount = sku.FinalAmount, FinalPayStart = sku.FinalPayStart, FinalPayEnd = sku.FinalPayEnd
            }).ToListAsync();
        if (rows.Count != skuIds.Count) throw new UserFriendlyException("部分商品不存在或已下架。");

        var rowMap = rows.ToDictionary(x => x.SkuId);
        foreach (var item in itemInputs)
        {
            var source = rowMap[item.SkuId];
            if (source.Stock - source.LockedStock < item.Quantity)
                throw new UserFriendlyException($"{source.ProductName} 库存不足。");
        }

        var saleTypes = rows.Select(x => x.SaleType).Distinct().ToList();
        if (saleTypes.Count > 1) throw new UserFriendlyException("普通商品和预售商品请分开下单。");
        var saleType = saleTypes[0];
        var isPreorder = saleType == MallSaleTypes.Preorder;
        DateTime? finalPayStartAt = null;
        DateTime? finalPayEndAt = null;
        if (isPreorder)
        {
            if (rows.Any(x => !x.DepositAmount.HasValue || !x.FinalAmount.HasValue))
                throw new UserFriendlyException("预售商品定金或尾款配置不完整。");
            if (rows.Any(x => !x.FinalPayStart.HasValue || !x.FinalPayEnd.HasValue))
                throw new UserFriendlyException("预售商品尾款支付时间配置不完整。");
            finalPayStartAt = rows.Max(x => x.FinalPayStart!.Value);
            finalPayEndAt = rows.Min(x => x.FinalPayEnd!.Value);
            if (finalPayStartAt >= finalPayEndAt)
                throw new UserFriendlyException("订单商品的尾款支付时间没有重叠，请分开下单。");
        }

        var benefit = await GetMemberBenefitAsync(userId);
        var items = itemInputs.Select(x =>
        {
            var source = rowMap[x.SkuId];
            var memberPrice = CalculateMemberPrice(source.Price, source.DepositAmount, source.SaleType, benefit.DiscountRate);
            return new MallOrderPreviewItemDto
            {
                ProductId = source.ProductId,
                SkuId = source.SkuId,
                ProductName = source.ProductName,
                SkuName = source.SkuName,
                Cover = source.Cover,
                SpecJson = source.SpecJson,
                OriginalUnitPrice = source.Price,
                PayUnitPrice = memberPrice,
                DiscountAmount = (source.Price - memberPrice) * x.Quantity,
                DepositAmount = source.DepositAmount,
                FinalAmount = isPreorder ? memberPrice - source.DepositAmount!.Value : source.FinalAmount,
                Quantity = x.Quantity,
                AvailableStock = source.Stock - source.LockedStock,
                TotalAmount = memberPrice * x.Quantity
            };
        }).ToList();
        var originalAmount = items.Sum(x => x.OriginalUnitPrice * x.Quantity);
        var totalAmount = items.Sum(x => x.TotalAmount);
        return new MallOrderPreviewDto
        {
            MemberLevel = benefit.Level,
            MemberDiscountRate = benefit.DiscountRate,
            OriginalAmount = originalAmount,
            MemberDiscountAmount = originalAmount - totalAmount,
            TotalAmount = totalAmount,
            PayableAmount = isPreorder ? items.Sum(x => x.DepositAmount!.Value * x.Quantity) : totalAmount,
            SaleType = saleType,
            FinalPayStartAt = finalPayStartAt,
            FinalPayEndAt = finalPayEndAt,
            Items = items
        };
    }

    public async Task<Guid> CreateOrderAsync(CreateMallOrderInput input, Guid userId)
    {
        var address = await db.Queryable<MallAddress>().Where(x => x.Id == input.AddressId && x.UserId == userId).FirstAsync();
        if (address == null) throw new UserFriendlyException("收货地址不存在。");
        var itemInputs = input.Items.GroupBy(x => x.SkuId).Select(x => new CreateMallOrderItemInput
        {
            SkuId = x.Key,
            Quantity = x.Sum(v => v.Quantity)
        }).ToList();
        if (itemInputs.Count == 0) throw new UserFriendlyException("订单商品不能为空。");
        var skuIds = itemInputs.Select(x => x.SkuId).ToList();
        var rows = await db.Queryable<MallSku, MallProduct>((sku, product) => new object[] { JoinType.Inner, sku.ProductId == product.Id })
            .Where((sku, product) => skuIds.Contains(sku.Id) && sku.Enabled && product.Status == MallProductStatuses.OnSale)
            .Select((sku, product) => new MallOrderSourceRow
            {
                SkuId = sku.Id, ProductId = product.Id, ProductName = product.Name, SkuName = sku.SkuName,
                Cover = product.Cover, SpecJson = sku.SpecValuesJson, Price = sku.Price, Stock = sku.Stock,
                LockedStock = sku.LockedStock, SaleType = product.SaleType, DepositAmount = sku.DepositAmount,
                FinalAmount = sku.FinalAmount, FinalPayStart = sku.FinalPayStart, FinalPayEnd = sku.FinalPayEnd
            }).ToListAsync();
        if (rows.Count != skuIds.Count) throw new UserFriendlyException("部分商品不存在或已下架。");
        var rowMap = rows.ToDictionary(x => x.SkuId);
        foreach (var item in itemInputs)
        {
            var source = rowMap[item.SkuId];
            if (source.Stock - source.LockedStock < item.Quantity) throw new UserFriendlyException($"{source.ProductName} 库存不足。");
        }
        var saleTypes = rows.Select(x => x.SaleType).Distinct().ToList();
        if (saleTypes.Count > 1) throw new UserFriendlyException("普通商品和预售商品请分开下单。");

        var isPreorder = saleTypes[0] == MallSaleTypes.Preorder;
        if (isPreorder && rows.Any(x => !x.DepositAmount.HasValue || !x.FinalAmount.HasValue))
            throw new UserFriendlyException("预售商品定金或尾款配置不完整。");
        DateTime? finalPayStartAt = null;
        DateTime? finalPayEndAt = null;
        if (isPreorder)
        {
            if (rows.Any(x => !x.FinalPayStart.HasValue || !x.FinalPayEnd.HasValue))
                throw new UserFriendlyException("预售商品尾款支付时间配置不完整。");
            finalPayStartAt = rows.Max(x => x.FinalPayStart!.Value);
            finalPayEndAt = rows.Min(x => x.FinalPayEnd!.Value);
            if (finalPayStartAt >= finalPayEndAt)
                throw new UserFriendlyException("订单商品的尾款支付时间没有重叠，请分开下单。");
        }
        var benefit = await GetMemberBenefitAsync(userId);
        var orderId = IdGenerator.New();
        var now = DateTime.UtcNow;
        var originalAmount = itemInputs.Sum(x => rowMap[x.SkuId].Price * x.Quantity);
        var itemPrices = itemInputs.ToDictionary(x => x.SkuId, x =>
        {
            var source = rowMap[x.SkuId];
            var memberPrice = CalculateMemberPrice(source.Price, source.DepositAmount, source.SaleType, benefit.DiscountRate);
            var finalAmount = isPreorder ? memberPrice - source.DepositAmount!.Value : source.FinalAmount;
            return new MallItemPrice(memberPrice, finalAmount);
        });
        var totalAmount = itemInputs.Sum(x => itemPrices[x.SkuId].PayUnitPrice * x.Quantity);
        var memberDiscountAmount = originalAmount - totalAmount;
        var payableAmount = isPreorder
            ? itemInputs.Sum(x => rowMap[x.SkuId].DepositAmount!.Value * x.Quantity)
            : totalAmount;
        var order = new MallOrder
        {
            Id = orderId,
            OrderNo = $"M{now:yyyyMMddHHmmss}{orderId.ToString("N")[..8].ToUpperInvariant()}",
            UserId = userId,
            AddressId = address.Id,
            ReceiverName = address.ReceiverName,
            ReceiverPhone = address.Phone,
            ReceiverAddress = BuildAddress(address),
            OriginalAmount = originalAmount,
            MemberDiscountAmount = memberDiscountAmount,
            MemberLevel = benefit.Level,
            MemberDiscountRate = benefit.DiscountRate,
            TotalAmount = totalAmount,
            PayableAmount = payableAmount,
            PaidAmount = 0,
            OrderStatus = MallOrderStatuses.PendingPayment,
            PaymentStatus = MallPaymentStatuses.Unpaid,
            PreorderStatus = isPreorder ? MallPreorderStatuses.DepositPending : MallPreorderStatuses.None,
            Remark = Normalize(input.Remark),
            ExpireAt = now.AddMinutes(30),
            FinalPayStartAt = finalPayStartAt,
            FinalPayEndAt = finalPayEndAt,
            CreatedAt = now
        };
        var items = itemInputs.Select(x =>
        {
            var source = rowMap[x.SkuId];
            var price = itemPrices[x.SkuId];
            return new MallOrderItem
            {
                Id = IdGenerator.New(), OrderId = orderId, ProductId = source.ProductId, SkuId = source.SkuId,
                ProductName = source.ProductName, SkuName = source.SkuName, Cover = source.Cover, SpecJson = source.SpecJson,
                OriginalUnitPrice = source.Price, PayUnitPrice = price.PayUnitPrice,
                DiscountAmount = (source.Price - price.PayUnitPrice) * x.Quantity,
                UnitPrice = price.PayUnitPrice, DepositAmount = source.DepositAmount, FinalAmount = price.FinalAmount,
                Quantity = x.Quantity, TotalAmount = price.PayUnitPrice * x.Quantity
            };
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            var quantityMap = itemInputs.ToDictionary(x => x.SkuId, x => x.Quantity);
            var reserved = await MallStockCommands.ReserveAsync(db, quantityMap);
            if (reserved != quantityMap.Count) throw new UserFriendlyException("商品库存发生变化，请重新提交订单。");
            await db.Insertable(order).ExecuteCommandAsync();
            await db.Insertable(items).ExecuteCommandAsync();
            await db.Deleteable<MallCart>().Where(x => x.UserId == userId && skuIds.Contains(x.SkuId)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return orderId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<MallOrderDto>> GetOrdersAsync(MallOrderQuery input, Guid userId)
    {
        var query = db.Queryable<MallOrder>().Where(x => x.UserId == userId)
            .WhereIF(input.Status.HasValue, x => x.OrderStatus == input.Status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var orders = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var result = orders.Select(MapOrder).ToList();
        await FillOrderItemsAsync(result);
        await FillOrderAfterSalesAsync(result, userId);
        return new PageResult<MallOrderDto>(result, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<MallOrderDetailDto?> GetOrderAsync(Guid id, Guid userId)
    {
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id && x.UserId == userId).FirstAsync();
        if (order == null) return null;
        var dto = new MallOrderDetailDto
        {
            Id = order.Id, OrderNo = order.OrderNo, OriginalAmount = order.OriginalAmount,
            MemberDiscountAmount = order.MemberDiscountAmount, MemberLevel = order.MemberLevel,
            MemberDiscountRate = order.MemberDiscountRate, TotalAmount = order.TotalAmount, PayableAmount = order.PayableAmount,
            PaidAmount = order.PaidAmount, RefundedAmount = order.RefundedAmount,
            OrderStatus = order.OrderStatus, PaymentStatus = order.PaymentStatus,
            PreorderStatus = order.PreorderStatus, ExpireAt = order.ExpireAt,
            FinalPayStartAt = order.FinalPayStartAt, FinalPayEndAt = order.FinalPayEndAt,
            CreatedAt = order.CreatedAt, ShippedAt = order.ShippedAt,
            ReceiverName = order.ReceiverName, ReceiverPhone = order.ReceiverPhone, ReceiverAddress = order.ReceiverAddress,
            Remark = order.Remark
        };
        var list = new List<MallOrderDto> { dto };
        await FillOrderItemsAsync(list);
        await FillOrderAfterSalesAsync(list, userId);
        dto.Items = list[0].Items;
        dto.AfterSaleId = list[0].AfterSaleId;

        dto.AfterSaleType = list[0].AfterSaleType;
        dto.AfterSaleStatus = list[0].AfterSaleStatus;
        dto.Delivery = await db.Queryable<MallDelivery>().Where(x => x.OrderId == id)
            .Select(x => new MallDeliveryDto
            {
                DeliveryCompanyId = x.DeliveryCompanyId, Company = x.Company,
                TrackingNo = x.TrackingNo, ShippedAt = x.ShippedAt
            }).FirstAsync();
        return dto;
    }

    public async Task CancelOrderAsync(Guid id, Guid userId)
    {
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id && x.UserId == userId).FirstAsync();
        if (order == null) return;
        if (order.OrderStatus != MallOrderStatuses.PendingPayment)
            throw new UserFriendlyException("当前订单状态不能取消。");
        var items = await db.Queryable<MallOrderItem>().Where(x => x.OrderId == id).ToListAsync();
        await unitOfWork.BeginAsync();
        try
        {
            var orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
            {
                OrderStatus = MallOrderStatuses.Canceled,
                CanceledAt = DateTime.UtcNow
            }).Where(x => x.Id == id && x.UserId == userId &&
                        x.OrderStatus == MallOrderStatuses.PendingPayment &&
                        x.PaymentStatus == MallPaymentStatuses.Unpaid).ExecuteCommandAsync();
            if (orderAffected == 0) throw new UserFriendlyException("订单状态已变化，请刷新后重试。");

            var quantityMap = items.ToDictionary(x => x.SkuId, x => x.Quantity);
            var released = await MallStockCommands.ReleaseAsync(db, quantityMap);
            if (released != quantityMap.Count) throw new UserFriendlyException("订单库存状态异常，无法取消。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task CompleteOrderAsync(Guid id, Guid userId)
    {
        if (await HasActiveAfterSaleAsync(id))
            throw new UserFriendlyException("订单存在处理中的售后申请，不能确认收货。");
        var affected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
        {
            OrderStatus = MallOrderStatuses.Completed,
            CompletedAt = DateTime.UtcNow
        }).Where(x => x.Id == id && x.UserId == userId && x.OrderStatus == MallOrderStatuses.Shipped).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("当前订单状态不能确认收货。");
    }

    public async Task PayWithBalanceAsync(Guid id, Guid userId)
    {
        if (await HasActiveAfterSaleAsync(id))
            throw new UserFriendlyException("订单存在处理中的售后申请，不能继续支付。");
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id && x.UserId == userId).FirstAsync();
        if (order == null) throw new UserFriendlyException("订单不存在。");
        if (order.OrderStatus is not (MallOrderStatuses.PendingPayment or MallOrderStatuses.PendingFinalPayment))
            throw new UserFriendlyException("当前订单状态不能支付。");
        var now = DateTime.UtcNow;
        if (order.OrderStatus == MallOrderStatuses.PendingPayment && order.ExpireAt.HasValue && order.ExpireAt <= now)
            throw new UserFriendlyException("订单已超时，请刷新订单状态。");

        var stage = order.PreorderStatus switch
        {
            MallPreorderStatuses.None => MallPaymentStages.Full,
            MallPreorderStatuses.DepositPending => MallPaymentStages.Deposit,
            MallPreorderStatuses.WaitingFinal or MallPreorderStatuses.FinalPending => MallPaymentStages.Final,
            _ => throw new UserFriendlyException("当前预售状态不能支付。")
        };
        if (stage == MallPaymentStages.Final)
        {
            if (order.FinalPayStartAt.HasValue && now < order.FinalPayStartAt.Value)
                throw new UserFriendlyException("尚未到尾款支付时间。");
            if (order.FinalPayEndAt.HasValue && now > order.FinalPayEndAt.Value)
                throw new UserFriendlyException("尾款支付时间已结束，请刷新订单状态。");
        }
        var amount = order.PayableAmount;
        if (amount <= 0) throw new UserFriendlyException("当前订单无需支付。");
        var items = await db.Queryable<MallOrderItem>().Where(x => x.OrderId == id).ToListAsync();

        await unitOfWork.BeginAsync();
        try
        {
            int orderAffected;
            var newPaidAmount = order.PaidAmount + amount;
            if (stage == MallPaymentStages.Full)
            {
                orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PaymentStatus = MallPaymentStatuses.Paid,
                    OrderStatus = MallOrderStatuses.PendingShipment, PaidAt = now
                }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingPayment &&
                            x.PaymentStatus == MallPaymentStatuses.Unpaid &&
                            (!x.ExpireAt.HasValue || x.ExpireAt > now)).ExecuteCommandAsync();
            }
            else if (stage == MallPaymentStages.Deposit)
            {
                var finalAmount = items.Sum(x => (x.FinalAmount ?? 0) * x.Quantity);
                orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PayableAmount = finalAmount, PaymentStatus = MallPaymentStatuses.Partial,
                    OrderStatus = MallOrderStatuses.PendingFinalPayment, PreorderStatus = MallPreorderStatuses.WaitingFinal,
                    PaidAt = now, ExpireAt = order.FinalPayEndAt
                }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingPayment &&
                            x.PaymentStatus == MallPaymentStatuses.Unpaid &&
                            x.PreorderStatus == MallPreorderStatuses.DepositPending &&
                            (!x.ExpireAt.HasValue || x.ExpireAt > now)).ExecuteCommandAsync();
            }
            else
            {
                orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PaymentStatus = MallPaymentStatuses.Paid,
                    OrderStatus = MallOrderStatuses.PendingShipment, PreorderStatus = MallPreorderStatuses.Completed,
                    PaidAt = now
                }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingFinalPayment &&
                            x.PaymentStatus == MallPaymentStatuses.Partial &&
                            (x.PreorderStatus == MallPreorderStatuses.WaitingFinal || x.PreorderStatus == MallPreorderStatuses.FinalPending) &&
                            (!x.FinalPayStartAt.HasValue || x.FinalPayStartAt <= now) &&
                            (!x.FinalPayEndAt.HasValue || x.FinalPayEndAt >= now))
                    .ExecuteCommandAsync();
            }
            if (orderAffected == 0) throw new UserFriendlyException("订单状态已变化，请刷新后重试。");

            var affected = await db.Updateable<MemberAccount>()
                .SetColumns(x => new MemberAccount { Balance = x.Balance - amount, UpdatedAt = now })
                .Where(x => x.UserId == userId && x.Balance >= amount)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("账户余额不足。");

            var account = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
            await db.Insertable(new MemberAccountFlow
            {
                Id = IdGenerator.New(),
                UserId = userId,
                AssetType = MemberAssetTypes.Balance,
                ChangeAmount = -amount,
                BalanceAfter = account.Balance,
                BizType = MemberAccountBizTypes.MallOrder,
                BizId = order.Id,
                Remark = $"商城订单 {order.OrderNo}",
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new MallPayment
            {
                Id = IdGenerator.New(), OrderId = id, Stage = stage, Provider = "balance", Amount = amount,
                Status = MallPaymentStatuses.Paid, PaidAt = now, CreatedAt = now
            }).ExecuteCommandAsync();

            if (stage is MallPaymentStages.Full or MallPaymentStages.Final)
                await ConsumeLockedStockAsync(items);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PaySimulatedAsync(Guid id, Guid userId)
    {
        if (await HasActiveAfterSaleAsync(id))
            throw new UserFriendlyException("订单存在处理中的售后申请，不能继续支付。");
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id && x.UserId == userId).FirstAsync();
        if (order == null) throw new UserFriendlyException("订单不存在。");
        if (order.OrderStatus is not (MallOrderStatuses.PendingPayment or MallOrderStatuses.PendingFinalPayment))
            throw new UserFriendlyException("当前订单状态不能支付。");
        var now = DateTime.UtcNow;
        if (order.OrderStatus == MallOrderStatuses.PendingPayment && order.ExpireAt.HasValue && order.ExpireAt <= now)
            throw new UserFriendlyException("订单已超时，请刷新订单状态。");

        var stage = order.PreorderStatus switch
        {
            MallPreorderStatuses.None => MallPaymentStages.Full,
            MallPreorderStatuses.DepositPending => MallPaymentStages.Deposit,
            MallPreorderStatuses.WaitingFinal or MallPreorderStatuses.FinalPending => MallPaymentStages.Final,
            _ => throw new UserFriendlyException("当前预售状态不能支付。")
        };
        if (stage == MallPaymentStages.Final)
        {
            if (order.FinalPayStartAt.HasValue && now < order.FinalPayStartAt.Value)
                throw new UserFriendlyException("尚未到尾款支付时间。");
            if (order.FinalPayEndAt.HasValue && now > order.FinalPayEndAt.Value)
                throw new UserFriendlyException("尾款支付时间已结束，请刷新订单状态。");
        }
        var amount = order.PayableAmount;
        var items = await db.Queryable<MallOrderItem>().Where(x => x.OrderId == id).ToListAsync();

        await unitOfWork.BeginAsync();
        try
        {
            var newPaidAmount = order.PaidAmount + amount;
            int affected;
            if (stage == MallPaymentStages.Full)
            {
                affected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PaymentStatus = MallPaymentStatuses.Paid,
                    OrderStatus = MallOrderStatuses.PendingShipment, PaidAt = now
                }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingPayment && x.PaymentStatus == MallPaymentStatuses.Unpaid).ExecuteCommandAsync();
            }
            else if (stage == MallPaymentStages.Deposit)
            {
                var finalAmount = items.Sum(x => (x.FinalAmount ?? 0) * x.Quantity);
                affected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PayableAmount = finalAmount, PaymentStatus = MallPaymentStatuses.Partial,
                    OrderStatus = MallOrderStatuses.PendingFinalPayment, PreorderStatus = MallPreorderStatuses.WaitingFinal,
                    PaidAt = now, ExpireAt = order.FinalPayEndAt
                }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingPayment && x.PaymentStatus == MallPaymentStatuses.Unpaid).ExecuteCommandAsync();
            }
            else
            {
                affected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PaymentStatus = MallPaymentStatuses.Paid,
                    OrderStatus = MallOrderStatuses.PendingShipment, PreorderStatus = MallPreorderStatuses.Completed,
                    PaidAt = now
                }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingFinalPayment && x.PaymentStatus == MallPaymentStatuses.Partial).ExecuteCommandAsync();
            }
            if (affected == 0) throw new UserFriendlyException("订单状态已变化，请刷新后重试。");

            await db.Insertable(new MallPayment
            {
                Id = IdGenerator.New(), OrderId = id, Stage = stage, Provider = "simulated",
                TransactionNo = $"SIM-{IdGenerator.New():N}", Amount = amount,
                Status = MallPaymentStatuses.Paid, PaidAt = now, CreatedAt = now
            }).ExecuteCommandAsync();
            if (stage is MallPaymentStages.Full or MallPaymentStages.Final)
                await ConsumeLockedStockAsync(items);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<MallAfterSaleDto>> GetAfterSalesAsync(MallAfterSaleQuery input, Guid userId)
    {
        var query = db.Queryable<MallAfterSale, MallOrder>((a, o) => new object[] { JoinType.Inner, a.OrderId == o.Id })
            .Where((a, o) => a.UserId == userId)
            .WhereIF(input.Status.HasValue, (a, o) => a.Status == input.Status)
            .OrderBy((a, o) => a.CreatedAt, OrderByType.Desc)
            .Select((a, o) => new MallAfterSaleDto
            {
                Id = a.Id, AfterSaleNo = a.AfterSaleNo, OrderId = a.OrderId, OrderNo = o.OrderNo,
                OrderStatus = o.OrderStatus,
                UserId = a.UserId, Type = a.Type, Status = a.Status, Reason = a.Reason,
                RefundAmount = a.RefundAmount, AdminRemark = a.AdminRemark, CreatedAt = a.CreatedAt,
                HandledAt = a.HandledAt, RefundedAt = a.RefundedAt, CanceledAt = a.CanceledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillAfterSaleItemSummariesAsync(items);
        return new PageResult<MallAfterSaleDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<MallAfterSaleDetailDto?> GetAfterSaleAsync(Guid id, Guid userId)
    {
        var item = await db.Queryable<MallAfterSale, MallOrder>((a, o) => new object[] { JoinType.Inner, a.OrderId == o.Id })
            .Where((a, o) => a.Id == id && a.UserId == userId)
            .Select((a, o) => new MallAfterSaleDetailDto
            {
                Id = a.Id, AfterSaleNo = a.AfterSaleNo, OrderId = a.OrderId, OrderNo = o.OrderNo,
                OrderStatus = o.OrderStatus,
                UserId = a.UserId, Type = a.Type, Status = a.Status, Reason = a.Reason,
                RefundAmount = a.RefundAmount, AdminRemark = a.AdminRemark, CreatedAt = a.CreatedAt,
                HandledAt = a.HandledAt, RefundedAt = a.RefundedAt, CanceledAt = a.CanceledAt
            }).FirstAsync();
        if (item == null) return null;
        await FillAfterSaleItemSummariesAsync([item]);
        item.Refunds = await db.Queryable<MallRefund>().Where(x => x.AfterSaleId == id)
            .OrderBy(x => x.RefundedAt)
            .Select(x => new MallRefundDto { Id = x.Id, Provider = x.Provider, Amount = x.Amount, TransactionNo = x.TransactionNo, RefundedAt = x.RefundedAt })
            .ToListAsync();
        return item;
    }

    public async Task<Guid> CreateAfterSaleAsync(Guid orderId, CreateMallAfterSaleInput input, Guid userId)
    {
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == orderId && x.UserId == userId).FirstAsync();
        if (order == null) throw new UserFriendlyException("订单不存在。");
        if (order.OrderStatus is not (MallOrderStatuses.PendingFinalPayment or MallOrderStatuses.PendingShipment or MallOrderStatuses.Shipped or MallOrderStatuses.Completed))
            throw new UserFriendlyException("当前订单状态不能申请售后。");
        var refundAmount = order.PaidAmount - order.RefundedAmount;
        if (refundAmount <= 0) throw new UserFriendlyException("当前订单没有可退款金额。");
        if (await db.Queryable<MallAfterSale>().AnyAsync(x => x.OrderId == orderId && (x.Status == MallAfterSaleStatuses.Pending || x.Status == MallAfterSaleStatuses.Approved)))
            throw new UserFriendlyException("该订单已有处理中的售后申请。");

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await db.Insertable(new MallAfterSale
        {
            Id = id, AfterSaleNo = $"A{now:yyyyMMddHHmmss}{id.ToString("N")[..8].ToUpperInvariant()}",
            OrderId = orderId, UserId = userId,
            Type = order.OrderStatus is MallOrderStatuses.Shipped or MallOrderStatuses.Completed ? MallAfterSaleTypes.ReturnRefund : MallAfterSaleTypes.Refund,
            Status = MallAfterSaleStatuses.Pending, Reason = input.Reason.Trim(), RefundAmount = refundAmount, CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task CancelAfterSaleAsync(Guid id, Guid userId)
    {
        var affected = await db.Updateable<MallAfterSale>().SetColumns(x => new MallAfterSale
        {
            Status = MallAfterSaleStatuses.Canceled, CanceledAt = DateTime.UtcNow
        }).Where(x => x.Id == id && x.UserId == userId && x.Status == MallAfterSaleStatuses.Pending).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("当前售后状态不能取消。");
    }

    private Task<bool> HasActiveAfterSaleAsync(Guid orderId) => db.Queryable<MallAfterSale>()
        .AnyAsync(x => x.OrderId == orderId &&
            (x.Status == MallAfterSaleStatuses.Pending || x.Status == MallAfterSaleStatuses.Approved));

    private async Task<MallSku> GetSaleSkuAsync(Guid skuId)
    {
        var sku = await db.Queryable<MallSku, MallProduct>((item, product) => new object[] { JoinType.Inner, item.ProductId == product.Id })
            .Where((item, product) => item.Id == skuId && item.Enabled && product.Status == MallProductStatuses.OnSale)
            .Select((item, product) => item).FirstAsync();
        return sku ?? throw new UserFriendlyException("商品规格不存在或已下架。");
    }

    private async Task FillOrderItemsAsync(List<MallOrderDto> orders)
    {
        if (orders.Count == 0) return;
        var orderIds = orders.Select(x => x.Id).ToList();
        var items = await db.Queryable<MallOrderItem>().Where(x => orderIds.Contains(x.OrderId)).ToListAsync();
        var groups = items.GroupBy(x => x.OrderId).ToDictionary(x => x.Key, x => x.Select(MapOrderItem).ToList());
        foreach (var order in orders) order.Items = groups.GetValueOrDefault(order.Id) ?? [];
    }

    private async Task FillAfterSaleItemSummariesAsync(List<MallAfterSaleDto> afterSales)
    {
        if (afterSales.Count == 0) return;
        var orderIds = afterSales.Select(x => x.OrderId).Distinct().ToList();
        var rows = await db.Queryable<MallOrderItem>()
            .Where(x => orderIds.Contains(x.OrderId))
            .OrderBy(x => x.Id)
            .Select(x => new { x.Id, x.OrderId, x.ProductName, x.SkuName, x.Cover, x.Quantity })
            .ToListAsync();
        var groups = rows.GroupBy(x => x.OrderId).ToDictionary(x => x.Key, x => x.ToList());
        foreach (var afterSale in afterSales)
        {
            if (!groups.TryGetValue(afterSale.OrderId, out var items) || items.Count == 0) continue;
            var first = items[0];
            afterSale.FirstItemName = string.IsNullOrWhiteSpace(first.SkuName) || first.SkuName == first.ProductName
                ? first.ProductName
                : $"{first.ProductName} / {first.SkuName}";
            afterSale.FirstItemCover = first.Cover;
            afterSale.ItemCount = items.Count;
            afterSale.TotalQuantity = items.Sum(x => x.Quantity);
        }
    }

    private async Task FillOrderAfterSalesAsync(List<MallOrderDto> orders, Guid userId)
    {
        if (orders.Count == 0) return;
        var orderIds = orders.Select(x => x.Id).ToList();
        var rows = await db.Queryable<MallAfterSale>()
            .Where(x => x.UserId == userId && orderIds.Contains(x.OrderId))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new { x.Id, x.OrderId, x.Type, x.Status })
            .ToListAsync();
        var map = rows.GroupBy(x => x.OrderId).ToDictionary(x => x.Key, x => x.First());
        foreach (var order in orders)
        {
            if (!map.TryGetValue(order.Id, out var afterSale)) continue;
            order.AfterSaleType = afterSale.Type;
            order.AfterSaleId = afterSale.Id;

            order.AfterSaleStatus = afterSale.Status;
        }
    }

    private static MallOrderDto MapOrder(MallOrder order) => new()
    {
        Id = order.Id, OrderNo = order.OrderNo, OriginalAmount = order.OriginalAmount,
        MemberDiscountAmount = order.MemberDiscountAmount, MemberLevel = order.MemberLevel,
        MemberDiscountRate = order.MemberDiscountRate, TotalAmount = order.TotalAmount, PayableAmount = order.PayableAmount,
        PaidAmount = order.PaidAmount, RefundedAmount = order.RefundedAmount,
        OrderStatus = order.OrderStatus, PaymentStatus = order.PaymentStatus,
        PreorderStatus = order.PreorderStatus, ExpireAt = order.ExpireAt,
        FinalPayStartAt = order.FinalPayStartAt, FinalPayEndAt = order.FinalPayEndAt,
        CreatedAt = order.CreatedAt, ShippedAt = order.ShippedAt
    };

    private static MallOrderItemDto MapOrderItem(MallOrderItem item) => new()
    {
        ProductId = item.ProductId, SkuId = item.SkuId, ProductName = item.ProductName, SkuName = item.SkuName,
        Cover = item.Cover, SpecJson = item.SpecJson, OriginalUnitPrice = item.OriginalUnitPrice,
        PayUnitPrice = item.PayUnitPrice, DiscountAmount = item.DiscountAmount,
        UnitPrice = item.UnitPrice, DepositAmount = item.DepositAmount,
        FinalAmount = item.FinalAmount, Quantity = item.Quantity, TotalAmount = item.TotalAmount
    };

    private async Task ConsumeLockedStockAsync(List<MallOrderItem> items)
    {
        var quantityMap = items.ToDictionary(x => x.SkuId, x => x.Quantity);
        var consumed = await MallStockCommands.ConsumeAsync(db, quantityMap);
        if (consumed != quantityMap.Count) throw new UserFriendlyException("库存状态异常，支付失败。");
    }

    private async Task<MemberBenefit> GetMemberBenefitAsync(Guid? userId)
    {
        var isSuper = false;
        if (userId.HasValue)
        {
            var profile = await db.Queryable<MemberProfile>().Where(x => x.UserId == userId.Value).FirstAsync();
            isSuper = profile?.Level == MemberLevels.Super &&
                (!profile.SuperExpiresAt.HasValue || profile.SuperExpiresAt > DateTime.UtcNow);
        }
        var level = isSuper ? MemberLevels.Super : MemberLevels.Normal;
        var key = isSuper ? "member.super.mall_discount" : "member.normal.mall_discount";
        var value = await db.Queryable<SConfig>()
            .Where(x => x.ConfigKey == key && x.Enabled)
            .Select(x => x.ConfigValue)
            .FirstAsync();
        var rate = decimal.TryParse(value, out var configuredRate) && configuredRate > 0 && configuredRate <= 1
            ? configuredRate
            : isSuper ? 0.95m : 1m;
        return new MemberBenefit(level, rate);
    }

    private static decimal CalculateMemberPrice(decimal price, decimal? depositAmount, short saleType, decimal rate)
    {
        var discounted = decimal.Round(price * rate, 2, MidpointRounding.AwayFromZero);
        if (saleType == MallSaleTypes.Preorder && depositAmount.HasValue)
            return Math.Max(depositAmount.Value, discounted);
        return discounted;
    }

    private async Task<ResolvedAddress> ResolveAddressAsync(SaveMallAddressInput input)
    {
        var regionIds = new[] { input.ProvinceRegionId, input.CityRegionId, input.DistrictRegionId }
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .Distinct()
            .ToList();
        var regions = regionIds.Count == 0
            ? []
            : await db.Queryable<MallRegion>().Where(x => regionIds.Contains(x.Id) && x.Enabled).ToListAsync();
        if (regions.Count != regionIds.Count) throw new UserFriendlyException("部分行政区划不存在或已停用。");
        var regionMap = regions.ToDictionary(x => x.Id);
        var province = input.ProvinceRegionId.HasValue ? regionMap[input.ProvinceRegionId.Value] : null;
        var city = input.CityRegionId.HasValue ? regionMap[input.CityRegionId.Value] : null;
        var district = input.DistrictRegionId.HasValue ? regionMap[input.DistrictRegionId.Value] : null;

        if (province != null && (province.Level != 1 || province.ParentId.HasValue))
            throw new UserFriendlyException("省/州级行政区划无效。");
        if (city != null && (province == null || city.Level != 2 || city.ParentId != province.Id))
            throw new UserFriendlyException("城市与省/州级行政区划不匹配。");
        if (district != null && (city == null || district.Level != 3 || district.ParentId != city.Id))
            throw new UserFriendlyException("区县与城市行政区划不匹配。");

        var regionCountryId = province?.CountryId ?? city?.CountryId ?? district?.CountryId;
        if (regions.Any(x => regionCountryId.HasValue && x.CountryId != regionCountryId.Value))
            throw new UserFriendlyException("行政区划所属国家不一致。");
        var countryId = input.CountryId ?? regionCountryId;
        if (input.CountryId.HasValue && regionCountryId.HasValue && input.CountryId.Value != regionCountryId.Value)
            throw new UserFriendlyException("国家与行政区划不匹配。");

        MallCountry? country = null;
        if (countryId.HasValue)
        {
            country = await db.Queryable<MallCountry>().Where(x => x.Id == countryId.Value && x.Enabled).FirstAsync();
            if (country == null) throw new UserFriendlyException("国家不存在或已停用。");
        }

        var provinceName = province?.Name ?? Normalize(input.Province);
        var cityName = city?.Name ?? Normalize(input.City);
        if (string.IsNullOrWhiteSpace(provinceName) || string.IsNullOrWhiteSpace(cityName))
            throw new UserFriendlyException("省/州和城市不能为空。");

        return new ResolvedAddress(
            countryId,
            country?.Name,
            province?.Id,
            city?.Id,
            district?.Id,
            provinceName,
            cityName,
            district?.Name ?? Normalize(input.District));
    }

    private static string BuildAddress(MallAddress address) =>
        string.Join(" ", new[] { address.Country, address.Province, address.City, address.District, address.Detail }
            .Where(x => !string.IsNullOrWhiteSpace(x)));

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private sealed class MallOrderSourceRow
    {
        public Guid SkuId { get; set; }
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string SkuName { get; set; } = string.Empty;
        public string? Cover { get; set; }
        public string? SpecJson { get; set; }
        public decimal Price { get; set; }
        public int Stock { get; set; }
        public int LockedStock { get; set; }
        public short SaleType { get; set; }
        public decimal? DepositAmount { get; set; }
        public decimal? FinalAmount { get; set; }
        public DateTime? FinalPayStart { get; set; }
        public DateTime? FinalPayEnd { get; set; }
    }

    private sealed record MemberBenefit(string Level, decimal DiscountRate);
    private sealed record MallItemPrice(decimal PayUnitPrice, decimal? FinalAmount);
    private sealed record ResolvedAddress(
        Guid? CountryId,
        string? Country,
        Guid? ProvinceRegionId,
        Guid? CityRegionId,
        Guid? DistrictRegionId,
        string Province,
        string City,
        string? District);
}

