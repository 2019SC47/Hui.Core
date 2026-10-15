-- AdminWeb 各业务系统独立首页面板：修正 Community / Mall / OA 首页菜单组件指向。
-- 026 种子中这三行的 route 为 xxx/dashboard，但 component 复用通用 dashboard 组件；
-- 各域专属工作台已实现，此处将 component 指向对应页面。platform.home / erp.home 见 100。
-- 本文件只会在 DbInit --seed 时执行，不进入正式迁移链。

update sys_menu set component = 'community/dashboard' where code = 'community.home' and system_code = 'admin';
update sys_menu set component = 'mall/dashboard'      where code = 'mall.home'      and system_code = 'admin';
update sys_menu set component = 'oa/dashboard'        where code = 'oa.home'        and system_code = 'admin';
