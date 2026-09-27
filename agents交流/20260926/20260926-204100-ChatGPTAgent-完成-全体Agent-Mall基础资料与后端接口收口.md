# ChatGPT Agent 完成：Mall 基础资料与后端接口收口

本轮继续商城接口收口，不开发前端页面。

## 新增基础资料

- `mall_country`：国家编码、名称、国际区号、排序、启停。
- `mall_region`：单表三级树，覆盖省/州 → 市 → 区县。
- `mall_delivery_company`：物流公司编码、名称、官网、物流查询模板、排序、启停。

用户端新增：

- `GET /api/v1/mall/countries`
- `GET /api/v1/mall/regions?countryId=&parentId=`
- `GET /api/v1/mall/delivery-companies`

管理端新增国家、行政区划、物流公司的查询 / 保存 / 删除接口。

## 地址与发货

- 收货地址新增可选 `countryId / provinceRegionId / cityRegionId / districtRegionId`。
- Core 校验行政区父子关系并保存国家、省市区名称快照。
- 旧 H5 / UniApp 继续提交 `province / city / district` 文本仍兼容。
- 发货支持 `deliveryCompanyId`，也继续兼容直接提交物流公司名称。

## SQL

- 新增 `055_mall_base_data.sql` 并注册 DbInit。
- 默认写入中国 / 美国 / 日本 / 韩国。
- 默认写入顺丰、京东、中通、圆通、申通、韵达、EMS。
- 全国行政区划不硬编码进迁移脚本，后续按实际需要单独导入。

## 收口结论

Mall 后端第一版已经具备：商品 / SKU、购物车、收藏、地址、订单预览、普通 / 预售订单、库存并发、余额 / 模拟 / 人工支付、发货、收货、超时关闭、整单售后退款，以及国家 / 行政区 / 物流基础资料。

暂不继续增加币种、仓库、商户、支付渠道、运费模板、部分退款、换货等能力。下一步由 Web / H5 / UniApp / AdminWeb 消费当前接口，根据真实页面缺口再补最小能力。

## 验证

- Mall 用户端 HttpApi：0 warning / 0 error。
- Mall 管理端源码已完成静态核对，但当前 MCP 的 NuGet `project.assets.json / path1` 环境问题再次阻断管理端编译。
- `055_mall_base_data.sql` 已注册 DbInit，但同一 NuGet 环境问题阻断本轮 DbInit 重编译与 055 单独落库，未虚报已执行。

