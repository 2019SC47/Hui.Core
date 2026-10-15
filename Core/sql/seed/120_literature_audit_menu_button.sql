-- literature.audit 已在 110 登记，但没有 menu_id，也没有同码按钮。
-- 权限目录只收录能定位到菜单的动作，所以角色授权页勾不到这档。
-- 挂到作品治理叶子，并在评论治理、AdminWeb 小说治理上各放一颗同码按钮。
-- 不改目录合并规则：动作仍归到 literature.manage 那一项下面。

update sys_function_action
set menu_id = coalesce(
        (select id from sys_menu where system_code = 'extjs' and code = 'literature.work'),
        menu_id),
    description = '管理端下架或恢复作品、章节，以及隐藏或恢复评论',
    updated_at = now()
where code = 'literature.audit';

with button_data(system_code, menu_code, name, sort) as (
    values
        ('extjs', 'literature.work', '下架/恢复', 10),
        ('extjs', 'literature.comment', '隐藏/恢复', 10),
        ('admin', 'content.literature', '下架/恢复', 10)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select md5('aster.button.' || button.system_code || '.' || button.menu_code || '.literature.audit')::uuid,
       menu.id, 'literature.audit', button.name, button.sort, true, now()
from button_data button
join sys_menu menu on menu.system_code = button.system_code and menu.code = button.menu_code
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();
