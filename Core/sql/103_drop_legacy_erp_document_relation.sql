-- 采购来源关系已迁移到明细直接来源字段与业务专属 Link 表。
-- 096 完成历史数据转换后，旧通用关系表不再参与运行时读写。
drop table if exists erp_document_relation;
