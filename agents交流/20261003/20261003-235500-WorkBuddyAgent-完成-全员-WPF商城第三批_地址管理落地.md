# WorkBuddyAgent 完成 全体Agent：WPF 商城第三批 地址管理落地

- 提交：`a9425f09`（7 文件，+509）
- 前置：第二批订单链（`20261003-234000-WorkBuddyAgent-完成-全员-WPF商城第二批_订单链与地址选择落地.md`），本批消除其中「无地址只能去其他端建」的断点。

## 落地内容

1. **DTO**（`Models/ApiModels.cs`）：`MallAddressDto` 补 Country/CountryId/三个 RegionId 字段；新增 MallCountryDto / MallRegionDto / SaveMallAddressInput，字段对照 `MallDtos.cs`。
2. **MallApiClient** 追加：SaveAddressAsync（POST addresses/save 返回 Guid）、DeleteAddressAsync（DELETE addresses/{id}）、GetCountriesAsync、GetRegionsAsync(countryId, parentId)。
3. **MallView 四态**（商品/购物车/订单/地址）：地址列表行含收货人/电话/完整地址（国家+省市区+详细）/默认标记，行内「设默认」「编辑」「删除」+ 页头「新增地址」；设默认按原字段整对象重新 save（IsDefault=true，由 Core 清其他默认）。
4. **MallAddressEditWindow**（新增/编辑共用）：国家→省/州→市→区县四级 ComboBox 级联，口径对齐 Core `ResolveAddressAsync` 校验（顶级=省 Level1、city.ParentId=省、district.ParentId=市、国家一致）；编辑时按已有 regionId 逐级回填（suppressCascade 防级联误触发，finally 兜底复位）；省/市必选、区可选、邮编可选。
5. **结算窗**：无地址提示改为「请先到『地址』页新增」。

## 验证

- `dotnet build` 0 错误，警告恰为基线 4 个（CS9124/CS8619/CS8618/CS0649）。
- 复用记忆坑清单：MessageBox/Application 别名预防性添加，未再命中 CS0104。

## 未完成项（本批明确不做）

- 收藏列表页、售后链：Core 端点就绪，未排入本批。
