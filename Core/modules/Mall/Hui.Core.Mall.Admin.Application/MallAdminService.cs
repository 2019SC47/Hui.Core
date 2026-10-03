using Hui.Core.Identifiers;
using Hui.Core.Mall;
using Hui.Core.Mall.Entities;
using Hui.Core.Member;
using Hui.Core.Member.Entities;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Mall.Admin;

public sealed class MallAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork, ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    public Task<List<MallCategoryDto>> GetCategoriesAsync() => db.Queryable<MallCategory>()
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new MallCategoryDto
        {
            Id = x.Id, ParentId = x.ParentId, Name = x.Name, Icon = x.Icon, Sort = x.Sort
        }).ToListAsync();

    public async Task<Guid> SaveCategoryAsync(SaveMallCategoryInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        if (input.ParentId == id) throw new UserFriendlyException("分类上级不能是自己。");
        if (input.ParentId.HasValue && !await db.Queryable<MallCategory>().AnyAsync(x => x.Id == input.ParentId.Value))
            throw new UserFriendlyException("上级分类不存在。");
        if (input.ParentId.HasValue)
        {
            var categories = await db.Queryable<MallCategory>().Select(x => new MallCategory { Id = x.Id, ParentId = x.ParentId }).ToListAsync();
            var parentMap = categories.ToDictionary(x => x.Id, x => x.ParentId);
            var currentParentId = input.ParentId;
            while (currentParentId.HasValue)
            {
                if (currentParentId == id) throw new UserFriendlyException("分类上级不能形成循环。");
                currentParentId = parentMap.GetValueOrDefault(currentParentId.Value);
            }
        }
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<MallCategory>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("分类不存在。");
        if (current == null)
        {
            await db.Insertable(new MallCategory
            {
                Id = id, ParentId = input.ParentId, Name = input.Name.Trim(), Icon = Normalize(input.Icon),
                Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallCategory>().SetColumns(x => new MallCategory
            {
                ParentId = input.ParentId, Name = input.Name.Trim(), Icon = Normalize(input.Icon),
                Sort = input.Sort, Enabled = input.Enabled
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteCategoryAsync(Guid id)
    {
        if (await db.Queryable<MallCategory>().AnyAsync(x => x.ParentId == id)) throw new UserFriendlyException("分类存在子分类，不能删除。");
        if (await db.Queryable<MallProduct>().AnyAsync(x => x.CategoryId == id)) throw new UserFriendlyException("分类已有商品，不能删除。");
        await db.Deleteable<MallCategory>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<List<MallIpDto>> GetIpsAsync() => db.Queryable<MallIp>()
        .OrderBy(x => x.Sort).OrderBy(x => x.Name)
        .Select(x => new MallIpDto { Id = x.Id, Name = x.Name, Cover = x.Cover, Description = x.Description }).ToListAsync();

    public async Task<Guid> SaveIpAsync(SaveMallIpInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<MallIp>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("IP 专区不存在。");
        if (current == null)
        {
            await db.Insertable(new MallIp
            {
                Id = id, Name = input.Name.Trim(), Cover = Normalize(input.Cover), Description = Normalize(input.Description),
                Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallIp>().SetColumns(x => new MallIp
            {
                Name = input.Name.Trim(), Cover = Normalize(input.Cover), Description = Normalize(input.Description),
                Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteIpAsync(Guid id)
    {
        if (await db.Queryable<MallProduct>().AnyAsync(x => x.IpId == id)) throw new UserFriendlyException("IP 专区已有商品，不能删除。");
        await db.Deleteable<MallIp>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<List<MallCountryDto>> GetCountriesAsync() => db.Queryable<MallCountry>()
        .OrderBy(x => x.Sort).OrderBy(x => x.Name)
        .Select(x => new MallCountryDto
        {
            Id = x.Id, Code = x.Code, Name = x.Name, PhoneCode = x.PhoneCode, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveCountryAsync(SaveMallCountryInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = input.Code.Trim().ToUpperInvariant();
        if (await db.Queryable<MallCountry>().AnyAsync(x => x.Code == code && x.Id != id))
            throw new UserFriendlyException("国家编码已存在。");
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<MallCountry>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("国家不存在。");
        if (current == null)
        {
            await db.Insertable(new MallCountry
            {
                Id = id, Code = code, Name = input.Name.Trim(), PhoneCode = Normalize(input.PhoneCode),
                Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallCountry>().SetColumns(x => new MallCountry
            {
                Code = code, Name = input.Name.Trim(), PhoneCode = Normalize(input.PhoneCode),
                Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteCountryAsync(Guid id)
    {
        if (await db.Queryable<MallRegion>().AnyAsync(x => x.CountryId == id))
            throw new UserFriendlyException("国家下存在行政区划，不能删除。");
        if (await db.Queryable<MallAddress>().AnyAsync(x => x.CountryId == id))
            throw new UserFriendlyException("国家已被收货地址使用，不能删除。");
        await db.Deleteable<MallCountry>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<List<MallRegionDto>> GetRegionsAsync(Guid? countryId) => db.Queryable<MallRegion>()
        .WhereIF(countryId.HasValue, x => x.CountryId == countryId)
        .OrderBy(x => x.Level).OrderBy(x => x.Sort).OrderBy(x => x.Name)
        .Select(x => new MallRegionDto
        {
            Id = x.Id, CountryId = x.CountryId, ParentId = x.ParentId, Code = x.Code,
            Name = x.Name, Level = x.Level, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveRegionAsync(SaveMallRegionInput input)
    {
        if (!await db.Queryable<MallCountry>().AnyAsync(x => x.Id == input.CountryId))
            throw new UserFriendlyException("国家不存在。");
        var id = input.Id ?? IdGenerator.New();
        var code = input.Code.Trim().ToUpperInvariant();
        if (await db.Queryable<MallRegion>().AnyAsync(x => x.CountryId == input.CountryId && x.Code == code && x.Id != id))
            throw new UserFriendlyException("行政区划编码已存在。");

        short level = 1;
        if (input.ParentId.HasValue)
        {
            if (input.ParentId.Value == id) throw new UserFriendlyException("行政区划上级不能是自己。");
            var parent = await db.Queryable<MallRegion>().Where(x => x.Id == input.ParentId.Value).FirstAsync();
            if (parent == null || parent.CountryId != input.CountryId) throw new UserFriendlyException("上级行政区划无效。");
            if (parent.Level >= 3) throw new UserFriendlyException("行政区划只维护到三级。");
            level = (short)(parent.Level + 1);

            var rows = await db.Queryable<MallRegion>()
                .Where(x => x.CountryId == input.CountryId)
                .Select(x => new MallRegion { Id = x.Id, ParentId = x.ParentId })
                .ToListAsync();
            var parentMap = rows.ToDictionary(x => x.Id, x => x.ParentId);
            var parentId = input.ParentId;
            while (parentId.HasValue)
            {
                if (parentId.Value == id) throw new UserFriendlyException("行政区划上级不能形成循环。");
                parentId = parentMap.GetValueOrDefault(parentId.Value);
            }
        }

        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<MallRegion>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("行政区划不存在。");
        if (current == null)
        {
            await db.Insertable(new MallRegion
            {
                Id = id, CountryId = input.CountryId, ParentId = input.ParentId, Code = code,
                Name = input.Name.Trim(), Level = level, Sort = input.Sort, Enabled = input.Enabled, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallRegion>().SetColumns(x => new MallRegion
            {
                CountryId = input.CountryId, ParentId = input.ParentId, Code = code, Name = input.Name.Trim(),
                Level = level, Sort = input.Sort, Enabled = input.Enabled, UpdatedAt = now
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task<ImportMallRegionsResult> ImportRegionsAsync(ImportMallRegionsInput input)
    {
        if (!await db.Queryable<MallCountry>().AnyAsync(x => x.Id == input.CountryId))
            throw new UserFriendlyException("国家不存在。");
        if (input.Items.Count == 0) throw new UserFriendlyException("行政区划导入数据不能为空。");

        var items = input.Items.Select(x => new
        {
            Code = x.Code.Trim().ToUpperInvariant(),
            Name = x.Name.Trim(),
            ParentCode = Normalize(x.ParentCode)?.ToUpperInvariant(),
            x.Level,
            x.Sort,
            x.Enabled
        }).ToList();
        if (items.Any(x => string.IsNullOrWhiteSpace(x.Code) || string.IsNullOrWhiteSpace(x.Name)))
            throw new UserFriendlyException("行政区划编码和名称不能为空。");
        if (items.GroupBy(x => x.Code).Any(x => x.Count() > 1))
            throw new UserFriendlyException("导入数据存在重复行政区划编码。");

        var existing = await db.Queryable<MallRegion>()
            .Where(x => x.CountryId == input.CountryId)
            .ToListAsync();
        var existingMap = existing.ToDictionary(x => x.Code.ToUpperInvariant());
        var inputMap = items.ToDictionary(x => x.Code);
        foreach (var item in items)
        {
            if (item.Level == 1)
            {
                if (item.ParentCode != null) throw new UserFriendlyException($"一级行政区划 {item.Code} 不能设置上级编码。");
                continue;
            }
            if (item.ParentCode == null) throw new UserFriendlyException($"行政区划 {item.Code} 缺少上级编码。");

            short? parentLevel = null;
            if (inputMap.TryGetValue(item.ParentCode, out var inputParent)) parentLevel = inputParent.Level;
            else if (existingMap.TryGetValue(item.ParentCode, out var existingParent)) parentLevel = existingParent.Level;
            if (!parentLevel.HasValue) throw new UserFriendlyException($"行政区划 {item.Code} 的上级 {item.ParentCode} 不存在。");
            if (parentLevel.Value != item.Level - 1)
                throw new UserFriendlyException($"行政区划 {item.Code} 的层级与上级 {item.ParentCode} 不匹配。");
        }

        var now = DateTime.UtcNow;
        var idMap = existingMap.ToDictionary(x => x.Key, x => x.Value.Id);
        foreach (var item in items.Where(x => !idMap.ContainsKey(x.Code))) idMap[item.Code] = IdGenerator.New();

        var inserts = new List<MallRegion>();
        var updates = new List<MallRegion>();
        foreach (var item in items)
        {
            var parentId = item.ParentCode == null ? (Guid?)null : idMap[item.ParentCode];
            if (existingMap.TryGetValue(item.Code, out var current))
            {
                current.ParentId = parentId;
                current.Name = item.Name;
                current.Level = item.Level;
                current.Sort = item.Sort;
                current.Enabled = item.Enabled;
                current.UpdatedAt = now;
                updates.Add(current);
            }
            else
            {
                inserts.Add(new MallRegion
                {
                    Id = idMap[item.Code], CountryId = input.CountryId, ParentId = parentId,
                    Code = item.Code, Name = item.Name, Level = item.Level, Sort = item.Sort,
                    Enabled = item.Enabled, CreatedAt = now
                });
            }
        }

        await unitOfWork.BeginAsync();
        try
        {
            if (updates.Count > 0)
            {
                await db.Updateable(updates)
                    .UpdateColumns(x => new { x.ParentId, x.Name, x.Level, x.Sort, x.Enabled, x.UpdatedAt })
                    .ExecuteCommandAsync();
            }
            if (inserts.Count > 0) await db.Insertable(inserts).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        return new ImportMallRegionsResult
        {
            Total = items.Count,
            Inserted = inserts.Count,
            Updated = updates.Count
        };
    }

    public async Task DeleteRegionAsync(Guid id)
    {
        if (await db.Queryable<MallRegion>().AnyAsync(x => x.ParentId == id))
            throw new UserFriendlyException("行政区划存在下级，不能删除。");
        if (await db.Queryable<MallAddress>().AnyAsync(x =>
                x.ProvinceRegionId == id || x.CityRegionId == id || x.DistrictRegionId == id))
            throw new UserFriendlyException("行政区划已被收货地址使用，不能删除。");
        await db.Deleteable<MallRegion>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<List<MallDeliveryCompanyDto>> GetDeliveryCompaniesAsync() => db.Queryable<MallDeliveryCompany>()
        .OrderBy(x => x.Sort).OrderBy(x => x.Name)
        .Select(x => new MallDeliveryCompanyDto
        {
            Id = x.Id, Code = x.Code, Name = x.Name, Website = x.Website,
            TrackingUrlTemplate = x.TrackingUrlTemplate, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveDeliveryCompanyAsync(SaveMallDeliveryCompanyInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var code = input.Code.Trim().ToUpperInvariant();
        if (await db.Queryable<MallDeliveryCompany>().AnyAsync(x => x.Code == code && x.Id != id))
            throw new UserFriendlyException("物流公司编码已存在。");
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<MallDeliveryCompany>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("物流公司不存在。");
        if (current == null)
        {
            await db.Insertable(new MallDeliveryCompany
            {
                Id = id, Code = code, Name = input.Name.Trim(), Website = Normalize(input.Website),
                TrackingUrlTemplate = Normalize(input.TrackingUrlTemplate), Sort = input.Sort,
                Enabled = input.Enabled, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallDeliveryCompany>().SetColumns(x => new MallDeliveryCompany
            {
                Code = code, Name = input.Name.Trim(), Website = Normalize(input.Website),
                TrackingUrlTemplate = Normalize(input.TrackingUrlTemplate), Sort = input.Sort,
                Enabled = input.Enabled, UpdatedAt = now
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteDeliveryCompanyAsync(Guid id)
    {
        if (await db.Queryable<MallDelivery>().AnyAsync(x => x.DeliveryCompanyId == id))
            throw new UserFriendlyException("物流公司已有发货记录，不能删除。");
        await db.Deleteable<MallDeliveryCompany>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<MallProductDto>> GetProductsAsync(MallProductAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<MallProduct, MallCategory, MallIp>((product, category, ip) => new object[]
            {
                JoinType.Inner, product.CategoryId == category.Id,
                JoinType.Left, product.IpId == ip.Id
            })
            .WhereIF(input.CategoryId.HasValue, (product, category, ip) => product.CategoryId == input.CategoryId)
            .WhereIF(input.IpId.HasValue, (product, category, ip) => product.IpId == input.IpId)
            .WhereIF(input.Status.HasValue, (product, category, ip) => product.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (product, category, ip) => product.Name.Contains(keyword!))
            .OrderBy((product, category, ip) => product.UpdatedAt, OrderByType.Desc)
            .OrderBy((product, category, ip) => product.CreatedAt, OrderByType.Desc)
            .Select((product, category, ip) => new MallProductDto
            {
                Id = product.Id, CategoryId = product.CategoryId, CategoryName = category.Name, IpId = product.IpId,
                IpName = ip.Name, Name = product.Name, Subtitle = product.Subtitle, Cover = product.Cover,
                SaleType = product.SaleType,
                MinPrice = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == product.Id && s.Enabled).Min(s => s.Price),
                MinDepositAmount = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == product.Id && s.Enabled && s.DepositAmount.HasValue).Min(s => s.DepositAmount),
                SoldCount = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == product.Id).Sum(s => s.SoldCount),
                IsRecommend = product.IsRecommend, IsNew = product.IsNew
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<MallProductDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<MallProductDetailDto?> GetProductAsync(Guid id)
    {
        var product = await db.Queryable<MallProduct, MallCategory, MallIp>((item, category, ip) => new object[]
            {
                JoinType.Inner, item.CategoryId == category.Id,
                JoinType.Left, item.IpId == ip.Id
            })
            .Where((item, category, ip) => item.Id == id)
            .Select((item, category, ip) => new MallProductDetailDto
            {
                Id = item.Id, CategoryId = item.CategoryId, CategoryName = category.Name, IpId = item.IpId,
                IpName = ip.Name, Name = item.Name, Subtitle = item.Subtitle, Cover = item.Cover,
                DetailContent = item.DetailContent, SaleType = item.SaleType,
                MinPrice = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == item.Id && s.Enabled).Min(s => s.Price),
                MinDepositAmount = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == item.Id && s.Enabled && s.DepositAmount.HasValue).Min(s => s.DepositAmount),
                SoldCount = SqlFunc.Subqueryable<MallSku>().Where(s => s.ProductId == item.Id).Sum(s => s.SoldCount),
                IsRecommend = item.IsRecommend, IsNew = item.IsNew
            }).FirstAsync();
        if (product == null) return null;
        product.Skus = await db.Queryable<MallSku>().Where(x => x.ProductId == id).OrderBy(x => x.Sort)
            .Select(x => new MallSkuDto
            {
                Id = x.Id, SkuName = x.SkuName, SpecValuesJson = x.SpecValuesJson, Price = x.Price,
                OriginalPrice = x.OriginalPrice, AvailableStock = x.Stock - x.LockedStock, SoldCount = x.SoldCount,
                DepositAmount = x.DepositAmount, FinalAmount = x.FinalAmount, FinalPayStart = x.FinalPayStart, FinalPayEnd = x.FinalPayEnd
            }).ToListAsync();
        return product;
    }

    public async Task<Guid> SaveProductAsync(SaveMallProductInput input)
    {
        ValidateProduct(input);
        if (!await db.Queryable<MallCategory>().AnyAsync(x => x.Id == input.CategoryId)) throw new UserFriendlyException("商品分类不存在。");
        if (input.IpId.HasValue && !await db.Queryable<MallIp>().AnyAsync(x => x.Id == input.IpId.Value)) throw new UserFriendlyException("IP 专区不存在。");
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var detailContent = Normalize(input.DetailContent);
        var current = input.Id.HasValue ? await db.Queryable<MallProduct>().Where(x => x.Id == id).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("商品不存在。");
        if (current == null)
        {
            await db.Insertable(new MallProduct
            {
                Id = id, CategoryId = input.CategoryId, IpId = input.IpId, Name = input.Name.Trim(),
                Subtitle = Normalize(input.Subtitle), Cover = Normalize(input.Cover), DetailContent = detailContent,
                SaleType = input.SaleType, Status = input.Status, IsRecommend = input.IsRecommend, IsNew = input.IsNew,
                Sort = input.Sort, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallProduct>().SetColumns(x => new MallProduct
            {
                CategoryId = input.CategoryId, IpId = input.IpId, Name = input.Name.Trim(), Subtitle = Normalize(input.Subtitle),
                Cover = Normalize(input.Cover), DetailContent = detailContent, SaleType = input.SaleType,
                Status = input.Status, IsRecommend = input.IsRecommend, IsNew = input.IsNew, Sort = input.Sort, UpdatedAt = now
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }

        if (input.Status == MallProductStatuses.OnSale)
        {
            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.Mall,
                ContentId = id,
                Title = input.Name.Trim(),
                Summary = Normalize(input.Subtitle),
                Keywords = detailContent is { Length: > 4000 } ? detailContent[..4000] : detailContent,
                Cover = Normalize(input.Cover),
                PublishedAt = now
            });
        }
        else
        {
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Mall, id);
        }
        return id;
    }

    public async Task DeleteProductAsync(Guid id)
    {
        if (await db.Queryable<MallOrderItem>().AnyAsync(x => x.ProductId == id)) throw new UserFriendlyException("商品已有订单记录，不能删除，可改为下架。");
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<MallFavorite>().Where(x => x.ProductId == id).ExecuteCommandAsync();
            var skuIds = await db.Queryable<MallSku>().Where(x => x.ProductId == id).Select(x => x.Id).ToListAsync();
            if (skuIds.Count > 0) await db.Deleteable<MallCart>().Where(x => skuIds.Contains(x.SkuId)).ExecuteCommandAsync();
            await db.Deleteable<MallSku>().Where(x => x.ProductId == id).ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.Mall, id);
            await db.Deleteable<MallProduct>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> SaveSkuAsync(SaveMallSkuInput input)
    {
        var product = await db.Queryable<MallProduct>().Where(x => x.Id == input.ProductId).FirstAsync();
        if (product == null) throw new UserFriendlyException("商品不存在。");
        if (input.Price < 0) throw new UserFriendlyException("商品价格不能小于 0。");
        ValidatePreorderSku(product.SaleType, input);
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue ? await db.Queryable<MallSku>().Where(x => x.Id == id && x.ProductId == input.ProductId).FirstAsync() : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("SKU 不存在。");
        if (current != null && input.Stock < current.LockedStock) throw new UserFriendlyException("库存不能小于当前已锁定库存。");
        if (current == null)
        {
            await db.Insertable(new MallSku
            {
                Id = id, ProductId = input.ProductId, SkuName = input.SkuName.Trim(), SpecValuesJson = Normalize(input.SpecValuesJson),
                Price = input.Price, OriginalPrice = input.OriginalPrice, Stock = input.Stock, DepositAmount = input.DepositAmount,
                FinalAmount = input.FinalAmount, FinalPayStart = input.FinalPayStart, FinalPayEnd = input.FinalPayEnd,
                Enabled = input.Enabled, Sort = input.Sort, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<MallSku>().SetColumns(x => new MallSku
            {
                SkuName = input.SkuName.Trim(), SpecValuesJson = Normalize(input.SpecValuesJson), Price = input.Price,
                OriginalPrice = input.OriginalPrice, Stock = input.Stock, DepositAmount = input.DepositAmount,
                FinalAmount = input.FinalAmount, FinalPayStart = input.FinalPayStart, FinalPayEnd = input.FinalPayEnd,
                Enabled = input.Enabled, Sort = input.Sort, UpdatedAt = now
            }).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteSkuAsync(Guid id)
    {
        if (await db.Queryable<MallOrderItem>().AnyAsync(x => x.SkuId == id)) throw new UserFriendlyException("SKU 已有订单记录，不能删除，可停用。");
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<MallCart>().Where(x => x.SkuId == id).ExecuteCommandAsync();
            await db.Deleteable<MallSku>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<MallOrderDto>> GetOrdersAsync(MallOrderAdminQuery input)
    {
        var orderNo = input.OrderNo?.Trim();
        var query = db.Queryable<MallOrder>()
            .WhereIF(!string.IsNullOrWhiteSpace(orderNo), x => x.OrderNo.Contains(orderNo!))
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .WhereIF(input.OrderStatus.HasValue, x => x.OrderStatus == input.OrderStatus)
            .WhereIF(input.PaymentStatus.HasValue, x => x.PaymentStatus == input.PaymentStatus)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var result = rows.Select(MapOrder).ToList();
        await FillOrderItemsAsync(result);
        return new PageResult<MallOrderDto>(result, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<MallOrderDetailDto?> GetOrderAsync(Guid id)
    {
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id).FirstAsync();
        if (order == null) return null;
        var dto = new MallOrderDetailDto
        {
            Id = order.Id, OrderNo = order.OrderNo, OriginalAmount = order.OriginalAmount,
            MemberDiscountAmount = order.MemberDiscountAmount, MemberLevel = order.MemberLevel,
            MemberDiscountRate = order.MemberDiscountRate, TotalAmount = order.TotalAmount, PayableAmount = order.PayableAmount,
            PaidAmount = order.PaidAmount, OrderStatus = order.OrderStatus, PaymentStatus = order.PaymentStatus,
            PreorderStatus = order.PreorderStatus, ExpireAt = order.ExpireAt,
            FinalPayStartAt = order.FinalPayStartAt, FinalPayEndAt = order.FinalPayEndAt,
            CreatedAt = order.CreatedAt, ShippedAt = order.ShippedAt,
            ReceiverName = order.ReceiverName, ReceiverPhone = order.ReceiverPhone, ReceiverAddress = order.ReceiverAddress,
            Remark = order.Remark
        };
        var list = new List<MallOrderDto> { dto };
        await FillOrderItemsAsync(list);
        dto.Items = list[0].Items;
        dto.Delivery = await db.Queryable<MallDelivery>().Where(x => x.OrderId == id)
            .Select(x => new MallDeliveryDto
            {
                DeliveryCompanyId = x.DeliveryCompanyId, Company = x.Company,
                TrackingNo = x.TrackingNo, ShippedAt = x.ShippedAt
            }).FirstAsync();
        return dto;
    }

    public async Task ConfirmPaymentAsync(Guid id, ConfirmMallPaymentInput input)
    {
        if (await HasActiveAfterSaleAsync(id))
            throw new UserFriendlyException("订单存在处理中的售后申请，不能继续确认支付。");
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id).FirstAsync();
        if (order == null) throw new UserFriendlyException("订单不存在。");
        if (order.OrderStatus == MallOrderStatuses.Canceled || order.OrderStatus == MallOrderStatuses.Completed)
            throw new UserFriendlyException("当前订单状态不能确认支付。");
        var stage = input.Stage.Trim().ToUpperInvariant();
        if (stage is not (MallPaymentStages.Full or MallPaymentStages.Deposit or MallPaymentStages.Final))
            throw new UserFriendlyException("支付阶段无效。");
        if (await db.Queryable<MallPayment>().AnyAsync(x => x.OrderId == id && x.Stage == stage && x.Status == MallPaymentStatuses.Paid))
            throw new UserFriendlyException("该支付阶段已经确认。");
        var items = await db.Queryable<MallOrderItem>().Where(x => x.OrderId == id).ToListAsync();
        var isPreorder = order.PreorderStatus != MallPreorderStatuses.None;
        if (!isPreorder && stage != MallPaymentStages.Full) throw new UserFriendlyException("普通订单只支持全款支付。");
        if (isPreorder && order.PreorderStatus == MallPreorderStatuses.DepositPending && stage != MallPaymentStages.Deposit)
            throw new UserFriendlyException("预售订单需要先支付定金。");
        if (isPreorder && order.PreorderStatus is MallPreorderStatuses.WaitingFinal or MallPreorderStatuses.FinalPending && stage != MallPaymentStages.Final)
            throw new UserFriendlyException("当前预售订单需要支付尾款。");
        ValidatePaymentAmount(order, items, stage, input.Amount);
        var now = DateTime.UtcNow;
        if (order.OrderStatus == MallOrderStatuses.PendingPayment && order.ExpireAt.HasValue && order.ExpireAt <= now)
            throw new UserFriendlyException("订单已超时，不能确认支付。");
        if (stage == MallPaymentStages.Final)
        {
            if (order.FinalPayStartAt.HasValue && now < order.FinalPayStartAt.Value)
                throw new UserFriendlyException("尚未到尾款支付时间。");
            if (order.FinalPayEndAt.HasValue && now > order.FinalPayEndAt.Value)
                throw new UserFriendlyException("尾款支付时间已结束。");
        }
        await unitOfWork.BeginAsync();
        try
        {
            var newPaidAmount = order.PaidAmount + input.Amount;
            int orderAffected;
            if (!isPreorder || stage == MallPaymentStages.Full)
            {
                orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
                {
                    PaidAmount = newPaidAmount, PayableAmount = order.TotalAmount, PaymentStatus = MallPaymentStatuses.Paid,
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

            await db.Insertable(new MallPayment
            {
                Id = IdGenerator.New(), OrderId = id, Stage = stage, Provider = input.Provider.Trim(),
                TransactionNo = Normalize(input.TransactionNo), Amount = input.Amount, Status = MallPaymentStatuses.Paid,
                PaidAt = now, CreatedAt = now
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

    public async Task ShipOrderAsync(Guid id, ShipMallOrderInput input)
    {
        if (await HasActiveAfterSaleAsync(id))
            throw new UserFriendlyException("订单存在处理中的售后申请，不能发货。");
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == id).FirstAsync();
        if (order == null) throw new UserFriendlyException("订单不存在。");
        if (order.OrderStatus != MallOrderStatuses.PendingShipment) throw new UserFriendlyException("当前订单状态不能发货。");
        MallDeliveryCompany? deliveryCompany = null;
        if (input.DeliveryCompanyId.HasValue)
        {
            deliveryCompany = await db.Queryable<MallDeliveryCompany>()
                .Where(x => x.Id == input.DeliveryCompanyId.Value && x.Enabled)
                .FirstAsync();
            if (deliveryCompany == null) throw new UserFriendlyException("物流公司不存在或已停用。");
        }
        var companyName = deliveryCompany?.Name ?? Normalize(input.Company);
        if (string.IsNullOrWhiteSpace(companyName)) throw new UserFriendlyException("物流公司不能为空。");
        var deliveryCompanyId = deliveryCompany?.Id;
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var delivery = await db.Queryable<MallDelivery>().Where(x => x.OrderId == id).FirstAsync();
            if (delivery == null)
            {
                await db.Insertable(new MallDelivery
                {
                    Id = IdGenerator.New(), OrderId = id, DeliveryCompanyId = deliveryCompanyId,
                    Company = companyName, TrackingNo = input.TrackingNo.Trim(),
                    ShippedAt = now, CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<MallDelivery>().SetColumns(x => new MallDelivery
                {
                    DeliveryCompanyId = deliveryCompanyId, Company = companyName,
                    TrackingNo = input.TrackingNo.Trim(), ShippedAt = now
                }).Where(x => x.Id == delivery.Id).ExecuteCommandAsync();
            }
            var orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
            {
                OrderStatus = MallOrderStatuses.Shipped,
                ShippedAt = now
            }).Where(x => x.Id == id && x.OrderStatus == MallOrderStatuses.PendingShipment)
                .ExecuteCommandAsync();
            if (orderAffected == 0) throw new UserFriendlyException("订单状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<MallAfterSaleDto>> GetAfterSalesAsync(MallAfterSaleAdminQuery input)
    {
        var query = db.Queryable<MallAfterSale, MallOrder>((a, o) => new object[] { JoinType.Inner, a.OrderId == o.Id })
            .WhereIF(!string.IsNullOrWhiteSpace(input.OrderNo), (a, o) => o.OrderNo.Contains(input.OrderNo!))
            .WhereIF(input.UserId.HasValue, (a, o) => a.UserId == input.UserId)
            .WhereIF(input.Type.HasValue, (a, o) => a.Type == input.Type)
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

    public async Task<MallAfterSaleDetailDto?> GetAfterSaleAsync(Guid id)
    {
        var item = await db.Queryable<MallAfterSale, MallOrder>((a, o) => new object[] { JoinType.Inner, a.OrderId == o.Id })
            .Where((a, o) => a.Id == id)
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
            .Select(x => new MallRefundDto
            {
                Id = x.Id, Provider = x.Provider, Amount = x.Amount,
                TransactionNo = x.TransactionNo, RefundedAt = x.RefundedAt
            }).ToListAsync();
        return item;
    }

    public async Task ApproveAfterSaleAsync(Guid id, HandleMallAfterSaleInput input)
    {
        var affected = await db.Updateable<MallAfterSale>().SetColumns(x => new MallAfterSale
        {
            Status = MallAfterSaleStatuses.Approved,
            AdminRemark = Normalize(input.Remark),
            HandledAt = DateTime.UtcNow
        }).Where(x => x.Id == id && x.Status == MallAfterSaleStatuses.Pending).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("当前售后状态不能通过审核。");
    }

    public async Task RejectAfterSaleAsync(Guid id, HandleMallAfterSaleInput input)
    {
        var affected = await db.Updateable<MallAfterSale>().SetColumns(x => new MallAfterSale
        {
            Status = MallAfterSaleStatuses.Rejected,
            AdminRemark = Normalize(input.Remark),
            HandledAt = DateTime.UtcNow
        }).Where(x => x.Id == id && x.Status == MallAfterSaleStatuses.Pending).ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("当前售后状态不能驳回。");
    }

    public async Task RefundAfterSaleAsync(Guid id)
    {
        var afterSale = await db.Queryable<MallAfterSale>().Where(x => x.Id == id).FirstAsync();
        if (afterSale == null) throw new UserFriendlyException("售后申请不存在。");
        if (afterSale.Status != MallAfterSaleStatuses.Approved)
            throw new UserFriendlyException("售后申请尚未审核通过。");
        var order = await db.Queryable<MallOrder>().Where(x => x.Id == afterSale.OrderId).FirstAsync();
        if (order == null) throw new UserFriendlyException("订单不存在。");
        var payments = await db.Queryable<MallPayment>()
            .Where(x => x.OrderId == order.Id && x.Status == MallPaymentStatuses.Paid)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();
        if (payments.Count == 0) throw new UserFriendlyException("订单没有可退款的支付记录。");
        var refundAmount = payments.Sum(x => x.Amount);
        if (refundAmount != afterSale.RefundAmount)
            throw new UserFriendlyException("订单支付金额已变化，请重新核对售后申请。");
        var items = await db.Queryable<MallOrderItem>().Where(x => x.OrderId == order.Id).ToListAsync();
        var quantityMap = items.ToDictionary(x => x.SkuId, x => x.Quantity);
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var afterSaleAffected = await db.Updateable<MallAfterSale>().SetColumns(x => new MallAfterSale
            {
                Status = MallAfterSaleStatuses.Refunded,
                RefundedAt = now
            }).Where(x => x.Id == id && x.Status == MallAfterSaleStatuses.Approved).ExecuteCommandAsync();
            if (afterSaleAffected == 0) throw new UserFriendlyException("售后状态已变化，请刷新后重试。");

            var orderAffected = await db.Updateable<MallOrder>().SetColumns(x => new MallOrder
            {
                RefundedAmount = refundAmount,
                PaymentStatus = MallPaymentStatuses.Refunded,
                OrderStatus = MallOrderStatuses.Refunded
            }).Where(x => x.Id == order.Id && x.OrderStatus != MallOrderStatuses.Refunded).ExecuteCommandAsync();
            if (orderAffected == 0) throw new UserFriendlyException("订单状态已变化，请刷新后重试。");

            if (order.OrderStatus == MallOrderStatuses.PendingFinalPayment)
            {
                var released = await MallStockCommands.ReleaseAsync(db, quantityMap);
                if (released != quantityMap.Count) throw new UserFriendlyException("订单锁定库存状态异常，退款失败。");
            }
            else
            {
                var restored = await MallStockCommands.RestockAsync(db, quantityMap);
                if (restored != quantityMap.Count) throw new UserFriendlyException("订单库存状态异常，退款失败。");
            }

            var balanceRefund = payments.Where(x => x.Provider == "balance").Sum(x => x.Amount);
            if (balanceRefund > 0)
            {
                await db.Updateable<MemberAccount>()
                    .SetColumns(x => new MemberAccount { Balance = x.Balance + balanceRefund, UpdatedAt = now })
                    .Where(x => x.UserId == order.UserId)
                    .ExecuteCommandAsync();
                var account = await db.Queryable<MemberAccount>().Where(x => x.UserId == order.UserId).FirstAsync();
                if (account == null) throw new UserFriendlyException("会员账户不存在，退款失败。");
                await db.Insertable(new MemberAccountFlow
                {
                    Id = IdGenerator.New(), UserId = order.UserId, AssetType = MemberAssetTypes.Balance,
                    ChangeAmount = balanceRefund, BalanceAfter = account.Balance,
                    BizType = MemberAccountBizTypes.Refund, BizId = order.Id,
                    Remark = $"商城订单退款 {order.OrderNo}", CreatedAt = now
                }).ExecuteCommandAsync();
            }

            await db.Insertable(payments.Select(payment => new MallRefund
            {
                Id = IdGenerator.New(), AfterSaleId = id, OrderId = order.Id, PaymentId = payment.Id,
                Provider = payment.Provider, Amount = payment.Amount,
                TransactionNo = $"REF-{IdGenerator.New():N}", RefundedAt = now
            }).ToList()).ExecuteCommandAsync();
            var paymentIds = payments.Select(x => x.Id).ToList();
            await db.Updateable<MallPayment>()
                .SetColumns(x => x.Status == MallPaymentStatuses.Refunded)
                .Where(x => paymentIds.Contains(x.Id))
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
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

    private async Task ConsumeLockedStockAsync(List<MallOrderItem> items)
    {
        var quantityMap = items.ToDictionary(x => x.SkuId, x => x.Quantity);
        var consumed = await MallStockCommands.ConsumeAsync(db, quantityMap);
        if (consumed != quantityMap.Count) throw new UserFriendlyException("库存状态异常，支付确认失败。");
    }

    private Task<bool> HasActiveAfterSaleAsync(Guid orderId) => db.Queryable<MallAfterSale>()
        .AnyAsync(x => x.OrderId == orderId &&
            (x.Status == MallAfterSaleStatuses.Pending || x.Status == MallAfterSaleStatuses.Approved));

    private static void ValidatePaymentAmount(MallOrder order, List<MallOrderItem> items, string stage, decimal amount)
    {
        var expected = stage switch
        {
            MallPaymentStages.Full => order.TotalAmount,
            MallPaymentStages.Deposit => items.Sum(x => (x.DepositAmount ?? 0) * x.Quantity),
            MallPaymentStages.Final => items.Sum(x => (x.FinalAmount ?? 0) * x.Quantity),
            _ => 0
        };
        if (expected <= 0 || amount != expected) throw new UserFriendlyException($"支付金额应为 {expected:0.00}。");
    }

    private async Task FillOrderItemsAsync(List<MallOrderDto> orders)
    {
        if (orders.Count == 0) return;
        var orderIds = orders.Select(x => x.Id).ToList();
        var items = await db.Queryable<MallOrderItem>().Where(x => orderIds.Contains(x.OrderId)).ToListAsync();
        var groups = items.GroupBy(x => x.OrderId).ToDictionary(x => x.Key, x => x.Select(MapOrderItem).ToList());
        foreach (var order in orders) order.Items = groups.GetValueOrDefault(order.Id) ?? [];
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

    private static void ValidateProduct(SaveMallProductInput input)
    {
        if (input.SaleType is not (MallSaleTypes.Normal or MallSaleTypes.Preorder)) throw new UserFriendlyException("商品销售类型无效。");
        if (input.Status is not (MallProductStatuses.Draft or MallProductStatuses.OnSale or MallProductStatuses.OffSale))
            throw new UserFriendlyException("商品状态无效。");
    }

    private static void ValidatePreorderSku(short saleType, SaveMallSkuInput input)
    {
        if (saleType == MallSaleTypes.Normal) return;
        if (!input.DepositAmount.HasValue || !input.FinalAmount.HasValue)
            throw new UserFriendlyException("预售 SKU 必须配置定金和尾款。");
        if (input.DepositAmount < 0 || input.FinalAmount < 0 || input.DepositAmount + input.FinalAmount != input.Price)
            throw new UserFriendlyException("预售定金与尾款之和必须等于商品价格。");
        if (!input.FinalPayStart.HasValue || !input.FinalPayEnd.HasValue || input.FinalPayStart >= input.FinalPayEnd)
            throw new UserFriendlyException("预售尾款支付时间配置无效。");
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

