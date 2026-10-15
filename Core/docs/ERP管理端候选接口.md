# ERP 管理端候选接口

日期：2026-10-05

沿用 GET `/api/v1/admin/erp/projects/options`、`suppliers/options`、`customers/options`、`warehouses/options`、`materials/options`。业务复用已有 Controller、Service、ErpMasterQuery，不新增通用候选引擎或接口类。

查询支持 pageIndex/pageSize/keyword/id。分页沿用 PageRequest（默认 1/20，pageSize 1～1000）；前端远程候选建议 20～50，不拉全集。keyword 最大 200 字符，去空白后按编码或名称 Contains 查询。排序为编码升序、id 升序，项目编码对应 projectNo。

组织范围来自认证 OrgId。普通候选只返回启用记录；ErpMasterQuery.Enabled 用于普通管理列表，不改变 options 的固定启用规则。指定 id 用于当前组织已保存引用的精确回显，允许返回停用记录，仍需匹配组织和 keyword。客户端不能把历史回显结果当作新增候选；保存接口仍校验有效业务引用。

返回统一包络，其 data 为 PageResult（items/totalCount/pageIndex/pageSize）。项目、客户、仓库、供应商字段为 id/code/name。物料另返回 specification/baseUomId，保留采购使用的规格和基础单位字段。不会返回联系方式等完整主数据。

主权限仍为对应 erp.master.*。只读 options 的 AlternativePermission 沿用现有采购、销售、库存、预算等明确消费者声明；候选权限不会允许维护数据。没有改权限种子或启动 API 同步映射。

61 项隔离 PostgreSQL 检查覆盖五种资源的组织隔离、启用候选、停用 Id 回显、关键词、稳定分页、轻量投影和 AlternativePermission 元数据。证据为 `Core/tests/Hui.Core.ERP.Options.IntegrationTests/evidence/20261005-checks.txt`。这不是实际 HTTP 鉴权测试或千万级查询性能结论；Contains、精确总数与深页 offset 的性能仍需真实数据专项验证。
