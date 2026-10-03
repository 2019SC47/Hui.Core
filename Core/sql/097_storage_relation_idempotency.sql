-- 通用文件关联保持一条实际附件绑定一条关系，防止并发 Attach 产生重复记录。
-- biz_sub_id 为空与非空分别建部分唯一索引，避免 NULL 唯一语义漏掉重复。

with duplicate as (
    select id,
           row_number() over (
               partition by file_id, biz_type, biz_id, biz_sub_id
               order by created_at, id
           ) as row_no
      from file_relation
)
delete from file_relation relation
 using duplicate
 where relation.id = duplicate.id
   and duplicate.row_no > 1;

create unique index if not exists uk_file_relation_binding_root
    on file_relation(file_id, biz_type, biz_id)
    where biz_sub_id is null;

create unique index if not exists uk_file_relation_binding_sub
    on file_relation(file_id, biz_type, biz_id, biz_sub_id)
    where biz_sub_id is not null;
