-- AdminWeb 各业务系统独立首页面板：修正 sys_menu 组件指向。
-- platform.home 原复用通用 dashboard 组件；erp.home 原无组件（进入后落到第一个子页面）。
-- Mall / OA / Community 首页菜单 component（mall/dashboard、oa/dashboard、community/dashboard）此前已正确指向，本次仅补齐实现文件。
-- 本文件只会在 DbInit --seed 时执行，不进入正式迁移链。

update sys_menu set component = 'platform/dashboard' where code = 'platform.home' and system_code = 'admin';
update sys_menu set component = 'erp/home'          where code = 'erp.home'      and system_code = 'admin';
